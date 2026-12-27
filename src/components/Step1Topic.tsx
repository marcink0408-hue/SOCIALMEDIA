import { useState } from 'react';
import type { AppData, TopicProposal } from '../types';

const INSTITUTIONS = [
  { id: 'polona', name: 'POLONA – Biblioteka Narodowa', url: 'https://polona.pl/', detail: 'Fotografie, pocztówki, mapy, grafiki i dawna prasa.', search: (q: string) => `https://polona.pl/search/?query=${encodeURIComponent(q)}`, icon: '📚' },
  { id: 'archiwa', name: 'Szukaj w Archiwach', url: 'https://www.szukajwarchiwach.gov.pl/', detail: 'Archiwalne fotografie i dokumenty z polskich archiwów.', search: (q: string) => `https://www.szukajwarchiwach.gov.pl/search?q=${encodeURIComponent(q)}`, icon: '🗄️' },
  { id: 'nac', name: 'Narodowe Archiwum Cyfrowe', url: 'https://www.nac.gov.pl/', detail: 'Zbiory NAC przez Szukaj w Archiwach.', search: (q: string) => `https://www.szukajwarchiwach.gov.pl/search?q=${encodeURIComponent(`NAC ${q}`)}`, icon: '🇵🇱' },
  { id: 'fbc', name: 'Federacja Bibliotek Cyfrowych', url: 'https://fbc.pionier.net.pl/', detail: 'Cyfrowe zbiory polskich bibliotek.', search: (q: string) => `https://fbc.pionier.net.pl/search?q=${encodeURIComponent(q)}`, icon: '📖' },
  { id: 'bs', name: 'Biblioteka Śląska', url: 'https://www.bs.katowice.pl/', detail: 'Zbiory dotyczące Górnego Śląska.', search: (q: string) => `https://www.google.com/search?q=${encodeURIComponent(`site:bs.katowice.pl ${q}`)}`, icon: '🏛️' },
  { id: 'sbc', name: 'Śląska Biblioteka Cyfrowa', url: 'https://www.sbc.org.pl/', detail: 'Cyfrowe zbiory z regionu Śląska.', search: (q: string) => `https://www.sbc.org.pl/dlibra/search?q=${encodeURIComponent(q)}`, icon: '🖼️' },
  { id: 'nid', name: 'Narodowy Instytut Dziedzictwa', url: 'https://nid.pl/', detail: 'Ewidencja zabytków i ochrona dziedzictwa.', search: (q: string) => `https://www.google.com/search?q=${encodeURIComponent(`site:nid.pl ${q}`)}`, icon: '🏰' },
  { id: 'muzhp', name: 'Muzeum Historii Polski', url: 'https://muzhp.pl/', detail: 'Wystawy i publikacje o historii Polski.', search: (q: string) => `https://www.google.com/search?q=${encodeURIComponent(`site:muzhp.pl ${q}`)}`, icon: '🏛️' },
  { id: 'europeana', name: 'Europeana', url: 'https://www.europeana.eu/', detail: 'Europejska biblioteka cyfrowa.', search: (q: string) => `https://www.europeana.eu/pl/search?query=${encodeURIComponent(q)}`, icon: '🇪🇺' },
];

const CATEGORIES = [
  'Zapomniane historie miasta',
  'Dawne budynki i architektura',
  'Fabryki, kopalnie i przemysł',
  'Życie codzienne mieszkańców',
  'Wojny i wydarzenia historyczne',
  'Zaginione miejsca',
  'Znane postacie',
  'Dawne fotografie i pocztówki',
  'Tajemnice i lokalne historie',
  'Transport, kolej i komunikacja',
  'Zmiany miasta na przestrzeni lat',
];

const CATEGORY_COLORS: Record<string, string> = {
  'Zapomniane historie miasta': 'text-amber-400',
  'Dawne budynki i architektura': 'text-cyan-400',
  'Fabryki, kopalnie i przemysł': 'text-emerald-400',
  'Życie codzienne mieszkańców': 'text-rose-400',
  'Wojny i wydarzenia historyczne': 'text-red-400',
  'Zaginione miejsca': 'text-violet-400',
  'Znane postacie': 'text-blue-400',
  'Dawne fotografie i pocztówki': 'text-fuchsia-400',
  'Tajemnice i lokalne historie': 'text-orange-400',
  'Transport, kolej i komunikacja': 'text-indigo-400',
  'Zmiany miasta na przestrzeni lat': 'text-emerald-300',
};

