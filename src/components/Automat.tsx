'use client';

import { useState } from 'react';
import { useApp } from '../App';
import Step1Topic from './Step1Topic';
import Step2Facts from './Step2Facts';
import Step3Scenario from './Step3Scenario';
import Step4Images from './Step4Images';
import Step5Voice from './Step5Voice';
import Step6Video from './Step6Video';
import Step7Control from './Step7Control';
import Step8Publish from './Step8Publish';

const STEP_ORDER: string[] = ['city', 'topic', 'facts', 'scenario', 'images', 'voice', 'montage', 'approve', 'publish'];

export default function Automat() {
  const { state, dispatch } = useApp();
  const project = state.project;
  const [tab, setTab] = useState<'automat' | 'cinematic' | 'settings'>('automat');
  const [cityInput, setCityInput] = useState(project.topic?.city || '');

  const currentStepIndex = Math.max(0, Math.min(STEP_ORDER.length - 1, project.currentStep - 1));
  const currentStep: string = STEP_ORDER[currentStepIndex];
  const progress = Math.round((currentStepIndex / (STEP_ORDER.length - 1)) * 100);

  const handleSearchTopics = () => {
    if (!cityInput.trim()) return;
    dispatch({ type: 'SET_CITY', payload: cityInput.trim() });
    dispatch({ type: 'SET_CURRENT_STEP', payload: 2 });
  };

  const updateData = (nextState: any) => {
    dispatch({ type: 'SET_DATA', payload: nextState });
  };

  return (
    <div className="min-h-svh bg-slate-900 text-slate-100 p-4 md:p-6">
      <header className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Studio historyczne – Automat</h1>
          <p className="text-slate-400 text-sm">Wybierz miasto, przejdź przez research tematów historycznych, zebierz fakty i źródła, przygotuj scenariusz i opublikuj rolkę.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setTab('automat')} className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${tab === 'automat' ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-500/30' : 'bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 hover:text-white'}`}>Automat</button>
          <button onClick={() => setTab('cinematic')} className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${tab === 'cinematic' ? 'bg-purple-600 text-white shadow-lg shadow-purple-500/30' : 'bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 hover:text-white'}`}>Tryb kinowy</button>
          <button onClick={() => setTab('settings')} className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${tab === 'settings' ? 'bg-slate-700 text-white' : 'bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 hover:text-white'}`}>Ustawienia</button>
        </div>
      </header>

      {tab === 'automat' && (
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="card">
            <div className="flex items-center gap-3 mb-4">
              <span className="step-badge">1</span>
              <div>
                <h2 className="text-lg font-bold text-white">Miasto, region lub hasło</h2>
                <p className="text-xs text-slate-400">Wpisz nazwę miejsca, aby rozpocząć research tematów z archiwów i bibliotek cyfrowych.</p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                className="input flex-1"
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
                placeholder="np. Zabrze, Kraków, Górny Śląsk, kopalnia Guido"
              />
              <button className="btn-primary px-6" onClick={handleSearchTopics} disabled={!cityInput.trim()}>
                Szukaj tematów historycznych
              </button>
            </div>
            {project.topic?.city && (
              <p className="mt-3 text-xs text-slate-400">Miasto w projekcie: {project.topic.city}</p>
            )}
          </div>

          <div className="card">
            <div className="flex justify-between items-end mb-4">
              <div>
                <span className="text-xs font-semibold text-cyan-400 uppercase tracking-wider">{currentStep}</span>
                <h3 className="text-lg font-bold text-white mt-1">{currentStep.charAt(0).toUpperCase() + currentStep.slice(1)}</h3>
              </div>
              <span className="text-sm font-mono text-cyan-400">{progress}%</span>
            </div>
            <div className="h-2 bg-slate-700 rounded-full overflow-hidden mb-6">
              <div className="h-full bg-cyan-500 transition-all duration-300" style={{ width: `${progress}%` }}></div>
            </div>
            {state.automation.error && (
              <div className="mb-4 p-3 rounded-lg bg-red-900/20 border border-red-700/50 text-red-200 text-sm">
                {state.automation.error}
              </div>
            )}
            {state.automation.loading && (
              <div className="mb-4 p-3 rounded-lg bg-cyan-900/20 border border-cyan-700/50 text-cyan-200 text-sm flex items-center gap-2">
                <span className="animate-spin text-cyan-400">⟳</span>
                Trwa wyszukiwanie tematów z archiwów…
              </div>
            )}
          </div>

          <div className="space-y-6">
            {currentStep === 'city' && (
              <div className="card">
                <p className="text-slate-400 text-sm">Wpisz nazwę miasta, regionu lub własne hasło powyżej, a następnie kliknij „Szukaj tematów historycznych”.</p>
              </div>
            )}
            {currentStep === 'topic' && <Step1Topic data={state} onUpdate={updateData} />}
            {currentStep === 'facts' && <Step2Facts data={state} onUpdate={updateData} />}
            {currentStep === 'scenario' && <Step3Scenario data={state} onUpdate={updateData} />}
            {currentStep === 'images' && <Step4Images data={state} onUpdate={updateData} />}
            {currentStep === 'voice' && <Step5Voice data={state} onUpdate={updateData} />}
            {currentStep === 'montage' && <Step6Video data={state} onUpdate={updateData} />}
            {currentStep === 'approve' && <Step7Control data={state} onUpdate={updateData} />}
            {currentStep === 'publish' && <Step8Publish data={state} onUpdate={updateData} />}
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="max-w-md mx-auto">
          <div className="card">
            <h2 className="text-lg font-bold text-white mb-4">Ustawienia</h2>
            <SettingsForm dispatch={dispatch} settings={state.settings} />
          </div>
        </div>
      )}

      {tab === 'cinematic' && (
        <div className="max-w-4xl mx-auto">
          <div className="card">
            <h2 className="text-lg font-bold text-white mb-4">Tryb kinowy (Higgsfield)</h2>
            <CinematicMode project={project} dispatch={dispatch} updateData={updateData} />
          </div>
        </div>
      )}
    </div>
  );
}

