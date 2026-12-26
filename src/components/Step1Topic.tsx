import { useState } from 'react';
import type { AppData, WikipediaArticle } from '../types';

const researchSources = [
  {
    name: 'POLONA – Biblioteka Narodowa',
    url: 'https://polona.pl/',
    detail: 'Fotografie, pocztówki, mapy, prasa, książki i dawne druki. Sprawdź pole „Prawa” przy każdym obiekcie.',
    search: (q: string) => `https://polona.pl/search/?query=${encodeURIComponent(q)}`,
  },
  {
    name: 'Szukaj w Archiwach',
    url: 'https://www.szukajwarchiwach.gov.pl/',
    detail: 'Skanowane materiały archiwalne, fotografie i dokumenty z archiwów państwowych.',
    search: (q: string) => `https://www.google.com/search?q=${encodeURIComponent(`site:szukajwarchiwach.gov.pl ${q}`)}`,
  },
  {
    name: 'Narodowe Archiwum Cyfrowe (NAC)',
    url: 'https://www.nac.gov.pl/',
    detail: 'Zbiory fotografii, nagrań i filmów NAC są udostępniane m.in. przez Szukaj w Archiwach. Dawny serwis audiovis.nac.gov.pl został zamknięty.',
    search: (q: string) => `https://www.google.com/search?q=${encodeURIComponent(`site:szukajwarchiwach.gov.pl/web/narodowe-archiwum-cyfrowe ${q}`)}`,
  },
];

export default function Step1Topic({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  const [city, setCity] = useState(data.project.topic?.city || '');
  const [title, setTitle] = useState(data.project.topic?.selectedArticle?.title || '');
  const [sourceUrl, setSourceUrl] = useState(data.project.topic?.selectedArticle?.url || '');
  const [context, setContext] = useState(data.project.topic?.selectedArticle?.extract || '');

  const saveTopic = () => {
    if (!city.trim() || !title.trim()) return;
    const item: WikipediaArticle = {
      title: title.trim(),
      extract: context.trim(),
      url: sourceUrl.trim(),
      pageid: Date.now(),
    };
    const next = { ...data };
    next.project.topic = { city: city.trim(), articles: [item], selectedArticle: item };
    next.project.facts = [];
    next.project.scenario = null;
    onUpdate(next);
  };

  const searchTerm = [city, title].filter(Boolean).join(' ');

  return (
    <div className="space-y-6">
      <div className="card">
        <div className="flex items-center gap-3 mb-3">
          <span className="step-badge">1</span>
          <div>
            <h3 className="text-xl font-bold">Temat i research historyczny</h3>
            <p className="text-sm text-slate-400">Zacznij od miasta, miejsca, osoby lub wydarzenia. Wikipedia nie jest źródłem w tym studio.</p>
          </div>
        </div>
        <label className="label">Miasto / region</label>
        <input className="input mb-4" value={city} onChange={e => setCity(e.target.value)} placeholder="np. Zabrze, Górny Śląsk, Kraków" />
        <label className="label">Temat odcinka</label>
        <input className="input mb-4" value={title} onChange={e => setTitle(e.target.value)} placeholder="np. Dawna kopalnia, zaginiona ulica, historia dworca" />
        <label className="label">Link do głównego źródła (opcjonalnie na tym etapie)</label>
        <input className="input mb-4" value={sourceUrl} onChange={e => setSourceUrl(e.target.value)} placeholder="Wklej adres konkretnego skanu, dokumentu lub opracowania" />
        <label className="label">Notatka badawcza / kontekst</label>
        <textarea className="input min-h-28" value={context} onChange={e => setContext(e.target.value)} placeholder="Zapisz, co już wiadomo o miejscu, osobie lub wydarzeniu. Oddziel potwierdzone fakty od hipotez." />
        <button className="btn-primary w-full mt-4" onClick={saveTopic} disabled={!city.trim() || !title.trim()}>Zapisz temat i przejdź do faktów</button>
      </div>

      <div className="card">
        <h3 className="text-lg font-bold mb-2">Warsztat researchu – polskie źródła</h3>
        <p className="text-sm text-slate-400 mb-4">Otwórz wyszukiwanie dla wybranego miasta lub tematu. Zapisuj link do konkretnego obiektu, nie tylko do strony głównej.</p>
        <div className="grid gap-3 md:grid-cols-3">
          {researchSources.map(source => (
            <article key={source.name} className="rounded-xl border border-slate-700 bg-slate-900/70 p-4">
              <h4 className="font-semibold text-cyan-300 mb-2">{source.name}</h4>
              <p className="text-xs leading-relaxed text-slate-400 mb-3">{source.detail}</p>
              <div className="flex flex-col gap-2">
                <a className="open-tab-btn justify-center text-sm" href={source.search(searchTerm || 'historia miasta fotografia')} target="_blank" rel="noopener noreferrer">Szukaj tematu ↗</a>
                <a className="text-xs text-cyan-400 underline" href={source.url} target="_blank" rel="noopener noreferrer">Otwórz portal źródłowy</a>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="help-box">
        <strong>Zasada dokumentacji:</strong> zapisuj tytuł materiału, autora lub instytucję, sygnaturę (jeśli występuje), bezpośredni link do obiektu, oznaczenie praw i datę dostępu. Nie zakładaj, że wszystkie materiały z jednego portalu mają tę samą licencję.
      </div>

      {data.project.topic?.selectedArticle && (
        <div className="rounded-xl border border-green-700 bg-green-900/20 p-4">
          <h4 className="font-semibold text-green-300 mb-1">Temat zapisany</h4>
          <p className="text-sm text-green-100">{data.project.topic.selectedArticle.title}</p>
          <p className="text-xs text-slate-400 mt-2">Przejdź do kroku 2 i zapisz trzy fakty wraz z osobnymi źródłami.</p>
        </div>
      )}
    </div>
  );
}