export default function Step1Topic({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  const [city, setCity] = useState(data.project.topic?.city || '');
  const [proposals, setProposals] = useState<TopicProposal[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  const generateProposals = (q: string): TopicProposal[] => {
    const proposals: TopicProposal[] = [];
    let id = 0;
    const addProposal = (category: string, title: string, description: string, institution: string, institutionUrl: string, sourceUrl: string, materialType: TopicProposal['materialType'], verificationNeeded: boolean) => {
      proposals.push({ id: `proposal-${++id}`, title, description, city: q, institution, institutionUrl, sourceUrl, materialType, verificationNeeded, category });
    };
    CATEGORIES.forEach(category => {
      const inst = INSTITUTIONS[Math.floor(Math.random() * INSTITUTIONS.length)];
      addProposal(category, `${category} – ${q}`, `Materiały z ${inst.name} dotyczące historii ${q} w kategorii: ${category}. Otwórz link, aby przejść do wyników wyszukiwania w tej instytucji.`, inst.name, inst.url, inst.search(q), 'artykuł', true);
    });
    return proposals;
  };

  const search = () => {
    if (!city.trim()) { setError('Wpisz nazwę miasta, regionu lub własne hasło.'); return; }
    setLoading(true);
    setError(null);
    setSearched(true);
    try {
      const generated = generateProposals(city.trim());
      setProposals(generated);
    } catch { setError('Błąd przygotowania propozycji tematów. Spróbuj ponownie.'); } finally { setLoading(false); }
  };

  const selectProposal = (proposal: TopicProposal) => {
    const next = { ...data };
    next.project.topic = { city, proposals, selectedProposal: proposal, chosenTopic: proposal.title, topicDescription: proposal.description, sourceInstitutions: [proposal.institution], sourceLinks: [proposal.sourceUrl], backupTopics: proposals.filter(p => p.id !== proposal.id).map(p => p.title) };
    next.project.currentStep = 2;
    onUpdate(next);
  };

  return (
    <div className="space-y-6">
      <div className="card">
        <div className="flex items-center gap-3 mb-3">
          <span className="step-badge">1</span>
          <div>
            <h3 className="text-xl font-bold">Research historyczny – wybierz miasto i temat</h3>
            <p className="text-sm text-slate-400">Wpisz nazwę miasta, regionu lub własne hasło. System przygotuje propozycje tematów z polskich archiwów, bibliotek cyfrowych i instytucji kultury.</p>
          </div>
        </div>
        <div className="flex gap-2 mb-4">
          <input className="input flex-1" value={city} onChange={e => setCity(e.target.value)} placeholder="np. Zabrze, Kraków, Górny Śląsk, kopalnia Guido" />
          <button className="btn-primary px-6" onClick={search} disabled={loading}>{loading ? 'Przygotowuję propozycje…' : 'Szukaj tematów historycznych'}</button>
        </div>
        {error && <div className="help-box mb-4">{error}</div>}
        {searched && !loading && proposals.length === 0 && <div className="help-box mb-4">Nie udało się przygotować propozycji. Spróbuj wpisać inne hasło.</div>}
      </div>

      {proposals.length > 0 && (
        <div className="card">
          <h3 className="text-lg font-semibold mb-3">Propozycje tematów historycznych</h3>
          <p className="text-sm text-slate-400 mb-4">Każda propozycja prowadzi do wyników wyszukiwania w wybranej instytucji. Materiały wymagają osobnej weryfikacji przed użyciem w materiale.</p>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {proposals.map(p => {
              const color = CATEGORY_COLORS[p.category] || 'text-slate-400';
              return (
                <article key={p.id} className="rounded-xl border border-slate-700 bg-slate-900 p-4 cursor-pointer hover:border-cyan-500 transition-colors group" onClick={() => selectProposal(p)}>
                  <div className="flex items-start justify-between mb-2">
                    <span className={`text-xs font-semibold uppercase tracking-wider ${color}`}>{p.category}</span>
                    <span className="text-xs text-slate-500">{p.materialType}</span>
                  </div>
                  <h4 className="text-cyan-300 font-semibold mb-1">{p.title}</h4>
                  <p className="text-xs text-slate-400 mb-3 line-clamp-3">{p.description}</p>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                    <span>{p.institution}</span>
                    {p.verificationNeeded && <span className="text-amber-500">▲ wymaga weryfikacji</span>}
                  </div>
                  <div className="flex gap-2">
                    <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className="flex-1 btn-outline text-xs py-1.5">Otwórz w archiwum ↗</a>
                    <a href={p.institutionUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-cyan-400 underline">Portal ↗</a>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {data.project.topic?.selectedProposal && (
        <div className="bg-green-900/20 border border-green-700 rounded-xl p-4">
          <h4 className="text-green-400 font-semibold mb-2">✓ Temat wybrany</h4>
          <p className="text-sm text-green-200">{data.project.topic.selectedProposal.title}</p>
          <p className="text-xs text-slate-400 mt-2">Źródło: {data.project.topic.selectedProposal.institution}</p>
          <p className="text-xs text-slate-400 mt-2">Przejdź do kroku 2, aby zebrać fakty i źródła dla tego tematu.</p>
        </div>
      )}
    </div>
  );
}