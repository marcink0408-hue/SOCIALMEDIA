import { config } from 'dotenv';
import { resolve, dirname } from 'path';
import { existsSync, readFileSync, mkdirSync, writeFileSync, statSync } from 'fs';
import { execSync } from 'child_process';
import { validateTopic, validateDates, type Topic } from '../src/schema';
import { runCalculator } from '../src/calculators';
import { generateScenario, type OpenRouterScenario } from '../src/openrouter/client';
import { validateScenario } from '../src/openrouter/validator';
import { buildScenarioPrompt } from '../src/openrouter/prompts';
import { synthesizeSentences } from '../src/tts/client';

const ENGINE_DIR = resolve(dirname(import.meta.url), '..').replace(/^file:\/\//, '');

function fail(message: string, code = 1): never {
  console.error(`BŁĄD: ${message}`);
  process.exit(code);
}

config({ path: resolve(ENGINE_DIR, '.env'), debug: false });

function env(name: string, fallback?: string): string {
  const v = process.env[name];
  if (!v && fallback === undefined) fail(`Brak zmiennej środowiskowej ${name}.`);
  return v ?? fallback!;
}

function parseArgs(): { topic: string } {
  const args = process.argv.slice(2);
  let topic: string | undefined;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--topic' && args[i + 1]) {
      topic = args[i + 1];
      i++;
    }
  }
  if (!topic) fail('Podaj --topic <id>.', 2);
  return { topic };
}

function loadTopic(topicId: string): Topic {
  const path = resolve(ENGINE_DIR, 'data', 'topics', `${topicId}.json`);
  if (!existsSync(path)) fail(`Nie znaleziono pliku tematu: ${path}`, 3);
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'));
  } catch (err) {
    fail(`Nie można sparsować pliku tematu "${topicId}": ${err}`, 4);
  }
  const topic = validateTopic(raw);
  validateDates(topic);
  return topic;
}

function replacePlaceholders(text: string, valueMap: Record<string, string>): string {
  let out = text;
  for (const [key, val] of Object.entries(valueMap)) {
    out = out.replace(new RegExp(`\\{${key}\\}`, 'g'), val);
  }
  const remaining = out.match(/\{[^}]*\}/g);
  if (remaining) {
    fail(`Nie podmiwnienione placeholdery w tekście: ${remaining.join(', ')}.`);
  }
  return out;
}

function splitSentences(text: string): string[] {
  return text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
}

