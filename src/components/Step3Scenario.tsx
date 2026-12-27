import { useMemo, useState } from 'react';
import type { AppData } from '../types';

type Duration = 30 | 45 | 60;

export default function Step3Scenario({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  const topic = data.project.topic?.selectedProposal;
  const facts = data.project.facts;
  const [aiResponse, setAiResponse] = useState(data.project.scenario?.aiResponse || '');
  const [duration, setDuration] = useState<Duration>(45);
  const [tone, setTone] = useState('dokumentalny, angażujący i wiarygodny');
  const [hook, setHook] = useState('zaskakujący fakt lub pytanie');
  const [copied, setCopied] = useState(false);

  const wordCount = useMemo(() => aiResponse.trim().split(/\s+/).filter(Boolean).length, [aiResponse]);
  const charCount = aiResponse.length;
  const estimatedSeconds = Math.round(wordCount / 2.25);
  const targetWords = duration === 30 ? [55, 75] : duration === 45 ? [80, 105] : [110, 140];
  const status = wordCount === 0 ? 'empty' : wordCount < targetWords[0] ? 'too_short' : wordCount > targetWords[1] ? 'too_long' : 'good';
  const statusLabel = status === 'empty' ? 'oczekuje na tekst' : status === 'too_short' ? 'można rozwinąć' : status === 'too_long' ? 'do skrócenia' : 'w docelowym zakresie';
  const statusColor = status === 'good' ? 'text-green-400' : status === 'empty' ? 'text-slate-400' : 'text-amber-300';

  const prompt = `Jesteś doświadczonym scenarzystą krótkich form dokumentalnych na Facebook Reels, Instagram Reels i TikTok. Przygotuj oryginalny, naturalnie brzmiący scenariusz po polsku.

TEMAT: ${topic?.title || 'Nie podano tematu'}
MIASTO / REGION: ${data.project.topic?.city || 'Nie podano'}
CZAS NAGRANIA: około ${duration} sekund.
DOCELOWA DŁUGOŚĆ: ${targetWords[0]}–${targetWords[1]} słów. To orientacyjny zakres mówionego tekstu, nie limit znaków.
TON: ${tone}.
OTWARCIE: ${hook}.

FAKTY, NA KTÓRYCH WOLNO OPRZEĆ NARRACJĘ:
${facts.map((f, i) => `${i + 1}. ${f.text}\nInstytucja: ${f.sourceName || 'niepodana'}\nŹródło: ${f.sourceUrl}`).join('\n\n') || 'Brak zapisanych faktów – nie wymyślaj informacji.'}

ZASADY:
- Zacznij mocnym, konkretnym otwarciem w pierwszych 2 sekundach.
- Prowadź narrację jak krótki materiał dokumentalny: obrazowo, ale bez taniej sensacji.
- Nie dopisuj dat, nazwisk, liczb ani wydarzeń, których nie ma w faktach.
- Wyraźnie odróżniaj potwierdzone fakty od lokalnych opowieści i hipotez.
- Pisz krótkimi zdaniami, które dobrze brzmią na głos.
- Zbuduj napięcie i zakończ mocną puentą albo pytaniem do widzów.
- Nie dodawaj nagłówków, instrukcji montażowych, emoji, hashtagów ani listy źródeł do samego tekstu lektora.
- Zwróć wyłącznie gotowy tekst narracji. Nie skracaj go do 150 znaków.`;

  const saveResponse = (value: string) => {
    setAiResponse(value);
    const next = { ...data };
    const sc = next.project.scenario || { prompt: '', aiResponse: '', wordCount: 0, status: 'good' as const, aiService: 'copy' as const, model: '', title: '', description: '', hashtags: [] };
    sc.aiResponse = value;
    sc.prompt = prompt;
    sc.wordCount = value.trim().split(/\s+/).filter(Boolean).length;
    const count = sc.wordCount;
    sc.status = count < targetWords[0] ? 'too_short' : count > targetWords[1] ? 'too_long' : 'good';
    next.project.scenario = sc;
    onUpdate(next);
  };

  const openTab = (url: string, service: 'openrouter'|'chatgpt'|'claude') => {
    window.open(url, '_blank', 'noopener,noreferrer');
    const next = { ...data };
    const sc = next.project.scenario || { prompt: '', aiResponse, wordCount, status: 'good' as const, aiService: 'copy' as const, model: '', title: '', description: '', hashtags: [] };
    sc.aiService = service;
    sc.prompt = prompt;
    next.project.scenario = sc;
    onUpdate(next);
  };

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      alert('Nie udało się skopiować promptu. Zaznacz i skopiuj tekst ręcznie.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="card">
        <div className="flex items-center gap-3 mb-3">
          <span className="step-badge">3</span>
          <div>
            <h3 className="text-xl font-bold">Studio scenariusza</h3>
            <p className="text-sm text-slate-400">Pełna narracja do rolki. Liczba znaków jest informacyjna – nie ma sztucznego limitu 140 znaków.</p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-3 mb-4">
          <div><label className="label">Długość rolki</label><select className="input" value={duration} onChange={e => setDuration(Number(e.target.value) as Duration)}><option value={30}>30 sekund</option><option value={45}>45 sekund</option><option value={60}>60 sekund</option></select></div>
          <div><label className="label">Styl narracji</label><select className="input" value={tone} onChange={e => setTone(e.target.value)}><option value="dokumentalny, angażujący i wiarygodny">Dokumentalny</option><option value="tajemniczy, ale oparty na faktach">Tajemniczy</option><option value="reportażowy, lokalny i osobisty">Reportażowy</option><option value="dynamiczny, popularnonaukowy i przystępny">Popularnonaukowy</option></select></div>
          <div><label className="label">Rodzaj otwarcia</label><select className="input" value={hook} onChange={e => setHook(e.target.value)}><option>zaskakujący fakt lub pytanie</option><option>historyczna sprzeczność</option><option>zapomniana historia miejsca</option><option>detal, który zmienia spojrzenie na miasto</option></select></div>
        </div>
        <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-4 mb-4">
          <div className="flex items-center justify-between gap-2 mb-2"><h4 className="font-semibold">Prompt produkcyjny</h4><button className="copy-btn" onClick={copyPrompt}>{copied ? 'Skopiowano ✓' : 'Kopiuj prompt'}</button></div>
          <pre className="whitespace-pre-wrap text-xs leading-relaxed text-slate-300 font-sans">{prompt}</pre>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          <button className="open-tab-btn justify-center" onClick={() => openTab('https://openrouter.ai/', 'openrouter')}>Otwórz OpenRouter ↗</button>
          <button className="open-tab-btn justify-center" onClick={() => openTab('https://chatgpt.com/', 'chatgpt')}>Otwórz ChatGPT ↗</button>
          <button className="open-tab-btn justify-center" onClick={() => openTab('https://claude.ai/', 'claude')}>Otwórz Claude ↗</button>
        </div>
        <p className="text-xs text-slate-500 mt-3">Skopiuj prompt, uruchom wybrane narzędzie AI i wklej gotową narrację do edytora poniżej.</p>
      </div>

      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3"><h3 className="text-lg font-bold">Edytor narracji</h3><span className={`text-sm font-semibold ${statusColor}`}>{statusLabel}</span></div>
        <textarea className="input min-h-[300px] leading-relaxed" value={aiResponse} onChange={e => saveResponse(e.target.value)} placeholder="Wklej pełny scenariusz. Możesz go tutaj dowolnie edytować – tekst nie jest ograniczony do 140 ani 153 znaków." />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 mt-4">
          <div className="rounded-lg bg-slate-900 p-3"><p className="text-xs text-slate-500">Znaki</p><p className="text-xl font-bold">{charCount}</p></div>
          <div className="rounded-lg bg-slate-900 p-3"><p className="text-xs text-slate-500">Słowa</p><p className="text-xl font-bold">{wordCount}</p></div>
          <div className="rounded-lg bg-slate-900 p-3"><p className="text-xs text-slate-500">Szacowany czas</p><p className="text-xl font-bold">~{estimatedSeconds}s</p></div>
          <div className="rounded-lg bg-slate-900 p-3"><p className="text-xs text-slate-500">Cel</p><p className="text-xl font-bold">{targetWords[0]}–{targetWords[1]} słów</p></div>
        </div>
        <p className="text-xs text-slate-500 mt-3">Szacowany czas zależy od tempa lektora i pauz. Zakres słów jest wskazówką redakcyjną, a nie blokadą zapisu.</p>
      </div>
      {facts.length === 0 && <div className="help-box">Nie dodano jeszcze faktów ze źródłami. Wróć do kroku 2, aby scenariusz opierał się na udokumentowanych informacjach.</div>}
    </div>
  );
}
