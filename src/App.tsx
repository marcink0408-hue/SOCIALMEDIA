import { useState, useEffect, useReducer, useRef, useContext, createContext } from 'react';
import type { AppData, ResearchState } from './types';
import { getDefaultMonetizationReport } from './config/monetizationRules';
import { loadData, saveData, exportJSON, importJSON, loadFromFirebase, migrateStoredData, rehydrateUrls } from './storage';
import Kreator from './components/Kreator';
import Automat from './components/Automat';

const AppContext = createContext<{ state: AppData; dispatch: React.Dispatch<any>; settings: any } | null>(null);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

const automationReducer = (state: AppData, action: { type: string; payload: any }): AppData => {
  const next = { ...state, updatedAt: new Date().toISOString() };
  switch (action.type) {
    case 'SET_STARTED':
      return { ...next, started: action.payload === undefined ? true : action.payload };
    case 'SET_CITY':
      next.project = { ...next.project, topic: { ...(next.project.topic || {} as any), city: action.payload } };
      return next;
    case 'SET_CURRENT_STEP':
      next.project = { ...next.project, currentStep: action.payload };
      return next;
    case 'SET_STEP_LABEL':
      return next;
    case 'SET_STEP_ERROR':
      return { ...next, automation: { ...next.automation, error: action.payload } };
    case 'SET_TOPIC':
      next.project = { ...next.project, topic: action.payload, currentStep: 2 };
      return next;
    case 'SET_BACKUP_TOPIC':
      if (next.project.topic) next.project.topic.chosenTopic = action.payload;
      return next;
    case 'SET_FACTS':
      next.project = { ...next.project, facts: action.payload, currentStep: 3 };
      return next;
    case 'SET_SCENARIO':
      next.project = { ...next.project, scenario: {
        prompt: '',
        aiResponse: action.payload.aiResponse,
        aiService: 'openrouter',
        wordCount: action.payload.wordCount,
        status: 'good',
        model: action.payload.model,
        title: '',
        description: '',
        hashtags: [],
      }, currentStep: 4 };
      return next;
    case 'SET_SCENARIO_NO_KEY':
      next.project = { ...next.project, currentStep: 4 };
      return next;
    case 'SET_IMAGES':
      next.project = { ...next.project, images: action.payload, currentStep: 5 };
      return next;
    case 'SET_IMAGES_EMPTY':
      next.project = { ...next.project, images: [], currentStep: 5 };
      return next;
    case 'SET_VOICE':
      next.project = { ...next.project, voice: action.payload, currentStep: 6 };
      return next;
    case 'SET_VOICE_NO_KEY':
      next.project = { ...next.project, voice: { id: 'voice-1', method: 'record', audioUrl: null, audioFileId: null, duration: 0, text: '', file: null, model: '' }, currentStep: 6 };
      return next;
    case 'SET_MONTAGE_READY':
      next.project = { ...next.project, video: { ...(next.project.video || {} as any), approved: false }, currentStep: 7 };
      return next;
    case 'SET_MONTAGE_ERROR':
      return { ...next, automation: { ...next.automation, error: action.payload } };
    case 'SET_DATA':
      return { ...action.payload, updatedAt: new Date().toISOString() };
    case 'SET_RESEARCH':
      return { ...state, research: action.payload, updatedAt: new Date().toISOString() };
    case 'TOGGLE_FACT_SELECTION':
      if (state.research) {
        const facts = state.research.facts.map(f =>
          f.id === action.payload ? { ...f, selected: !f.selected } : f
        );
        return { ...state, research: { ...state.research, facts, selectedCount: facts.filter(f => f.selected).length }, updatedAt: new Date().toISOString() };
      }
      return state;
    case 'SET_FACTS_FROM_RESEARCH':
      if (state.research) {
        const selected = state.research.facts.filter(f => f.selected);
        const nextFacts = selected.map((f) => ({
          id: f.id,
          text: f.text,
          sourceName: f.sourceName,
          sourceUrl: f.sourceUrl,
          verified: f.verifiedBySource,
        }));
        const next = { ...state };
        next.project = { ...next.project, facts: nextFacts, currentStep: 3 };
        next.research = { ...next.research, status: 'results' } as ResearchState;
        return next;
      }
      return state;
    case 'SET_MONETIZATION_REPORT':
      return { ...state, project: { ...state.project, monetization: action.payload }, updatedAt: new Date().toISOString() };
    case 'SET_MUSIC_RECOMMENDATION':
      return {
        ...state,
        project: {
          ...state.project,
          monetization: state.project.monetization
            ? { ...state.project.monetization, musicRecommendation: action.payload }
            : getDefaultMonetizationReport(),
        },
        updatedAt: new Date().toISOString(),
      };
    case 'SET_MUSIC_IMPORTED':
      return {
        ...state,
        project: {
          ...state.project,
          monetization: state.project.monetization
            ? {
                ...state.project.monetization,
                musicRecommendation: state.project.monetization.musicRecommendation
                  ? { ...state.project.monetization.musicRecommendation, imported: true, fileId: action.payload }
                  : undefined,
              }
            : getDefaultMonetizationReport(),
        },
        updatedAt: new Date().toISOString(),
      };
    default:
      return state;
  }
};