async function main(): Promise<void> {
  const { topic: topicId } = parseArgs();
  const topic = loadTopic(topicId);
  const calcResult = runCalculator(topic);
  const knownPlaceholders = new Set(Object.keys(calcResult.valueMap));
  const openrouterKey = env('OPENROUTER_API_KEY');
  const openrouterModel = env('OPENROUTER_MODEL', 'openrouter/free');

  const prompt = buildScenarioPrompt({
    topicTitle: topic.title,
    calculator: calcResult.calculator,
    summary: calcResult.summary,
    valueKeys: Object.keys(calcResult.valueMap),
    assumptions: topic.assumptions,
    durationSeconds: 45
  });

  let scenario: OpenRouterScenario | undefined = undefined;
  let lastRejectReason: string | undefined;
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    console.log(`[${attempt}/${maxAttempts}] Generowanie scenariusza AI...`);
    let rawScenario: OpenRouterScenario;
    try {
      rawScenario = await generateScenario(openrouterKey, openrouterModel, prompt);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      fail(`Błąd OpenRouter: ${msg}`);
    }

    const validation = validateScenario(rawScenario, knownPlaceholders);
    if (!validation.ok) {
      lastRejectReason = validation.reason;
      console.log(`Odrzucono próbę ${attempt}: ${validation.reason} (pole: ${validation.field}).`);
      if (attempt === maxAttempts) {
        fail(`Scenariusz AI nie przeszedł walidacji po ${maxAttempts} próbach. Ostatni powód: ${lastRejectReason}`);
      }
      continue;
    }
    scenario = rawScenario;
    break;
  }
  if (!scenario) {
    fail('Scenariusz AI nie został wygenerowany.');
  }

  const hook = replacePlaceholders(scenario.hook, calcResult.valueMap);
  const scenesText = scenario.scenes.map((s) => replacePlaceholders(s.text, calcResult.valueMap));
  const cta = replacePlaceholders(scenario.cta, calcResult.valueMap);

  const fullText = [hook, ...scenesText, cta].join(' ');
  const ttsCharCount = fullText.length;

  const ttsKey = env('GOOGLE_TTS_API_KEY');
  const ttsVoice = env('TTS_VOICE', 'pl-PL-Wavenet-B');
  const audioDir = resolve(ENGINE_DIR, 'out', 'audio-tmp', topic.id);
  mkdirSync(audioDir, { recursive: true });

  const allSentences: string[] = [];
  const addSentences = (text: string) => {
    splitSentences(text).forEach((p) => allSentences.push(p));
  };
  addSentences(hook);
  scenesText.forEach((t) => addSentences(t));
  addSentences(cta);

  let audio: Awaited<ReturnType<typeof synthesizeSentences>>;
  try {
    audio = await synthesizeSentences(allSentences, { apiKey: ttsKey, voice: ttsVoice, outDir: audioDir });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    fail(`Błąd TTS: ${msg}`);
  }



  let totalSec = 0;
  for (let i = 0; i < audio.length; i++) {
    const a = audio[i];
    if (!existsSync(a.file)) fail(`Brak pliku audio dla zdania nr ${a.index}: ${a.file}`);
    const size = statSync(a.file).size;
    if (size === 0) fail(`Plik audio zdania nr ${a.index} jest pusty: ${a.file}`);
    totalSec += a.durationSec + 0.25;
  }
  totalSec += 0.5;
  if (totalSec < 30 || totalSec > 60) {
    fail(`Długość filmu ${totalSec.toFixed(2)}s nie mieści się w zakresie 30–60 s.`);
  }

  const outDir = resolve(ENGINE_DIR, 'out', `${new Date().toISOString().slice(0, 10)}-${topic.id}`);
  mkdirSync(outDir, { recursive: true });

  const musicFile = resolve(ENGINE_DIR, 'assets', 'music.mp3');
  const musicExists = existsSync(musicFile);

  const segments = allSentences.map((s, i) => ({
    text: s,
    valueKeys: calcResult.valueMap,
    results: [calcResult.results[0]],
    durationSec: audio[i]?.durationSec ?? 2
  }));

  const renderOut = resolve(outDir, 'video.mp4');
  const remotionArgs = [
    'render',
    resolve(ENGINE_DIR, 'src', 'remotion', 'compositions', 'Video.tsx'),
    'Video',
    renderOut,
    '--codec=h264',
    '--fps=30',
    '--width=1080',
    '--height=1920',
    '--image-format=jpeg',
    `--duration-in-frames=${Math.ceil(totalSec * 30)}`,
    '--props-json=' + JSON.stringify({ segments, totalDurationSec: totalSec, musicFile: musicExists ? musicFile : undefined })
  ];

  console.log('Renderowanie filmu przez Remotion...');
  try {
    execSync(`npx remotion ${remotionArgs.join(' ')}`, { cwd: ENGINE_DIR, stdio: 'inherit', timeout: 600000 });
  } catch (err) {
    fail(`Błąd renderowania Remotion: ${err}`);
  }

  let probe: string;
  try {
    probe = execSync(`npx remotion ffprobe ${renderOut}`, { cwd: ENGINE_DIR, encoding: 'utf8' }).toString();
  } catch (err) {
    fail(`Nie można zbadać pliku wyjściowego ffprobe: ${err}`);
  }
  const hasVideo = probe.includes('Video:') || probe.includes('h264');
  const hasAudio = probe.includes('Audio:') || probe.includes('aac');
  if (!hasVideo || !hasAudio) {
    fail(`Plik wideo nie zawiera obrazu i/lub dźwięku. ffprobe: ${probe.slice(0, 500)}`);
  }

  const script = {
    topicId: topic.id,
    hook,
    scenes: scenario.scenes.map((s, i) => ({ text: scenesText[i], visual: s.visual, valueKeys: s.valueKeys })),
    cta,
    fullText
  };
  writeFileSync(resolve(outDir, 'script.json'), JSON.stringify(script, null, 2), 'utf8');

  const publish = {
    title: scenario.title,
    description: scenario.description,
    hashtags: scenario.hashtags,
    platforms: {
      youtube: { title: scenario.title, description: scenario.description, hashtags: scenario.hashtags },
      instagram: { title: scenario.title, description: scenario.description, hashtags: scenario.hashtags },
      facebook: { title: scenario.title, description: scenario.description, hashtags: scenario.hashtags }
    }
  };
  writeFileSync(resolve(outDir, 'publish.json'), JSON.stringify(publish, null, 2), 'utf8');

  const audit = {
    topic,
    calculator: calcResult.calculator,
    results: calcResult.results,
    assumptions: topic.assumptions,
    sources: topic.sources,
    model: openrouterModel,
    voice: ttsVoice,
    renderedAt: new Date().toISOString(),
    durationSec: totalSec,
    ttsCharCount
  };
  writeFileSync(resolve(outDir, 'audit.json'), JSON.stringify(audit, null, 2), 'utf8');

  console.log(`SUKCES: film wygenerowany w ${outDir}`);
  console.log(`Długość: ${totalSec.toFixed(2)}s, znaki TTS: ${ttsCharCount}`);
}

main().catch((err) => {
  fail(err instanceof Error ? err.message : String(err));
});

