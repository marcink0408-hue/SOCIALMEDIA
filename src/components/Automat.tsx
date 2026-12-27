'use client';

import { useState } from 'react';
import { useApp } from '../App';
import { searchWikipedia, getWikipediaPage, searchWikimediaImages, generateWithGemini, generateTtsWithGemini, pcmToWav } from '../lib/api';

const STEP_LABELS: Record<string, string> = {
  city: 'Miasto',
  topic: 'Temat',
  facts: 'Fakty',
  scenario: 'Scenariusz',
  images: 'Zdjęcia',
  voice: 'Lektor',
  montage: 'Montaż',
  approve: 'Zatwierdź',
  publish: 'Opublikuj',
};

export default function Automat() {
  const { state, dispatch, settings } = useApp();
  const project = state.project;
  const [cityInput, setCityInput] = useState('');
  const [tab, setTab] = useState<'automat'|'cinematic'|'settings'>('automat');
  const geminiKey = settings.geminiApiKey || '';
  const hasKey = !!geminiKey;
  const stepOrder: string[] = ['city','topic','facts','scenario','images','voice','montage','approve','publish'];
  const currentStep: string = project.currentStep > 0 && project.currentStep <= stepOrder.length
    ? stepOrder[project.currentStep - 1]
    : 'city';
  const progress = Math.round(((stepOrder.indexOf(currentStep)) / (stepOrder.length - 1)) * 100);

  const runStep = async (step: string) => {
    dispatch({ type: 'SET_STEP_LABEL', payload: { label: STEP_LABELS[step] || step, loading: true } });
    try {
      switch (step) {
        case 'topic': await runTopic(); break;
        case 'facts': await runFacts(); break;
        case 'scenario': await runScenario(); break;
        case 'images': await runImages(); break;
        case 'voice': await runVoice(); break;
        case 'montage': await runMontage(); break;
        default: break;
      }
    } catch (e: any) {
      dispatch({ type: 'SET_STEP_ERROR', payload: e.message || String(e) });
    } finally {
      dispatch({ type: 'SET_STEP_LABEL', payload: { label: STEP_LABELS[step] || step, loading: false } });
    }
  };

  const nextStep = () => {
    const idx = stepOrder.indexOf(currentStep);
    if (idx < stepOrder.length - 1) {
      dispatch({ type: 'SET_CURRENT_STEP', payload: idx + 2 });
      runStep(stepOrder[idx + 1]);
    }
  };

  const startAutomat = async (city: string) => {
    dispatch({ type: 'SET_CITY', payload: city });
    dispatch({ type: 'SET_CURRENT_STEP', payload: 2 });
    await runStep('topic');
  };

  const runTopic = async () => {
    const city = project.topic?.city || cityInput;
    if (!city) throw new Error('Podaj miasto');
    const results = await searchWikipedia(city);
    if (!results.length) throw new Error('Brak wyników z Wikipedii dla tego miasta');
    const chosen = results[0];
    const page = await getWikipediaPage(chosen.pageid);
    dispatch({ type: 'SET_TOPIC', payload: {
      city,
      articles: results,
      selectedArticle: page,
      chosenTopic: page.title,
      backupTopics: results.slice(1, 3).map((r: any) => r.title),
    } });
    nextStep();
  };

  const runFacts = async () => {
    const article = project.topic?.selectedArticle;
    if (!article) throw new Error('Brak artykułu');
    const extract = article.extract || '';
    const sentences = extract.split(/[.!?]+/).filter((s: string) => s.trim().length > 20).slice(0, 10);
    const facts = sentences.slice(0, 3).map((s: string, i: number) => ({
      id: `fact-${i}`,
      text: s.trim(),
      sourceName: article.title || '',
      sourceUrl: article.url,
      verified: true,
    }));
    dispatch({ type: 'SET_FACTS', payload: facts });
    nextStep();
  };

  const runScenario = async () => {
    const article = project.topic?.selectedArticle;
    if (!article) throw new Error('Brak artykułu');
    if (!hasKey) {
      nextStep();
      return;
    }
    const prompt = `Napisz scenariusz rolki (80-95 słów po polsku) o mieście ${article.title} na podstawie tego tekstu: ${article.extract.slice(0, 3000)}. Wymagania: hak w pierwszym zdaniu, pytanie na końcu. Podaj też tytuł, opis i hashtagi.`;
    const model = settings.selectedModel || 'models/gemini-2.0-flash';
    const aiResponse = await generateWithGemini(geminiKey, model, prompt);
    const wordCount = aiResponse.split(/\s+/).filter((w: string) => w.length > 0).length;
    dispatch({ type: 'SET_SCENARIO', payload: { aiResponse, wordCount, model } });
    nextStep();
  };

  const runImages = async () => {
    const article = project.topic?.selectedArticle;
    const query = article ? article.title : project.topic?.city || '';
    if (!query) throw new Error('Brak tematu');
    const imgs = await searchWikimediaImages(query, 6);
    if (imgs.length === 0) {
      dispatch({ type: 'SET_IMAGES_EMPTY' });
      nextStep();
      return;
    }
    const images = imgs.map((img: any, i: number) => ({
      id: `img-${i}`,
      url: img.url,
      thumbUrl: img.thumbUrl,
      title: img.title,
      author: img.author,
      license: img.license,
      licenseUrl: img.licenseUrl,
      source: 'wikimedia' as const,
      sourceUrl: img.url,
      downloaded: false,
    }));
    dispatch({ type: 'SET_IMAGES', payload: images });
    nextStep();
  };

  const runVoice = async () => {
    if (!hasKey) {
      dispatch({ type: 'SET_VOICE_NO_KEY' });
      nextStep();
      return;
    }
    const scenario = project.scenario;
    if (!scenario) throw new Error('Brak scenariusza');
    const model = settings.selectedModel || 'models/gemini-2.0-flash';
    try {
      const { audioData } = await generateTtsWithGemini(geminiKey, model, scenario.aiResponse);
      const wav = pcmToWav(audioData);
      const blob = new Blob([wav], { type: 'audio/wav' });
      const url = URL.createObjectURL(blob);
      const duration = Math.ceil((audioData.byteLength / 2) / 24000);
      dispatch({ type: 'SET_VOICE', payload: {
        method: 'gemini' as const,
        audioUrl: url,
        duration,
        text: scenario.aiResponse,
        model,
      } });
    } catch (e) {
      dispatch({ type: 'SET_VOICE_NO_KEY' });
    }
    nextStep();
  };

  const runMontage = async () => {
    dispatch({ type: 'SET_MONTAGE_READY' });
    nextStep();
  };
  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Automat – rolka z miasta</h1>
          <p className="text-gray-600">Wpisz miasto, kliknij „Zrób mi rolkę”, aplikacja robi wszystko, Ty tylko zatwierdzasz.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setTab('automat')} className={`px-4 py-2 rounded ${tab === 'automat' ? 'bg-blue-600 text-white' : 'bg-white text-gray-700 border'}`}>Automat</button>
          <button onClick={() => setTab('cinematic')} className={`px-4 py-2 rounded ${tab === 'cinematic' ? 'bg-purple-600 text-white' : 'bg-white text-gray-700 border'}`}>Tryb kinowy</button>
          <button onClick={() => setTab('settings')} className={`px-4 py-2 rounded ${tab === 'settings' ? 'bg-gray-200 text-gray-900' : 'bg-white text-gray-700 border'}`}>Ustawienia</button>
        </div>
      </header>

      {tab === 'automat' && (
        <div className="max-w-4xl mx-auto">
          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <h2 className="text-lg font-semibold mb-4">1. Wpisz miasto</h2>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="np. Kraków, Warszawa, Gdańsk"
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
                className="flex-1 px-4 py-2 border rounded-md"
              />
              <button
                onClick={() => startAutomat(cityInput)}
                disabled={!cityInput.trim()}
                className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50"
              >
                Zrób mi rolkę
              </button>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <div className="flex justify-between mb-2">
              <span className="text-sm font-medium">{STEP_LABELS[currentStep]}</span>
              <span className="text-sm text-gray-500">{progress}%</span>
            </div>
            <div className="h-3 bg-gray-200 rounded overflow-hidden">
              <div className="h-full bg-blue-600 transition-all duration-300" style={{ width: `${progress}%` }}></div>
            </div>
            {state.automation.error && <p className="mt-2 text-sm text-red-600">{state.automation.error}</p>}
          </div>

          <div className="space-y-6">
            <StepRenderer project={project} runStep={runStep} nextStep={nextStep} hasKey={hasKey} />
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="max-w-md mx-auto">
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold mb-4">Ustawienia</h2>
            <div className="mb-4">
              <label className="block text-sm font-medium mb-1">Klucz Gemini API</label>
              <input type="password" className="w-full px-3 py-2 border rounded" placeholder="aistudio.google.com/apikey" />
            </div>
            <p className="text-xs text-gray-500">Klucz przechowywany tylko w localStorage. Regulamin Google wymaga płatnych usług dla aplikacji udostępnianym użytkownikom w UE.</p>
          </div>
        </div>
      )}

      {tab === 'cinematic' && (
        <div className="max-w-4xl mx-auto">
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold mb-4">Tryb kinowy (Higgsfield)</h2>
            <div className="p-4 bg-gray-50 rounded">Tryb kinowy – wkrótce</div>
          </div>
        </div>
      )}
    </div>
  );
}