function AppProvider({ children }: { children: React.ReactNode }) {
  const [data] = useState<AppData>(loadData);
  const [state, dispatch] = useReducer(automationReducer, data);
  const [rehydrated, setRehydrated] = useState(false);
  const saveErrorRef = useRef<string | null>(null);

  // Inicjalizacja: automatyczna migracja dużych plików z localStorage do IndexedDB
  // oraz przywrócenie tymczasowych adresów obiektów z IndexedDB do pamięci sesji.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let current = state;
      const needsMigration = current.project.images.some(
        img => !img.fileId && (/^(blob:|data:)/i.test(img.url || ''))
      );
      if (needsMigration) {
        const { data: migrated, report } = await migrateStoredData(current);
        current = migrated;
        const r = saveData(current);
        if (!r.ok) saveErrorRef.current = r.error;
        if (report.errors.length) alert('Migracja plików – problemy: ' + report.errors.join('; '));
        else if (report.migrated > 0) alert('Przeniesiono ' + report.migrated + ' pliki multimedialne do IndexedDB (bezpieczny zapis).');
      }
      const hydrated = await rehydrateUrls(current);
      if (!cancelled) dispatch({ type: 'SET_DATA', payload: hydrated });
      setRehydrated(true);
    })();
    return () => { cancelled = true; };
  }, []);

  // Zapis z obsługą QuotaExceededError i błędów IndexedDB – stan w pamięci nigdy nie jest tracony.
  useEffect(() => {
    if (!rehydrated) return;
    const result = saveData(state);
    if (!result.ok) {
      if (saveErrorRef.current !== result.error) {
        saveErrorRef.current = result.error;
        alert('Błąd zapisu danych: ' + result.error + '. Stan zachowany w pamięci sesji; lokalne pliki multimedialne w IndexedDB.');
      }
    } else {
      saveErrorRef.current = null;
    }
  }, [state, rehydrated]);

  const settings = state.settings;

  return (
    <AppContext.Provider value={{ state, dispatch, settings }}>
      {children}
    </AppContext.Provider>
  );
}

