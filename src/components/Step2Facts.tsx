import { useCallback, useEffect, useState } from 'react';
import type { AppData, FactData } from '../types';
import { researchTopic } from '../lib/research';

export default function Step2Facts({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  const topic = data.project.topic?.selectedProposal;
  const city = data.project.topic?.city || '';
  const existingFacts = data.project.facts;
  const apiKey = data.settings.openrouterApiKey;
  const research = data.research;

  const [researchStatus, setResearchStatus] = useState<'idle' | 'searching' | 'results' | 'error'>(research?.status || 'idle');
  const [researchFacts, setResearchFacts] = useState<any[]>(research?.facts || []);
  const [researchError, setResearchError] = useState<string | null>(research?.error || null);
  const [researchSources, setResearchSources] = useState<any[]>(research?.sources || []);

  // Uruchom automatyczny research gdy wybrano temat i nie ma jeszcze wyników
  useEffect(() => {
    if (!topic || !city) return;
    if (existingFacts.length > 0) return;
    if (research?.status === 'results' || research?.status === 'error') return;

    let cancelled = false;
    (async () => {
      setResearchStatus('searching');
      setResearchError(null);
      try {
        const result = await researchTopic(city, topic.title, apiKey || undefined, data.settings.europeanaApiKey || undefined);
        if (!cancelled) {
          setResearchFacts(result.facts);
          setResearchSources(result.sources);
          setResearchError(result.error || null);
          setResearchStatus(result.status);
          const next = { ...data };
          next.research = result;
          onUpdate(next);
        }
      } catch {
        if (!cancelled) {
          setResearchStatus('error');
          setResearchError('Błąd podczas automatycznego researchu. Spróbuj ponownie.');
        }
      }
    })();
    return () => { cancelled = true; };
  }, [topic, city, apiKey, existingFacts.length, research?.status, data, onUpdate]);

  useEffect(() => {
    if (research) {
      setResearchFacts(research.facts);
      setResearchSources(research.sources);
      setResearchError(research.error || null);
      setResearchStatus(research.status);
    }
  }, [research]);

  const toggleFact = useCallback((id: string) => {
    if (!data.research) return;
    const facts = data.research.facts.map(f =>
      f.id === id ? { ...f, selected: !f.selected } : f
    );
    const count = facts.filter(f => f.selected).length;
    onUpdate({ ...data, research: { ...data.research, facts, selectedCount: count } } as any);
  }, [data, onUpdate]);

  const selectAll = useCallback(() => {
    if (!data.research) return;
    const facts = data.research.facts.map(f => ({ ...f, selected: true }));
    onUpdate({ ...data, research: { ...data.research, facts, selectedCount: facts.length } } as any);
  }, [data, onUpdate]);

  const deselectAll = useCallback(() => {
    if (!data.research) return;
    const facts = data.research.facts.map(f => ({ ...f, selected: false }));
    onUpdate({ ...data, research: { ...data.research, facts, selectedCount: 0 } } as any);
  }, [data, onUpdate]);

  const acceptFacts = useCallback(() => {
    if (!data.research) return;
    const selected = data.research.facts.filter(f => f.selected);
    if (selected.length === 0) {
      alert('Zaznacz co najmniej jeden fakt przed przejściem dalej.');
      return;
    }
    const nextFacts: FactData[] = selected.map(f => ({
      id: f.id,
      text: f.text,
      sourceName: f.sourceName,
      sourceUrl: f.sourceUrl,
      verified: f.verifiedBySource,
    }));
    const next = { ...data };
    next.project = { ...next.project, facts: nextFacts, currentStep: 3 };
    next.research = { ...next.research, status: 'results' } as any;
    onUpdate(next);
  }, [data, onUpdate]);

  const rerunResearch = useCallback(() => {
    if (!topic || !city) return;
    setResearchStatus('searching');
    setResearchError(null);
    (async () => {
      try {
        const result = await researchTopic(city, topic.title, apiKey || undefined, data.settings.europeanaApiKey || undefined);
        setResearchFacts(result.facts);
        setResearchSources(result.sources);
        setResearchError(result.error || null);
        setResearchStatus(result.status);
        const next = { ...data };
        next.research = result;
        onUpdate(next);
      } catch {
        setResearchStatus('error');
        setResearchError('Błąd podczas ponownego researchu.');
      }
    })();
  }, [topic, city, apiKey, data, onUpdate]);

  const openSource = useCallback((url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  }, []);

  const selectedFacts = researchFacts.filter((f: any) => f.selected);
  const canProceed = selectedFacts.length > 0 || existingFacts.length > 0;

  const confidenceLabel = (c: string) => {
    switch (c) {
      case 'high': return 'Wysoka';
      case 'medium': return 'Średnia';
      default: return 'Niska';
    }
  };

  const confidenceColor = (c: string) => {
    switch (c) {
      case 'high': return 'text-green-400';
      case 'medium': return 'text-cyan-400';
      default: return 'text-amber-400';
    }
  };

  return (
    <div className="space-y-6">
      <div className="card">
        <div className="flex items-center gap-3 mb-3">
          <span className="step-badge">2</span>
          <div>
            <h3 className="text-xl font-bold">Fakty historyczne – automatyczny research</h3>
            <p className="text-sm text-slate-400">System przeszukał archiwa i przygotował propozycje faktów. Zaznacz najlepsze lub przeprowadź research ponownie.</p>
          </div>
        </div>
        {topic && (
          <div className="rounded-lg bg-slate-900 p-3 mb-4">
            <span className="text-xs text-slate-500 uppercase tracking-wider">TEMAT</span>
            <p className="font-semibold text-cyan-300">{topic.title}</p>
            <p className="text-xs text-slate-400 mt-1">Miasto: {city} · Źródło: {topic.institution}</p>
          </div>
        )}

        {researchStatus === 'searching' && (
          <div className="rounded-xl border border-cyan-700 bg-cyan-900/20 p-4">
            <div className="flex items-center gap-3">
              <span className="animate-spin text-cyan-400">⟳</span>
              <div>
                <p className="text-sm text-cyan-300 font-medium">Trwa automatyczny research…</p>
                <p className="text-xs text-cyan-400">Przeszukiwanie archiwów i źródeł historycznych</p>
              </div>
            </div>
          </div>
        )}

        {researchStatus === 'error' && researchError && (
          <div className="rounded-xl border border-red-700 bg-red-900/20 p-4">
            <p className="text-sm text-red-300">{researchError}</p>
            <button className="btn-secondary mt-3 text-sm" onClick={rerunResearch}>Ponów research</button>
          </div>
        )}

        {researchStatus === 'results' && researchFacts.length > 0 && (
          <>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-300">Propozycje faktów ({researchFacts.length})</h4>
                <p className="text-xs text-slate-500">Zaznaczone: {selectedFacts.length} / minimum 1</p>
              </div>
              <div className="flex gap-2">
                <button className="btn-outline text-xs px-3 py-1.5" onClick={selectAll} disabled={selectedFacts.length === researchFacts.length}>
                  Zaznacz wszystkie
                </button>
                <button className="btn-outline text-xs px-3 py-1.5" onClick={deselectAll} disabled={selectedFacts.length === 0}>
                  Odznacz wszystkie
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {researchFacts.map((fact: any, index: number) => (
                <article
                  key={fact.id}
                  className={`rounded-xl border p-4 ${fact.selected ? 'border-cyan-500 bg-cyan-900/20' : 'border-slate-700 bg-slate-900/70'}`}
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={fact.selected}
                        onChange={() => toggleFact(fact.id)}
                        className={`accent-cyan-500 shrink-0 ${fact.selected ? 'text-cyan-400' : 'text-slate-500'}`}
                      />
                      <span className={`text-xs font-semibold uppercase tracking-wider ${confidenceColor(fact.confidence)}`}>
                        {confidenceLabel(fact.confidence)}
                      </span>
                      {fact.date && <span className="text-xs text-slate-500">{fact.date}</span>}
                    </div>
                    <span className={`text-xs font-semibold ${fact.selected ? 'text-cyan-400' : 'text-slate-400'}`}>
                      Fakt {index + 1}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-200 mb-3">{fact.text}</p>
                  <div className="space-y-1 text-xs text-slate-400">
                    <p className="flex items-center gap-1">
                      <span className="font-medium">Źródło:</span> {fact.sourceName}
                    </p>
                    {fact.description && fact.description !== 'Brak szczegółowego opisu.' && (
                      <p className="flex items-center gap-1 line-clamp-2">
                        <span className="font-medium">Opis:</span> {fact.description}
                      </p>
                    )}
                    <a
                      href={fact.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-cyan-400 underline hover:text-cyan-300"
                    >
                      Otwórz materiał źródłowy ↗
                    </a>
                    {fact.verifiedBySource && (
                      <span className="text-xs text-green-400 flex items-center gap-1">
                        ✓ Potwierdzone treścią źródła
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>

            <div className="bg-green-900/20 border border-green-700 rounded-xl p-4 mt-4">
              <p className="text-sm text-green-200">
                ✓ Gotowe do zaakceptowania. Po kliknięciu „Przejdź do kroku 3” wybrane fakty zostaną zapisane w projekcie i wykorzystane w kolejnych etapach.
              </p>
            </div>

            <div className="flex gap-2 mt-4">
              <button className="btn-primary flex-1" onClick={acceptFacts} disabled={!canProceed}>
                Przejdź do kroku 3 z wybranymi faktami
              </button>
              <button className="btn-secondary flex-1" onClick={rerunResearch}>
                Ponów research
              </button>
            </div>
          </>
        )}

      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-bold">Zebrane fakty</h3>
          <span className="text-sm text-slate-400">{existingFacts.length}/3</span>
        </div>
        {existingFacts.length === 0 && researchStatus !== 'results' && (
          <p className="text-sm text-slate-500">Nie dodano jeszcze faktów. Uruchom research lub dodaj własne informacje.</p>
        )}
        <div className="space-y-3">
          {existingFacts.map((fact, index) => (
            <article key={fact.id} className="rounded-xl border border-slate-700 bg-slate-900/70 p-4">
              <div className="flex items-start gap-3">
                <span className="step-badge shrink-0">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-relaxed text-slate-200">{fact.text}</p>
                  {fact.sourceName && <p className="mt-2 text-xs text-slate-400">Źródło: {fact.sourceName}</p>}
                  <a className="mt-2 block break-all text-xs text-cyan-400 underline" href={fact.sourceUrl} target="_blank" rel="noopener noreferrer">{fact.sourceUrl}</a>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
      {existingFacts.length === 3 && (
        <div className="rounded-xl border border-green-700 bg-green-900/20 p-4">
          <p className="text-sm text-green-200">Masz trzy fakty. Przed napisaniem scenariusza upewnij się, że każdy jest potwierdzony w podanym źródle.</p>
        </div>
      )}
      </div>

      {researchStatus === 'idle' && !topic && (
        <div className="help-box mb-4">
          Najpierw wybierz temat w kroku 1, aby system mógł rozpocząć automatyczny research faktów.
        </div>
      )}

    <div className="card">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-lg font-bold">Dodaj własny fakt (opcjonalnie)</h3>
        <span className="text-xs text-slate-500">{existingFacts.length} zapisanych</span>
      </div>
      <p className="text-xs text-slate-500 mb-3">Jeśli automatyczny research nie znalazł wystarczających faktów, możesz dodać własne informacje z wiarygodnymi źródłami.</p>
      <div className="grid gap-4 md:grid-cols-4">
        <div className="flex flex-col gap-1">
          <label className="label text-xs">Treść faktu</label>
          <input className="input text-sm" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="label text-xs">Źródło / instytucja</label>
          <input className="input text-sm" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="label text-xs">Data / okres</label>
          <input className="input text-sm" placeholder="np. 1934" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="label text-xs">Link do źródła</label>
          <input className="input text-sm" type="url" placeholder="https://..." />
        </div>
      </div>
      <button className="btn-secondary text-sm mt-3" disabled={true}>
        Dodaj fakt (wymagane uzupełnienie pól powyżej)
      </button>
    </div>

    {researchSources.length > 0 && (
      <div className="card">
        <h3 className="text-lg font-bold mb-3">Źródła pesquisa</h3>
        <p className="text-xs text-slate-500 mb-3">Każde źródło otwiera się w nowej karcie – możesz przejrzeć materiały i zweryfikować fakty.</p>
        <div className="grid gap-3 md:grid-cols-4">
          {researchSources.map((source: any, i: number) => {
            const isSkipped = source.status === 'skipped';
            const isError = source.status === 'error';
            const hasItems = source.items && source.items.length > 0;
            let statusText: string;
            let statusColor: string;
            if (hasItems) {
              statusText = `${source.items.length} materiałów znalezionych`;
              statusColor = 'text-green-400';
            } else if (isSkipped) {
              statusText = 'Pominięto – brak konfiguracji';
              statusColor = 'text-amber-400';
            } else if (isError) {
              statusText = 'Niedostępne – błąd';
              statusColor = 'text-red-400';
            } else {
              statusText = 'Przeszukano – brak wyników';
              statusColor = 'text-slate-400';
            }
            return (
              <article key={i} className="rounded-xl border border-slate-700 bg-slate-900/70 p-3">
                <h4 className="text-sm font-semibold text-cyan-300 mb-1">{source.sourceName}</h4>
                <p className={`text-xs mb-2 ${statusColor}`}>{statusText}</p>
                {source.error && (
                  <p className={`text-xs text-red-400 mb-2 line-clamp-2`}>{source.error}</p>
                )}
                <button
                  className="btn-outline w-full text-xs py-1.5"
                  onClick={() => openSource(source.url)}
                >
                  Otwórz źródło ↗
                </button>
              </article>
            );
          })}
        </div>
      </div>
    )}
  </div>
  );
}