function StepRenderer({ project, runStep }: any) {
  switch (project.currentStep) {
    case 1: return <div className="bg-white rounded-lg shadow p-6"><p className="text-gray-700">Wpisz miasto powyżej i kliknij „Zrób mi rolkę”.</p></div>;
    case 2: return <div className="bg-white rounded-lg shadow p-6"><h3 className="text-lg font-semibold mb-2">Temat: {project.topic?.chosenTopic}</h3><button onClick={() => runStep('facts')} className="bg-blue-600 text-white px-4 py-2 rounded">Dalej: Fakty</button></div>;
    case 3: return <div className="bg-white rounded-lg shadow p-6"><h3 className="text-lg font-semibold mb-2">Fakty</h3><ul className="space-y-3">{project.facts.map((f: any) => <li key={f.id} className="p-2 bg-gray-50">{f.text} <a href={f.sourceUrl} className="text-xs text-blue-600">źródło</a></li>)}</ul><button onClick={() => runStep('scenario')} className="bg-blue-600 text-white px-4 py-2 rounded">Dalej: Scenariusz</button></div>;
    case 4: return <div className="bg-white rounded-lg shadow p-6"><h3 className="text-lg font-semibold mb-2">Scenariusz</h3>{project.scenario?.aiResponse && <textarea className="w-full" readOnly value={project.scenario.aiResponse} rows={4}/>}<button onClick={() => runStep('images')} className="bg-blue-600 text-white px-4 py-2 rounded">Dalej: Zdjęcia</button></div>;
    case 5: return <div className="bg-white rounded-lg shadow p-6"><h3 className="text-lg font-semibold mb-2">Zdjęcia</h3><div className="grid grid-cols-3 gap-2">{project.images.map((img: any) => <div key={img.id} className="border p-2"><img src={img.thumbUrl} className="w-full h-24 object-cover"/><p className="text-xs">{img.author}</p></div>)}</div><button onClick={() => runStep('voice')} className="bg-blue-600 text-white px-4 py-2 rounded">Dalej: Lektor</button></div>;
    case 6: return <div className="bg-white rounded-lg shadow p-6"><h3 className="text-lg font-semibold mb-2">Lektor</h3>{project.voice?.audioUrl && <audio controls className="w-full" src={project.voice.audioUrl}/>}<button onClick={() => runStep('montage')} className="bg-blue-600 text-white px-4 py-2 rounded">Dalej: Montaż</button></div>;
    case 7: return <div className="bg-white rounded-lg shadow p-6"><h3 className="text-lg font-semibold mb-2">Montaż</h3><p>Film gotowy do podglądu.</p></div>;
    case 8: return <div className="bg-white rounded-lg shadow p-6"><h3 className="text-lg font-semibold mb-2">Zatwierdź</h3><button className="bg-green-600 text-white px-4 py-2 rounded">Zatwierdzam</button></div>;
    case 9: return <div className="bg-white rounded-lg shadow p-6"><h3 className="text-lg font-semibold mb-2">Publikacja</h3><button className="bg-blue-600 text-white px-4 py-2 rounded" onClick={() => window.open('https://business.facebook.com/latest/composer','_blank')}>Meta Business Suite</button></div>;
    default: return null;
  }
}