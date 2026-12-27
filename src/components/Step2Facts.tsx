import { useState } from 'react';
import type { AppData, FactData } from '../types';

export default function Step2Facts({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  const [factText, setFactText] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceName, setSourceName] = useState('');
  const facts = data.project.facts;
  const topic = data.project.topic?.selectedProposal;

  const addFact = () => {
    if (!factText.trim() || !sourceUrl.trim() || facts.length >= 3) return;
    const fact: FactData = {
      id: Date.now().toString(),
      text: factText.trim(),
      sourceName: sourceName.trim(),
      sourceUrl: sourceUrl.trim(),
      verified: false,
    };
    const next = { ...data };
    next.project.facts = [...facts, fact];
    onUpdate(next);
    setFactText('');
    setSourceUrl('');
    setSourceName('');
  };

  const removeFact = (id: string) => {
    const next = { ...data };
    next.project.facts = facts.filter(f => f.id !== id);
    onUpdate(next);
  };

  const toggleVerified = (id: string) => {
    const next = { ...data };
    const fact = next.project.facts.find(item => item.id === id);
    if (fact) fact.verified = !fact.verified;
    onUpdate(next);
  };

  return (
    <div className="space-y-6">
      <div className="card">
        <div className="flex items-center gap-3 mb-3">
          <span className="step-badge">2</span>
          <div>
            <h3 className="text-xl font-bold">Karta faktów i źródeł</h3>
            <p className="text-sm text-slate-400">Każdy fakt musi mieć własny link do materiału, który go potwierdza.</p>
          </div>
        </div>
        {topic && <div className="rounded-lg bg-slate-900 p-3 mb-4"><span className="text-xs text-slate-500">TEMAT</span><p className="font-semibold">{topic.title}</p></div>}
        <div className="grid gap-4">
          <div>
            <label className="label">Fakt / informacja do wykorzystania</label>
            <textarea className="input min-h-24" value={factText} onChange={e => setFactText(e.target.value)} placeholder="Zapisz jeden konkretny fakt. Unikaj niepotwierdzonych legend przedstawianych jako wydarzenia historyczne." />
          </div>
          <div>
            <label className="label">Nazwa źródła lub instytucji</label>
            <input className="input" value={sourceName} onChange={e => setSourceName(e.target.value)} placeholder="np. Archiwum Państwowe w Katowicach, POLONA" />
          </div>
          <div>
            <label className="label">Bezpośredni link do źródła</label>
            <input className="input" type="url" value={sourceUrl} onChange={e => setSourceUrl(e.target.value)} placeholder="https://..." />
          </div>
          <button className="btn-primary" onClick={addFact} disabled={!factText.trim() || !sourceUrl.trim() || facts.length >= 3}>Dodaj fakt ({facts.length}/3)</button>
        </div>
      </div>

      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-bold">Zebrane fakty</h3>
          <span className="text-sm text-slate-400">{facts.length}/3</span>
        </div>
        {facts.length === 0 && <p className="text-sm text-slate-500">Nie dodano jeszcze faktów. Dodaj trzy informacje z wiarygodnymi źródłami.</p>}
        <div className="space-y-3">
          {facts.map((fact, index) => (
            <article key={fact.id} className="rounded-xl border border-slate-700 bg-slate-900/70 p-4">
              <div className="flex items-start gap-3">
                <span className="step-badge shrink-0">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-relaxed text-slate-200">{fact.text}</p>
                  {fact.sourceName && <p className="mt-2 text-xs text-slate-400">Źródło: {fact.sourceName}</p>}
                  <a className="mt-2 block break-all text-xs text-cyan-400 underline" href={fact.sourceUrl} target="_blank" rel="noopener noreferrer">{fact.sourceUrl}</a>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-xs text-slate-400">
                      <input type="checkbox" checked={fact.verified} onChange={() => toggleVerified(fact.id)} className="accent-cyan-500" />
                      Fakt zweryfikowany
                    </label>
                    <button className="text-xs text-red-400 underline" onClick={() => removeFact(fact.id)}>Usuń</button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
      {facts.length === 3 && (
        <div className="rounded-xl border border-green-700 bg-green-900/20 p-4">
          <p className="text-sm text-green-200">Masz trzy fakty. Przed napisaniem scenariusza upewnij się, że każdy jest potwierdzony w podanym źródle.</p>
        </div>
      )}
    </div>
  );
}