function FirstTimeTab({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  const items = [
    { id: 'fbPage', label: 'Załóż Stronę na Facebooku', url: 'https://www.facebook.com/pages/create', done: data.user.fbPageId !== '' },
    { id: 'fbPhotos', label: 'Dodaj zdjęcia i opis na Stronę', url: 'https://www.facebook.com/', done: data.user.fbPageName !== '' },
    { id: 'mbs', label: 'Sprawdź Meta Business Suite', url: 'https://business.facebook.com/latest/composer', done: data.user.hasMetaBusinessSuite },
    { id: 'google', label: 'Załóż konto Google', url: 'https://accounts.google.com/', done: data.user.googleAccount },
    { id: 'eleven', label: 'Załóż konto ElevenLabs', url: 'https://elevenlabs.io/', done: data.user.elevenlabsAccount },
  ];
  return (
    <section className="flex-1 overflow-y-auto p-4">
      <h2 className="text-2xl font-bold mb-6">Pierwszy raz – lista kontrolna</h2>
      <p className="text-sm text-slate-400 mb-6">Uzupełnij te kroki przed pierwszą publikacją. Każdy przycisk otwiera stronę w nowej karcie.</p>
      {items.map((it) => (
        <div key={it.id} className="card mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold">{it.label}</h3>
            <p className="text-sm text-slate-400 mt-1">{it.done ? 'Ukończono' : 'Do zrobienia'}</p>
          </div>
          <div className="flex gap-2">
            <a href={it.url} target="_blank" rel="noopener noreferrer" className="open-tab-btn">Otwórz</a>
            <button className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${it.done ? 'bg-green-600 text-white' : 'bg-slate-700 text-slate-200 hover:bg-slate-600'}`} onClick={() => {
              const next = { ...data };
              const u = { ...next.user };
              switch (it.id) {
                case 'fbPage': u.fbPageId = it.done ? '' : 'page-' + Date.now(); u.fbPageName = it.done ? '' : 'Moja Strona'; break;
                case 'fbPhotos': u.fbPageName = it.done ? '' : 'Moja Strona'; break;
                case 'mbs': u.hasMetaBusinessSuite = !it.done; break;
                case 'google': u.googleAccount = !it.done; break;
                case 'eleven': u.elevenlabsAccount = !it.done; break;
              }
              next.user = u;
              onUpdate(next);
            }}>{it.done ? '✓' : 'Oznacz'}</button>
          </div>
        </div>
      ))}
    </section>
  );
}

function ToolsTab() {
  const tools = [
    { name: 'Instagram', url: 'https://instagram.com/', desc: 'Publikowanie rolek i zdjęć.', type: 'darmowe', cat: 'Społecznościowe' },
    { name: 'TikTok', url: 'https://tiktok.com/', desc: 'Krótkie wideo i trendy.', type: 'darmowe', cat: 'Społecznościowe' },
    { name: 'YouTube Studio', url: 'https://studio.youtube.com/', desc: 'Zarządzanie kanałem YouTube.', type: 'darmowe', cat: 'Wideo' },
    { name: 'Leonardo.ai', url: 'https://leonardo.ai/', desc: 'Generowanie obrazów AI.', type: 'freemium', cat: 'AI' },
    { name: 'HeyGen', url: 'https://heygen.com/', desc: 'Awatary mówiące AI.', type: 'płatne', cat: 'AI' },
    { name: 'Kling AI', url: 'https://klingai.com/', desc: 'Generowanie wideo AI.', type: 'płatne', cat: 'AI' },
    { name: 'Midjourney', url: 'https://midjourney.com/', desc: 'Tworzenie grafik AI.', type: 'płatne', cat: 'AI' },
  ];
  const typeLabel = (t: string) => t === 'darmowe' ? 'Darmowe' : t === 'płatne' ? 'Płatne' : 'Darmowe / płatne';
  return (
    <section className="flex-1 overflow-y-auto p-4">
      <h2 className="text-2xl font-bold mb-6">Wszystkie strony i narzędzia</h2>
      <div className="space-y-3">
        {tools.map((t) => (
          <div key={t.name} className="card flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold">{t.name}</h3>
              <p className="text-sm text-slate-400">{t.desc}</p>
              <p className="text-xs text-slate-500 mt-1">{t.cat} · {typeLabel(t.type)}</p>
            </div>
            <a href={t.url} target="_blank" rel="noopener noreferrer" className="open-tab-btn">Otwórz</a>
          </div>
        ))}
      </div>
    </section>
  );
}

function ResultsTab({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  const [form, setForm] = useState({ link: '', views: '', shares: '', comments: '', watch: '' });
  const add = () => {
    const next = { ...data };
    next.results.push({
      id: Date.now().toString(),
      postLink: form.link,
      views: Number(form.views) || 0,
      shares: Number(form.shares) || 0,
      comments: Number(form.comments) || 0,
      watchTime: Number(form.watch) || 0,
      date: new Date().toISOString(),
    });
    onUpdate(next);
    setForm({ link: '', views: '', shares: '', comments: '', watch: '' });
  };
  const totalViews = data.results.reduce((s, r) => s + r.views, 0);
  return (
    <section className="flex-1 overflow-y-auto p-4">
      <h2 className="text-2xl font-bold mb-6">Wyniki postów</h2>
      <div className="card mb-6">
        <h3 className="text-lg font-semibold mb-4">Dodaj wynik</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="label">Link do posta</label><input className="input" value={form.link} onChange={e => setForm({...form, link: e.target.value})} placeholder="https://..."/></div>
          <div><label className="label">Wyświetlenia</label><input className="input" type="number" value={form.views} onChange={e => setForm({...form, views: e.target.value})}/></div>
          <div><label className="label">Udostępnienia</label><input className="input" type="number" value={form.shares} onChange={e => setForm({...form, shares: e.target.value})}/></div>
          <div><label className="label">Komentarze</label><input className="input" type="number" value={form.comments} onChange={e => setForm({...form, comments: e.target.value})}/></div>
          <div><label className="label">Czas oglądania (min)</label><input className="input" type="number" value={form.watch} onChange={e => setForm({...form, watch: e.target.value})}/></div>
          <div className="md:col-span-2"><button className="btn-primary" onClick={add}>Dodaj wynik</button></div>
        </div>
        <p className="mt-4 text-sm text-slate-400">Gdzie znaleźć: Meta Business Suite → Narzędzia publikacji → Opublikowana zawartość → Roleki → statystyki posta.</p>
      </div>
      <div className="card">
        <h3 className="text-lg font-semibold mb-4">Łączne wyświetlenia: {totalViews}</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr className="border-b border-slate-700"><th className="pb-2 text-slate-400">Data</th><th className="pb-2 text-slate-400">Link</th><th className="pb-2 text-slate-400">Wyśw.</th><th className="pb-2 text-slate-400">Udostępn.</th><th className="pb-2 text-slate-400">Koment.</th><th className="pb-2 text-slate-400">Czas (min)</th></tr></thead>
            <tbody>
              {data.results.slice().reverse().map(r => (
                <tr key={r.id} className="border-b border-slate-800"><td className="py-2 text-slate-300">{new Date(r.date).toLocaleDateString('pl-PL')}</td><td className="py-2 text-cyan-400 text-xs truncate max-w-xs">{r.postLink}</td><td className="py-2 text-slate-300">{r.views}</td><td className="py-2 text-slate-300">{r.shares}</td><td className="py-2 text-slate-300">{r.comments}</td><td className="py-2 text-slate-300">{r.watchTime}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function EarningsTab() {
  return (
    <section className="flex-1 overflow-y-auto p-4">
      <h2 className="text-2xl font-bold mb-6">Zarobki</h2>
      <div className="card mb-6">
        <h3 className="text-lg font-semibold mb-2">Limit działalności nierejestrowanej (kwartał)</h3>
        <p className="text-lg mb-4">2026: <span className="text-cyan-400 font-bold">10 813,50 zł</span> · 2027: <span className="text-cyan-400 font-bold">11 137,50 zł</span></p>
        <p className="text-sm text-slate-400">Przychód do tego limitu nie wymaga rejestracji działalności.</p>
      </div>
      <div className="card mb-6">
        <h3 className="text-lg font-semibold mb-2">Facebook / Meta</h3>
        <p className="text-sm text-slate-400">Meta płaci twórcom tylko po zaproszeniu (program bonusowy / reklamy w rolek).</p>
      </div>
      <div className="card">
        <h3 className="text-lg font-semibold mb-2">Inne źródła przychodu</h3>
        <ul className="list-disc list-inside text-sm text-slate-300 space-y-2">
          <li>Współprace z markami i lokalnymi firmami</li>
          <li>Afiliacja (polecanie produktów/usług)</li>
          <li>Sprzedaż e-booków i przewodników po miastach</li>
          <li>Płatne subskrypcje i darowizny od obserwatorów</li>
        </ul>
      </div>
    </section>
  );
}

function PlanTab({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  const [newTask, setNewTask] = useState('');
  const add = () => {
    if (!newTask.trim()) return;
    const next = { ...data };
    next.plan.push({ id: Date.now().toString(), day: 'Dziś', task: newTask, completed: false, date: new Date().toISOString() });
    onUpdate(next);
    setNewTask('');
  };
  return (
    <section className="flex-1 overflow-y-auto p-4">
      <h2 className="text-2xl font-bold mb-6">Plan publikacji</h2>
      <div className="card mb-6">
        <h3 className="text-lg font-semibold mb-2">Dziś: jedno zadanie</h3>
        <div className="flex gap-2">
          <input className="input flex-1" value={newTask} onChange={e => setNewTask(e.target.value)} placeholder="np. Napisz scenariusz pierwszej rolki"/>
          <button className="btn-primary" onClick={add}>Dodaj</button>
        </div>
        <p className="mt-3 text-sm text-slate-400">Dni 1–14: jedna rolka dziennie. Potem 1–2 rolki na tydzień.</p>
      </div>
      <div className="card">
        <h3 className="text-lg font-semibold mb-4">Zadania</h3>
        <div className="space-y-2">
          {data.plan.map(p => (
            <div key={p.id} className="flex items-center justify-between p-3 bg-slate-900/50 rounded-lg border border-slate-700">
              <div className="flex items-center gap-3">
                <input type="checkbox" checked={p.completed} onChange={() => {
                  const next = { ...data };
                  const t = next.plan.find(x => x.id === p.id);
                  if (t) t.completed = !t.completed;
                  onUpdate(next);
                }} className="accent-cyan-500"/>
                <span className={p.completed ? 'line-through text-slate-500' : 'text-slate-300'}>{p.task}</span>
              </div>
              <span className="text-xs text-slate-500">{new Date(p.date).toLocaleDateString('pl-PL')}</span>
            </div>
          ))}
          {data.plan.length === 0 && <p className="text-sm text-slate-500">Brak zadań. Dodaj pierwsze.</p>}
        </div>
      </div>
    </section>
  );
}

function SettingsTab({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  const [apiKey, setApiKey] = useState(data.settings.openrouterApiKey);
  const [firebaseUrl, setFirebaseUrl] = useState(data.settings.firebaseUrl);
  const [useFirebase, setUseFirebase] = useState(data.settings.useFirebase);
  const [europeanaApiKey, setEuropeanaApiKey] = useState(data.settings.europeanaApiKey);

  // Synchronizuj lokalny stan z propami przy każdej zmianie ustawień
  // (np. gdy ustawienia zostały zmienione w innym panelu – Automat → Ustawienia).
  useEffect(() => {
    setApiKey(data.settings.openrouterApiKey);
    setFirebaseUrl(data.settings.firebaseUrl);
    setUseFirebase(data.settings.useFirebase);
    setEuropeanaApiKey(data.settings.europeanaApiKey);
  }, [data.settings]);

  const save = () => {
    const next = { ...data };
    next.settings = { ...next.settings, openrouterApiKey: apiKey, firebaseUrl, useFirebase, europeanaApiKey };
    onUpdate(next);
  };

  const handleExport = () => {
    const json = exportJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'social-studio-export.json';
    a.click();
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const ok = importJSON(ev.target?.result as string);
      if (ok) {
        const next = loadData();
        onUpdate(next);
        setApiKey(next.settings.openrouterApiKey);
        setFirebaseUrl(next.settings.firebaseUrl);
        setUseFirebase(next.settings.useFirebase);
        setEuropeanaApiKey(next.settings.europeanaApiKey);
        alert('Zaimportowano dane.');
      } else {
        alert('Nieprawidłowy plik.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <section className="flex-1 overflow-y-auto p-4">
      <h2 className="text-2xl font-bold mb-6">Ustawienia</h2>
      <div className="card mb-6">
        <h3 className="text-lg font-semibold mb-2">Klucz OpenRouter API (opcjonalnie)</h3>
        <p className="text-sm text-slate-400 mb-3">Wpisz klucz z https://openrouter.ai/keys. Klucz zapisywany tylko w localStorage.</p>
        <input className="input mb-3" value={apiKey} onChange={e => setApiKey(e.target.value)} placeholder="sk-or-..." type="password" />
        <button className="btn-primary" onClick={save}>Zapisz klucz</button>
      </div>
      <div className="card mb-6">
        <h3 className="text-lg font-semibold mb-2">Firebase RTDB (opcjonalnie)</h3>
        <p className="text-sm text-slate-400 mb-3">Adres bazy Firebase. Zapis tylko pod /social_media/, rekord po rekordzie, najpierw odczyt i scalenie po updatedAt.</p>
        <input className="input mb-3" value={firebaseUrl} onChange={e => setFirebaseUrl(e.target.value)} placeholder="https://twoja-baza.firebaseio.com/" />
        <label className="flex items-center gap-2 cursor-pointer mb-3">
          <input type="checkbox" checked={useFirebase} onChange={() => setUseFirebase(!useFirebase)} className="accent-cyan-500" /> Używaj Firebase
        </label>
        <button className="btn-secondary" onClick={save}>Zapisz ustawienia Firebase</button>
      </div>
      <div className="card mb-6">
        <h3 className="text-lg font-semibold mb-2">Europeana API (opcjonalnie)</h3>
        <p className="text-sm text-slate-400 mb-3">Klucz API do europeana.eu (wskey). Bez klucza źródło Europeana jest pomijane podczas researchu. Klucz zapisywany tylko w localStorage.</p>
        <input className="input mb-3" type="password" value={europeanaApiKey} onChange={e => setEuropeanaApiKey(e.target.value)} placeholder="wskey z europeana.eu" />
      </div>
      <div className="card">
        <h3 className="text-lg font-semibold mb-2">Eksport / Import</h3>
        <p className="text-sm text-slate-400 mb-3">Wszystkie dane użytkownika i postęp są zapisywane w localStorage. Możesz je wyeksportować do pliku JSON.</p>
        <button className="btn-primary w-full mb-3" onClick={handleExport}>Eksportuj dane do JSON</button>
        <input type="file" accept=".json" onChange={handleImport} className="input w-full mb-3" />
        <button className="btn-outline w-full" onClick={() => { localStorage.removeItem('social_studio_v1'); location.reload(); }}>Wyczyść wszystkie dane</button>
      </div>
    </section>
  );
}

function AppInner() {
  const { state, dispatch } = useApp()!;
  const data = state;
  const [activeTab, setActiveTab] = useState<'kreator'|'pierwszy'|'narzedzia'|'wyniki'|'zarobki'|'plan'|'ustawienia'|'automat'>('kreator');
  const [startupLoading, setStartupLoading] = useState(true);

  useEffect(() => {
    const initFirebase = async () => {
      if (data.settings.useFirebase && data.settings.firebaseUrl) {
        try {
          const remote = await loadFromFirebase(data);
          if (remote && remote.updatedAt && remote.updatedAt > data.updatedAt) {
            // remote project data replaces local
            dispatch({ type: 'SET_CURRENT_STEP', payload: data.project.currentStep });
          }
        } catch {
          // ignored – zostawiamy localStorage
        }
      }
      setStartupLoading(false);
    };
    initFirebase();
  }, []);

  const tabs = [
    { id: 'automat', label: 'Automat' },
    { id: 'kreator', label: 'Kreator roli' },
    { id: 'pierwszy', label: 'Pierwszy raz' },
    { id: 'narzedzia', label: 'Wszystkie strony' },
    { id: 'wyniki', label: 'Wyniki' },
    { id: 'zarobki', label: 'Zarobki' },
    { id: 'plan', label: 'Plan' },
    { id: 'ustawienia', label: 'Ustawienia' },
  ];

  if (startupLoading) {
    return (
      <div className="min-h-svh flex flex-col items-center justify-center bg-slate-900">
        <div className="text-cyan-500 animate-spin text-lg font-bold">Ładowanie…</div>
      </div>
    );
  }

  if (!data.started) {
    return (
      <div className="min-h-svh flex flex-col items-center justify-center bg-slate-900 p-6">
        <div className="max-w-xl w-full text-center space-y-8">
          <div className="w-16 h-16 bg-cyan-500 rounded-2xl flex items-center justify-center text-white font-bold text-2xl mx-auto">SS</div>
          <h1 className="text-3xl font-bold text-white">Social Studio</h1>
          <p className="text-slate-400 text-lg">
            Profesjonalne studio produkcji historycznych rolek. Od researchu tematu po opublikowany materiał – w jednym przebiegu.
          </p>
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-8">
            <h2 className="text-xl font-bold mb-4">Gotowy do startu?</h2>
            <p className="text-sm text-slate-400 mb-6">Wybierz miasto, przejdź przez research tematów historycznych, zebierz fakty i źródła, przygotuj scenariusz i opublikuj rolkę.</p>
            <button className="btn-primary w-full py-6 text-xl" onClick={() => {
              dispatch({ type: 'SET_STARTED' });
              dispatch({ type: 'SET_CURRENT_STEP', payload: 1 });
              setActiveTab('automat');
            }}>Zacznij</button>
          </div>
          <div className="mt-4">
            <button className="text-sm text-slate-400 hover:text-cyan-400 underline" onClick={() => {
              localStorage.removeItem('social_studio_v1');
              location.reload();
            }}>Wyczyść dane i zacznij od nowa</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-svh flex flex-col">
      <header className="bg-slate-900/80 border-b border-slate-700 sticky top-0 z-50 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-cyan-500 rounded-lg flex items-center justify-center text-white font-bold text-xs">SS</div>
            <h1 className="text-xl font-bold text-white">Social Studio</h1>
          </div>
          <nav className="flex gap-1 overflow-x-auto pb-1">
            {tabs.map(t => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as typeof activeTab)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${activeTab === t.id ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-500/30' : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'}`}
              >
                {t.label}
              </button>
            ))}
            {data.started && (
              <button
                onClick={() => {
                  dispatch({ type: 'SET_STARTED', payload: false });
                  setActiveTab('kreator');
                }}
                className="px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white ml-2 border border-slate-600"
              >
                ⬅ Powrót do ekranu startowego
              </button>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-4 md:p-6">
        {activeTab === 'automat' && <Automat />}
        {activeTab === 'kreator' && <Kreator data={data} onUpdate={(d: any) => dispatch({ type: 'SET_CURRENT_STEP', payload: d.project.currentStep }) as any} />}
        {activeTab === 'pierwszy' && <FirstTimeTab data={data} onUpdate={(d: any) => dispatch({ type: 'SET_CURRENT_STEP', payload: d.project.currentStep }) as any} />}
        {activeTab === 'narzedzia' && <ToolsTab />}
        {activeTab === 'wyniki' && <ResultsTab data={data} onUpdate={(d: any) => dispatch({ type: 'SET_CURRENT_STEP', payload: d.project.currentStep }) as any} />}
        {activeTab === 'zarobki' && <EarningsTab />}
        {activeTab === 'plan' && <PlanTab data={data} onUpdate={(d: any) => dispatch({ type: 'SET_CURRENT_STEP', payload: d.project.currentStep }) as any} />}
        {activeTab === 'ustawienia' && <SettingsTab data={data} onUpdate={(d: any) => dispatch({ type: 'SET_DATA', payload: d }) as any} />}
      </main>

      <footer className="bg-slate-900 border-t border-slate-700 py-4 text-center">
        <p className="text-xs text-slate-500">Social Studio · Dane w localStorage</p>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppInner />
    </AppProvider>
  );
}
