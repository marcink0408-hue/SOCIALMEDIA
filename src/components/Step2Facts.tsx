import { useState } from 'react';
import type { AppData, FactData } from '../types';

export default function Step2Facts({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  const article = data.project.topic?.selectedArticle;
  const [fullText] = useState(article?.extract || '');
  const [selectedText, setSelectedText] = useState('');
  const [facts, setFacts] = useState<FactData[]>(data.project.facts);

  const addFact = () => {
    const t = selectedText.trim();
    if (!t) return;
    if (facts.length >= 3) { alert('Masz już 3 fakty. Usuń jeden, aby dodać nowy.'); return; }
    const next = { ...data };
    const fact: FactData = {
      id: Date.now().toString(),
      text: t,
      sourceUrl: article?.url || '',
      verified: false,
    };
    next.project.facts = [...facts, fact];
    setFacts(next.project.facts);
    setSelectedText('');
    onUpdate(next);
  };

  const removeFact = (id: string) => {
    const next = { ...data };
    next.project.facts = facts.filter(f => f.id !== id);
    setFacts(next.project.facts);
    onUpdate(next);
  };

  return (
    <div className="space-y-6">
      <div className="card">
        <h3 className="text-lg font-semibold mb-3">2. Wybierz 3 fakty</h3>
        <p className="text-sm text-slate-400 mb-4">Zaznacz tekst w artykule (minimum 3 zdania), a następnie kliknij „Dodaj fakt”. Link źródła doda się automatycznie.</p>
        <p className="text-sm text-slate-400 mb-2">Podpowiedź: sprawdź najciekawszy fakt w drugim źródle.</p>
        <div className="bg-slate-900 border border-slate-700 rounded-xl p-4 min-h-[200px] mb-4" onMouseUp={() => {
          const sel = window.getSelection();
          if (sel) setSelectedText(sel.toString());
        }}>
          {fullText || 'Treść artykułu zostanie wyświetlona tutaj po wyborze tematu w kroku 1.'}
        </div>
        <div className="flex gap-2">
          <textarea className="input h-24 font-mono text-sm" value={selectedText} onChange={e => setSelectedText(e.target.value)} placeholder="Zaznaczony tekst pojawi się tutaj…" />
          <button className="btn-primary px-6" onClick={addFact} disabled={!selectedText.trim() || facts.length >= 3}>Dodaj fakt</button>
        </div>
      </div>

      {facts.length > 0 && (
        <div className="card">
          <h3 className="text-lg font-semibold mb-3">Wybrane fakty ({facts.length}/3)</h3>
          <div className="space-y-3">
            {facts.map(f => (
              <div key={f.id} className="bg-slate-900 border border-slate-700 rounded-xl p-4">
                <p className="text-sm text-slate-300 mb-2">“{f.text}”</p>
                <p className="text-xs text-cyan-400 mb-1">Źródło: <a href={f.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">{f.sourceUrl}</a></p>
                <div className="flex items-center gap-2">
                  <input type="checkbox" checked={f.verified} onChange={() => {
                    const next = { ...data };
                    const ff = next.project.facts.find(x => x.id === f.id);
                    if (ff) ff.verified = !ff.verified;
                    onUpdate(next);
                  }} className="accent-cyan-500" />
                  <label className="text-xs text-slate-400">Fakt zweryfikowany</label>
                  <button className="ml-auto text-xs text-red-400 hover:text-red-300 underline" onClick={() => removeFact(f.id)}>Usuń</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {facts.length === 3 && (
        <div className="bg-green-900/20 border border-green-700 rounded-xl p-4">
          <p className="text-sm text-green-200">✓ Masz 3 fakty. Przejdź do kroku 3, aby wygenerować scenariusz.</p>
        </div>
      )}
    </div>
  );
}