import { useState } from 'react';
import type { AppData } from '../types';

export default function Step3Scenario({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  const topic = data.project.topic?.selectedArticle;
  const facts = data.project.facts;
  const [aiResponse, setAiResponse] = useState(data.project.scenario?.aiResponse || '');

  const factsText = facts.map(f => f.text).join('. ') || 'brak faktów';
  const prompt = `Napisz po polsku scenariusz rolki na Facebooka, 35-42 sekundy, 80-95 słów. Temat: ${topic?.title || ''}. Otwarcie: pytanie / sprzeczność / zapomniana historia. Użyj wyłącznie tych faktów: ${factsText}. Pierwsze zdanie zatrzymuje przewijanie, krótkie zdania, na końcu pytanie do widzów.`;

  const status = aiResponse.length < 60 ? 'too_short' : aiResponse.length > 140 ? 'too_long' : 'good';
  const statusLabel = status === 'too_short' ? 'za krótkie' : status === 'too_long' ? 'za długie' : 'dobrze';
  const statusColor = status === 'good' ? 'text-green-400' : 'text-red-400';

  const openTab = (url: string, service: 'gemini'|'chatgpt'|'claude') => {
    window.open(url, '_blank');
    const next = { ...data };
    const sc = next.project.scenario || { id: '', prompt: '', aiResponse: '', wordCount: 0, status: 'good', aiService: 'copy' as const, model: '' };
    sc.aiService = service;
    sc.prompt = prompt;
    sc.model = '';
    next.project.scenario = sc as any;
    onUpdate(next);
  };

  return (
    <div className="space-y-6">
      <div className="card">
        <h3 className="text-lg font-semibold mb-3">3. Scenariusz roli</h3>
        <p className="text-sm text-slate-400 mb-4">Aplikacja przygotowała prompt. Otwórz wybrane narzędzie AI, wklej prompt i wklej odpowiedź z powrotem.</p>
        <div className="example-box mb-4">{prompt}</div>
        <div className="flex gap-2 mb-4">
          <button className="open-tab-btn flex-1" onClick={() => openTab('https://gemini.google.com/app', 'gemini')}>Otwórz Gemini</button>
          <button className="open-tab-btn flex-1" onClick={() => openTab('https://chatgpt.com/', 'chatgpt')}>Zapasowo: ChatGPT</button>
          <button className="open-tab-btn flex-1" onClick={() => openTab('https://claude.ai/', 'claude')}>Zapasowo: Claude</button>
        </div>
      </div>

      <div className="card">
        <h3 className="text-lg font-semibold mb-3">Wklej odpowiedź z AI</h3>
        <textarea className="input h-32 font-mono text-sm" value={aiResponse} onChange={e => {
          setAiResponse(e.target.value);
          const next = { ...data };
          const sc = next.project.scenario || { id: '', prompt: '', aiResponse: '', wordCount: 0, status: 'good', aiService: 'copy' as const, model: '' };
          sc.aiResponse = e.target.value;
          sc.wordCount = e.target.value.split(/\s+/).filter(Boolean).length;
          sc.status = status;
          sc.model = sc.model || '';
          next.project.scenario = sc as any;
          onUpdate(next);
        }} placeholder="Wklej tutaj scenariusz z Gemini/ChatGPT/Claude…" />
        <div className="mt-2 flex justify-between">
          <span className={`text-sm font-medium ${statusColor}`}>Liczba znaków: {aiResponse.length} — {statusLabel}</span>
          <span className="text-xs text-slate-500">Idealnie: 80–95 słów / 35–42 sekundy</span>
        </div>
      </div>

      {data.settings.geminiApiKey && (
        <div className="card border-amber-700 bg-amber-900/20">
          <h4 className="text-amber-400 font-semibold mb-2">⚠ Uwaga – regulamin Google</h4>
          <p className="text-sm text-amber-200 mb-2">Używasz klucza Gemini API. Regulamin Google wymaga płatnych usług dla aplikacji udostępnianych użytkownikom w UE.</p>
          <button className="btn-primary px-6" onClick={() => {
            alert('Funkcja „Napisz tutaj” wymaga implementacji wywołania API Gemini. Wklej odpowiedź ręcznie powyżej.');
          }}>Napisz tutaj (tryb klucza API)</button>
        </div>
      )}
    </div>
  );
}