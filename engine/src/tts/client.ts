export interface TtsOptions {
  apiKey: string;
  voice: string;
  outDir: string;
}

export interface SentenceAudio {
  index: number;
  text: string;
  file: string;
  durationSec: number;
}

const GOOGLE_TTS_URL = 'https://texttospeech.googleapis.com/v1/text:audio';

export class TtsError extends Error {
  constructor(message: string, public readonly sentenceIndex?: number, public readonly sentenceText?: string) {
    super(message);
    this.name = 'TtsError';
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export async function synthesizeSentences(
  sentences: string[],
  opts: TtsOptions
): Promise<SentenceAudio[]> {
  if (!opts.apiKey) {
    throw new TtsError('Brak klucza GOOGLE_TTS_API_KEY.');
  }
  const results: SentenceAudio[] = [];
  const fs = await import('fs');
  const path = await import('path');
  if (!fs.existsSync(opts.outDir)) {
    fs.mkdirSync(opts.outDir, { recursive: true });
  }

  for (let i = 0; i < sentences.length; i++) {
    const text = sentences[i].trim();
    if (!text) {
      throw new TtsError(`Zdanie nr ${i + 1} jest puste.`, i + 1, text);
    }
    const file = path.join(opts.outDir, `sentence-${i + 1}.mp3`);
    let audioBase64: string;
    try {
      const res = await fetch(`${GOOGLE_TTS_URL}?key=${opts.apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: { text },
          voice: { languageCode: 'pl-PL', name: opts.voice },
          audioConfig: { audioEncoding: 'MP3' }
        })
      });
      if (!res.ok) {
        let body = '';
        try { body = await res.text(); } catch { /* ok */ }
        throw new TtsError(`Błąd Google TTS dla zdania nr ${i + 1} (${res.status}): ${body.slice(0, 300)}`, i + 1, text);
      }
      const json = await res.json();
      audioBase64 = json?.audioContent;
      if (!audioBase64) {
        throw new TtsError(`Google TTS nie zwrócił audio dla zdania nr ${i + 1}.`, i + 1, text);
      }
    } catch (err) {
      if (err instanceof TtsError) throw err;
      throw new TtsError(err instanceof Error ? err.message : String(err), i + 1, text);
    }

    const buf = Buffer.from(audioBase64, 'base64');
    if (buf.length === 0) {
      throw new TtsError(`Pusty plik audio dla zdania nr ${i + 1}.`, i + 1, text);
    }
    fs.writeFileSync(file, buf);

    // Sprawdź, że plik da się odczytać i ma długość > 0.
    const stat = fs.statSync(file);
    if (stat.size === 0) {
      throw new TtsError(`Plik audio zdania nr ${i + 1} ma rozmiar 0.`, i + 1, text);
    }

    // Szacuj długość na podstawie liczby znaków (bez zmiany tempa głosu).
    // Przybliżenie: ~15 znaków na sekundę dla polskiego lektora.
    const durationSec = Math.max(0.5, text.length / 15);

    results.push({ index: i + 1, text, file, durationSec });
    await sleep(200); // łagodne ograniczenie liczby zapytań
  }
  return results;
}