function CinematicMode({ project }: any) {
  return (
    <div className="space-y-6">
      <p className="text-slate-400 text-sm">Tryb kinowy przygotowuje strukturę ujęć i prompty do generatora wideo Higgsfield. To przygotowanie projektu, nie generowanie gotowego filmu.</p>
      <div className="card">
        <h3 className="text-lg font-bold text-white mb-4">1. Wybór tematu i scenariusza</h3>
        <div className="mb-4">
          <p className="text-xs text-slate-500">Miasto:</p>
          <p className="text-sm text-white">{project.topic?.city || '—'}</p>
        </div>
        <div className="mb-4">
          <p className="text-xs text-slate-500">Temat:</p>
          <p className="text-sm text-white">{project.topic?.selectedProposal?.title || '—'}</p>
        </div>
        <div className="mb-4">
          <p className="text-xs text-slate-500">Scenariusz:</p>
          <p className="text-sm text-white">{project.scenario?.aiResponse ? '✓ Przygotowany' : '— Nie przygotowano (przejdź do kroku 3)'}</p>
        </div>
        <div className="mb-4">
          <p className="text-xs text-slate-500">Fakty:</p>
          <p className="text-sm text-white">{project.facts.length}/3 zebrane</p>
        </div>
        <div className="mb-4">
          <p className="text-xs text-slate-500">Zdjęcia:</p>
          <p className="text-sm text-white">{project.images.length} plików</p>
        </div>
      </div>
      <div className="card">
        <h3 className="text-lg font-bold text-white mb-4">2. Struktura ujęć (makieta)</h3>
        <p className="text-xs text-slate-400 mb-3">Przygotowana tabela ujęć z czasem, ruchem kamery i ogniskową. Eksport do pliku .shots dla renderera C++.</p>
        <div className="flex gap-2">
          <button className="btn-secondary disabled:opacity-50" disabled={!project.scenario?.aiResponse}>
            Generuj tabelę ujęć
          </button>
          <button className="btn-outline disabled:opacity-50" disabled={!project.scenario?.aiResponse}>
            Eksportuj rolka.shots
          </button>
        </div>
        {project.cinematic?.shotTable && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead><tr className="border-b border-slate-700"><th className="pb-2 text-slate-400">#</th><th className="pb-2 text-slate-400">Czas</th><th className="pb-2 text-slate-400">Opis</th><th className="pb-2 text-slate-400">Ruch kamery</th><th className="pb-2 text-slate-400">Ogniskowa</th><th className="pb-2 text-slate-400">Kadr</th></tr></thead>
              <tbody>
                {project.cinematic.shotTable.map((s: any, i: number) => (
                  <tr key={i} className="border-b border-slate-800">
                    <td className="py-2 text-slate-300">{s.number}</td>
                    <td className="py-2 text-slate-300">{s.startTime}s – {s.endTime}s</td>
                    <td className="py-2 text-slate-300">{s.description}</td>
                    <td className="py-2 text-slate-300">{s.cameraMove}</td>
                    <td className="py-2 text-slate-300">{s.focalLength}mm</td>
                    <td className="py-2 text-slate-300">{s.shotType}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <div className="card">
        <h3 className="text-lg font-bold text-white mb-4">3. Prompt do Higgsfield</h3>
        <p className="text-xs text-slate-400 mb-3">Skopiuj prompt i otwórz Higgsfield AI Video. Wgraj guide.mp4 jako referencję wideo i zdjęcia miejsca jako referencje obrazu.</p>
        <div className="mb-3">
          <textarea className="input h-32 text-sm" readOnly value={project.cinematic?.higgsfieldPrompt || 'Prompt zostanie wygenerowany po przygotowaniu makiety ujęć.'} />
        </div>
        <button className="open-tab-btn w-full" onClick={() => {
          window.open('https://higgsfield.ai/ai/video', '_blank');
        }}>Otwórz Higgsfield AI Video ↗</button>
        <p className="text-xs text-amber-400 mt-2">⚠ Generowanie wideo na Higgsfield zużywa płatne kredyty.</p>
      </div>
    </div>
  );
}

function SettingsForm({ dispatch, settings }: any) {
  const [apiKey, setApiKey] = useState(settings.openrouterApiKey);
  const [showKey, setShowKey] = useState(false);
  const [firebaseUrl, setFirebaseUrl] = useState(settings.firebaseUrl);
  const [useFirebase, setUseFirebase] = useState(settings.useFirebase);
  const [status, setStatus] = useState<'idle' | 'success' | 'error' | 'checking'>('idle');
  const [statusMsg, setStatusMsg] = useState('');

  const { state } = useApp();

  const saveSettings = () => {
    const next = { ...state };
    next.settings = { ...next.settings, openrouterApiKey: apiKey, firebaseUrl, useFirebase };
    dispatch({ type: 'SET_DATA', payload: next });
    setStatus('success');
    setStatusMsg('Klucz OpenRouter API zapisany w localStorage.');
    setTimeout(() => setStatus('idle'), 3000);
  };

  const deleteKey = () => {
    setApiKey('');
    const next = { ...state };
    next.settings = { ...next.settings, openrouterApiKey: '' };
    dispatch({ type: 'SET_DATA', payload: next });
    setStatus('success');
    setStatusMsg('Klucz usunięty.');
    setTimeout(() => setStatus('idle'), 3000);
  };

  const checkConnection = async () => {
    if (!apiKey.trim()) {
      setStatus('error');
      setStatusMsg('Wpisz klucz przed sprawdzeniem połączenia.');
      return;
    }
    setStatus('checking');
    setStatusMsg('Sprawdzanie połączenia z OpenRouter…');
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'openrouter/free',
          messages: [{ role: 'user', content: 'test' }],
          max_tokens: 1,
        }),
      });
      if (res.status === 401) {
        setStatus('error');
        setStatusMsg('Nieprawidłowy klucz OpenRouter (401)');
      } else if (res.status === 402) {
        setStatus('error');
        setStatusMsg('Problem z limitem lub płatnościami (402)');
      } else if (res.status === 429) {
        setStatus('error');
        setStatusMsg('Ograniczenie liczby zapytań (429)');
      } else if (res.status === 400) {
        setStatus('error');
        setStatusMsg('Nieprawidłowe żądanie lub model (400)');
      } else if (res.ok) {
        setStatus('success');
        setStatusMsg('Połączenie z OpenRouter OK.');
      } else {
        setStatus('error');
        setStatusMsg(`Błąd API OpenRouter (${res.status})`);
      }
    } catch {
      setStatus('error');
      setStatusMsg('Brak połączenia z siecią.');
    }
    setTimeout(() => setStatus('idle'), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="card">
        <h3 className="text-lg font-bold text-white mb-3">Klucz OpenRouter API</h3>
        <p className="text-xs text-slate-400 mb-3">Klucz z https://openrouter.ai/keys. Klucz jest przechowywany lokalnie w przeglądarce.</p>
        <div className="relative">
          <input
            type={showKey ? 'text' : 'password'}
            className="input pr-12"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="sk-or-..."
          />
          <button
            type="button"
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"
            onClick={() => setShowKey(!showKey)}
            aria-label={showKey ? 'Ukryj klucz' : 'Pokaż klucz'}
          >
            {showKey ? '🙈' : '👁'}
          </button>
        </div>
        <div className="flex gap-2 mt-3">
          <button className="btn-primary flex-1" onClick={saveSettings}>Zapisz klucz</button>
          <button className="btn-secondary flex-1" onClick={deleteKey}>Usuń klucz</button>
          <button className="btn-outline flex-1" onClick={checkConnection}>Sprawdź połączenie</button>
        </div>
        {status !== 'idle' && (
          <div className={`mt-3 p-3 rounded-lg text-xs ${status === 'success' ? 'bg-green-900/20 border border-green-700 text-green-200' : status === 'error' ? 'bg-red-900/20 border border-red-700 text-red-200' : 'bg-cyan-900/20 border border-cyan-700 text-cyan-200'}`}>
            {statusMsg}
          </div>
        )}
        <p className="text-xs text-slate-400 mt-3">Model: <span className="text-cyan-400 font-mono">openrouter/free</span></p>
        <p className="text-xs text-slate-500">Uwaga: aplikacja działa po stronie przeglądarki. Klucz API jest przechowywany lokalnie w localStorage Twojej przeglądarki, nie na serwerze.</p>
      </div>
      <div className="card">
        <h3 className="text-lg font-bold text-white mb-3">Firebase RTDB (opcjonalnie)</h3>
        <p className="text-xs text-slate-400 mb-3">Zapis tylko pod /social_media/projects/&lt;nazwa&gt;. Klucz OpenRouter nigdy nie jest eksportowany ani wysyłany do Firebase.</p>
        <input
          type="text"
          className="input mb-3"
          value={firebaseUrl}
          onChange={(e) => setFirebaseUrl(e.target.value)}
          placeholder="https://twoja-baza.firebaseio.com/"
        />
        <label className="flex items-center gap-2 cursor-pointer mb-3">
          <input
            type="checkbox"
            checked={useFirebase}
            onChange={() => setUseFirebase(!useFirebase)}
            className="accent-cyan-500"
          />
          Używaj Firebase
        </label>
        <button className="btn-secondary" onClick={saveSettings}>Zapisz ustawienia Firebase</button>
      </div>
    </div>
  );
}