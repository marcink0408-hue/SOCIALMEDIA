'use client';

import { useState } from 'react';
import { useApp } from '../App';

const STEP_LABELS: Record<string, string> = {
  city: 'Miasto',
  topic: 'Temat historyczny',
  facts: 'Fakty i źródła',
  scenario: 'Scenariusz',
  images: 'Zdjęcia i materiały',
  voice: 'Lektor',
  montage: 'Montaż',
  approve: 'Zatwierdź',
  publish: 'Opublikuj',
};

export default function Automat() {
  const { state, dispatch } = useApp();
  const project = state.project;
  const [cityInput, setCityInput] = useState('');
  const [tab, setTab] = useState<'automat'|'cinematic'|'settings'>('automat');
  const stepOrder: string[] = ['city','topic','facts','scenario','images','voice','montage','approve','publish'];
  const currentStep: string = project.currentStep > 0 && project.currentStep <= stepOrder.length
    ? stepOrder[project.currentStep - 1]
    : 'city';
  const progress = Math.round(((stepOrder.indexOf(currentStep)) / (stepOrder.length - 1)) * 100);

  const nextStep = () => {
    const idx = stepOrder.indexOf(currentStep);
    if (idx < stepOrder.length - 1) {
      dispatch({ type: 'SET_CURRENT_STEP', payload: idx + 2 });
    }
  };

  const prevStep = () => {
    const idx = stepOrder.indexOf(currentStep);
    if (idx > 0) {
      dispatch({ type: 'SET_CURRENT_STEP', payload: idx });
    }
  };

  const startCity = async (city: string) => {
    dispatch({ type: 'SET_CITY', payload: city });
    dispatch({ type: 'SET_CURRENT_STEP', payload: 2 });
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Studio historyczne – Automat</h1>
          <p className="text-gray-600">Wybierz miasto, przejdź przez research tematów, zebierz fakty i źródła, przygotuj scenariusz i opublikuj rolkę.</p>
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
                placeholder="np. Zabrze, Kraków, Górny Śląsk, kopalnia Guido"
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
                className="flex-1 px-4 py-2 border rounded-md"
              />
              <button
                onClick={() => startCity(cityInput)}
                disabled={!cityInput.trim()}
                className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50"
              >
                Przejdź do tematów
              </button>
            </div>
            {project.topic?.city && <p className="mt-2 text-sm text-slate-500">Miasto: {project.topic.city}</p>}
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
            <StepRenderer project={project} nextStep={nextStep} prevStep={prevStep} dispatch={dispatch} cityInput={cityInput} setCityInput={setCityInput} startCity={startCity} />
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
            <p className="text-xs text-gray-500">Klucz przechowywany tylko w localStorage.</p>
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

function StepRenderer({ project, nextStep, prevStep, dispatch, cityInput, setCityInput, startCity }: any) {
  switch (project.currentStep) {
    case 1: return (
      <div className="bg-white rounded-lg shadow p-6">
        <p className="text-gray-700 mb-4">Wpisz nazwę miasta, regionu lub własne hasło powyżej i kliknij „Przejdź do tematów”.</p>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="np. Zabrze, Kraków, Górny Śląsk"
            value={cityInput}
            onChange={(e: any) => setCityInput(e.target.value)}
            className="flex-1 px-4 py-2 border rounded-md"
          />
          <button
            onClick={() => startCity(cityInput)}
            disabled={!cityInput.trim()}
            className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-50"
          >
            Przejdź do tematów
          </button>
        </div>
      </div>
    );
    case 2: return (
      <div className="bg-white rounded-lg shadow p-6">
        {project.topic?.proposals?.length ? (
          <>
            <h3 className="text-lg font-semibold mb-2">Wybierz temat historyczny</h3>
            <p className="text-sm text-slate-600 mb-4">Miasto: {project.topic.city}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {project.topic.proposals.map((p: any) => (
                <button
                  key={p.id}
                  onClick={() => {
                    dispatch({ type: 'SET_TOPIC', payload: { ...project.topic, selectedProposal: p, chosenTopic: p.title, topicDescription: p.description, sourceInstitutions: [p.institution], sourceLinks: [p.sourceUrl] } });
                    nextStep();
                  }}
                  className="border border-slate-700 bg-slate-50 rounded-lg p-3 hover:border-cyan-500 transition-colors text-left"
                >
                  <div className="flex items-start justify-between mb-1">
                    <span className="text-xs font-semibold text-cyan-400">{p.category}</span>
                    <span className="text-xs text-slate-500">{p.materialType}</span>
                  </div>
                  <h4 className="font-semibold mb-1">{p.title}</h4>
                  <p className="text-xs text-slate-500 line-clamp-2">{p.description}</p>
                  <p className="text-xs text-slate-400 mt-2">{p.institution}{p.verificationNeeded ? ' · wymaga weryfikacji' : ''}</p>
                </button>
              ))}
            </div>
            {project.topic.selectedProposal && (
              <div className="mt-4 bg-green-900/20 border border-green-700 rounded-xl p-3">
                <p className="text-sm text-green-200">✓ Wybrano: {project.topic.selectedProposal.title}</p>
              </div>
            )}
          </>
        ) : (
          <>
            <h3 className="text-lg font-semibold mb-2">Temat historyczny</h3>
            <p className="text-sm text-slate-600 mb-4">Wróć do kroku 1 i wpisz miasto, aby zobaczyć propozycje tematów z archiwów i bibliotek cyfrowych.</p>
            <button onClick={() => prevStep()} className="bg-blue-600 text-white px-4 py-2 rounded">Wróć do miasta</button>
          </>
        )}
      </div>
    );
    case 3: return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold mb-2">Fakty i źródła</h3>
        <p className="text-sm text-slate-600 mb-4">Dodaj co najmniej 3 fakty z podaniem źródła. Każdy fakt musi mieć nazwę instytucji i bezpośredni link.</p>
        {project.topic?.selectedProposal && (
          <div className="mb-4 p-3 bg-slate-50 rounded border border-slate-200">
            <p className="text-xs font-semibold text-slate-600">Temat: {project.topic.selectedProposal.title}</p>
            <p className="text-xs text-slate-500">Źródło: {project.topic.selectedProposal.institution}</p>
          </div>
        )}
        <div className="space-y-3">
          {project.facts.map((f: any) => (
            <div key={f.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded border border-gray-100">
              <span className="text-gray-400">{f.id}</span>
              <div>
                <p className="text-gray-800">{f.text}</p>
                <p className="text-xs text-gray-500">{f.sourceName}</p>
                <a href={f.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 underline">{f.sourceUrl}</a>
              </div>
            </div>
          ))}
          {project.facts.length < 3 && (
            <div className="text-sm text-slate-500">Dodano {project.facts.length}/3 faktów. Użyj zakładki „Kreator roli”, aby dodać fakty ze źródłami.</div>
          )}
        </div>
        <div className="mt-6 flex gap-2">
          <button onClick={() => prevStep()} className="border border-gray-300 px-4 py-2 rounded">Wróć do tematu</button>
          {project.facts.length >= 3 ? (
            <button onClick={() => nextStep()} className="bg-blue-600 text-white px-4 py-2 rounded">Dalej: Scenariusz</button>
          ) : (
            <button disabled className="bg-blue-600 text-white px-4 py-2 rounded opacity-50">Dodaj fakty w Kreatorze</button>
          )}
        </div>
      </div>
    );
    case 4: return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold mb-2">Scenariusz</h3>
        <p className="text-sm text-slate-600 mb-4">Przygotuj pełną narrację do rolki. Możesz użyć AI (Gemini, ChatGPT, Claude) lub napisać własny tekst.</p>
        {project.scenario?.aiResponse ? (
          <div className="mb-4">
            <textarea className="w-full text-sm mb-2" readOnly value={project.scenario.aiResponse} rows={6} />
            <p className="text-xs text-gray-500">Słów: {project.scenario.wordCount}</p>
          </div>
        ) : (
          <div className="text-sm text-slate-500">Brak scenariusza. Użyj zakładki „Kreator roli” lub „Studio scenariusza”, aby przygotować narrację.</div>
        )}
        <div className="mt-6 flex gap-2">
          <button onClick={() => prevStep()} className="border border-gray-300 px-4 py-2 rounded">Wróć do faktów</button>
          {project.scenario ? (
            <button onClick={() => nextStep()} className="bg-blue-600 text-white px-4 py-2 rounded">Dalej: Zdjęcia</button>
          ) : (
            <button disabled className="bg-blue-600 text-white px-4 py-2 rounded opacity-50">Przygotuj scenariusz najpierw</button>
          )}
        </div>
      </div>
    );
    case 5: return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold mb-2">Zdjęcia i materiały</h3>
        <p className="text-sm text-slate-600 mb-4">Dodaj zdjęcia z archiwów, bibliotek cyfrowych lub własne pliki.</p>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {project.images.map((img: any) => (
            <div key={img.id} className="border rounded p-2 bg-gray-50">
              <img src={img.thumbUrl} alt={img.title} className="w-full h-24 object-cover rounded mb-2" />
              <p className="text-xs font-medium">{img.title}</p>
              <p className="text-xs text-gray-500">{img.author}</p>
            </div>
          ))}
          {project.images.length === 0 && <p className="text-sm text-slate-500 col-span-full">Brak zdjęć. Użyj kroku 4 w Kreatorze, aby dodać materiały z archiwów.</p>}
        </div>
        <div className="mt-6 flex gap-2">
          <button onClick={() => prevStep()} className="border border-gray-300 px-4 py-2 rounded">Wróć do scenariusza</button>
          {project.images.length > 0 ? (
            <button onClick={() => nextStep()} className="bg-blue-600 text-white px-4 py-2 rounded">Dalej: Lektor</button>
          ) : (
            <button disabled className="bg-blue-600 text-white px-4 py-2 rounded opacity-50">Dodaj zdjęcia najpierw</button>
          )}
        </div>
      </div>
    );
    case 6: return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold mb-2">Lektor</h3>
        {project.voice?.audioUrl ? (
          <div className="mb-4">
            <audio controls className="w-full" src={project.voice.audioUrl} />
            <p className="text-xs text-gray-500">Czas: {project.voice.duration}s · {project.voice.model}</p>
          </div>
        ) : (
          <div className="text-sm text-slate-500">Brak nagrania lektora. Użyj kroku 5 w Kreatorze lub nagraj własny głos.</div>
        )}
        <div className="mt-6 flex gap-2">
          <button onClick={() => prevStep()} className="border border-gray-300 px-4 py-2 rounded">Wróć do zdjęć</button>
          <button onClick={() => nextStep()} className="bg-blue-600 text-white px-4 py-2 rounded">Dalej: Montaż</button>
        </div>
      </div>
    );
    case 7: return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold mb-2">Montaż</h3>
        <p className="text-gray-600 mb-4">Film jest składany z Twoich zdjęć i nagrania lektora. Tytuł przez 3 s, plansza źródeł na końcu.</p>
        <div className="mt-6 flex gap-2">
          <button onClick={() => prevStep()} className="border border-gray-300 px-4 py-2 rounded">Wróć do lektora</button>
          <button onClick={() => nextStep()} className="bg-blue-600 text-white px-4 py-2 rounded">Dalej: Zatwierdź</button>
        </div>
      </div>
    );
    case 8: return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold mb-2">Zatwierdź rolkę</h3>
        <p className="text-gray-600 mb-4">Przejrzyj film, fakty ze źródłami i opis przed publikacją.</p>
        <div className="space-y-4">
          <button className="bg-green-600 text-white w-full py-3 rounded">Zatwierdzam</button>
          <button className="border border-gray-300 w-full py-3 rounded">Zmień temat / tekst / zdjęcie / głos</button>
        </div>
      </div>
    );
    case 9: return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold mb-2">Publikacja</h3>
        <div className="space-y-4">
          <button className="bg-blue-600 text-white w-full py-3 rounded">Pobierz film</button>
          <button className="border border-gray-300 w-full py-3 rounded" onClick={() => {
            window.open('https://business.facebook.com/latest/composer', '_blank');
          }}>Kopiuj opis i otwórz Meta Business Suite</button>
        </div>
      </div>
    );
    default: return null;
  }
}