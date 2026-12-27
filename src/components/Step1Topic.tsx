import { useState } from 'react';
import type { AppData, WikipediaArticle } from '../types';

export default function Step1Topic({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  const [city, setCity] = useState(data.project.topic?.city || '');
  const [articles, setArticles] = useState<WikipediaArticle[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = async (q: string) => {
    if (!q.trim()) { setArticles([]); return; }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`https://pl.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&format=json&origin=*`);
      const json = await res.json();
      const hits = json.query?.search || [];
      const mapped: WikipediaArticle[] = hits.map((h: any) => ({
        title: h.title,
        extract: h.snippet.replace(/<[^>]*>/g, ''),
        url: `https://pl.wikipedia.org/wiki/${encodeURIComponent(h.title.replace(/ /g, '_'))}`,
        pageid: h.pageid,
      }));
      setArticles(mapped);
    } catch {
      setError('Błąd wyszukiwania. Sprawdź połączenie.');
    } finally {
      setLoading(false);
    }
  };

  const select = (article: WikipediaArticle) => {
    const next = { ...data };
    next.project.topic = { city, articles: [article], selectedArticle: article } as any;
    onUpdate(next);
  };

  return (
    <div className="space-y-6">
      <div className="card">
        <h3 className="text-lg font-semibold mb-3">1. Wybierz miasto i temat</h3>
        <p className="text-sm text-slate-400 mb-4">Wpisz nazwę polskiego miasta. Aplikacja wyszuka artykuły o mieście, zabytkach i legendach w polskiej Wikipedii.</p>
        <div className="flex gap-2 mb-4">
          <input className="input flex-1" value={city} onChange={e => setCity(e.target.value)} placeholder="np. Kraków, Warszawa, Gdańsk" />
          <button className="btn-primary px-6" onClick={() => search(city)} disabled={loading}>{loading ? 'Szukam…' : 'Szukaj w Wikipedii'}</button>
        </div>
        {error && <div className="help-box mb-4">{error}</div>}
      </div>

      {articles.length > 0 && (
        <div className="card">
          <h3 className="text-lg font-semibold mb-3">Wyniki wyszukiwania</h3>
          <p className="text-sm text-slate-400 mb-4">Kliknij artykuł, który Cię interesuje:</p>
          <div className="space-y-3">
            {articles.map(a => (
              <div key={a.pageid} className="bg-slate-900 border border-slate-700 rounded-xl p-4 cursor-pointer hover:border-cyan-500 transition-colors" onClick={() => select(a)}>
                <h4 className="text-cyan-400 font-semibold mb-1">{a.title}</h4>
                <p className="text-sm text-slate-300 mb-2">{a.extract}</p>
                <a href={a.url} target="_blank" rel="noopener noreferrer" className="text-xs text-cyan-400 underline">Otwórz artykuł w Wikipedii</a>
              </div>
            ))}
          </div>
        </div>
      )}

      {data.project.topic?.selectedArticle && (
        <div className="bg-green-900/20 border border-green-700 rounded-xl p-4">
          <h4 className="text-green-400 font-semibold mb-2">✓ Temat wybrany</h4>
          <p className="text-sm text-green-200">{data.project.topic.selectedArticle.title}</p>
          <p className="text-xs text-slate-400 mt-2">Przejdź do kroku 2, aby wybrać fakty z tego artykułu.</p>
        </div>
      )}
    </div>
  );
}