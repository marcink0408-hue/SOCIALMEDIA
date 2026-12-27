import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AppData, AssetStatus, AssetType, ImageData, RelevanceTier, SearchQuery } from '../types';
import { saveFile } from '../storage';

const archiveSources = [
  { name: 'POLONA – Biblioteka Narodowa', url: 'https://polona.pl/', detail: 'Fotografie, pocztówki, mapy, grafiki i dawna prasa. W polu „Prawa” sprawdź status konkretnego obiektu.', search: (q: string) => `https://polona.pl/search/?query=${encodeURIComponent(q)}` },
  { name: 'Szukaj w Archiwach', url: 'https://www.szukajwarchiwach.gov.pl/', detail: 'Archiwalne fotografie i dokumenty. Sprawdź oznaczenie praw przy konkretnej jednostce.', search: (q: string) => `https://www.google.com/search?q=${encodeURIComponent(`site:szukajwarchiwach.gov.pl ${q}`)}` },
  { name: 'Narodowe Archiwum Cyfrowe', url: 'https://www.nac.gov.pl/', detail: 'Zbiory NAC są udostępniane m.in. przez Szukaj w Archiwach. Dawny serwis audiovis.nac.gov.pl został zamknięty w 2026 r.', search: (q: string) => `https://www.google.com/search?q=${encodeURIComponent(`site:szukajwarchiwach.gov.pl/web/narodowe-archiwum-cyfrowe ${q}`)}` },
  { name: 'Federacja Bibliotek Cyfrowych', url: 'https://fbc.pionier.net.pl/', detail: 'Cyfrowe zbiory polskich bibliotek – zdjęcia, mapy, pocztówki, dokumenty.', search: (q: string) => `https://fbc.pionier.net.pl/search?query=${encodeURIComponent(q)}` },
  { name: 'Śląska Biblioteka Cyfrowa', url: 'https://sbc.org.pl/', detail: 'Zbiory kultury i dziedzictwa Śląska – fotografie, pocztówki, gazety.', search: (q: string) => `https://sbc.org.pl/dlibra/search?p=0&q=${encodeURIComponent(q)}` },
  { name: 'Europeana', url: 'https://www.europeana.eu/', detail: 'Miliony obiektów dziedzictwa kulturowego z całej Europy.', search: (q: string) => `https://www.europeana.eu/pl/search?query=${encodeURIComponent(q)}` },
];


function buildFotopolskaQuery(city: string | null | undefined, topic: string | null | undefined): string {
  const parts: string[] = [];
  if (topic) parts.push(topic);
  if (city) parts.push(city);
  parts.push('historia archiwalne zdjęcie');
  return parts.join(' ');
}

function topicTerms(topic: string | null, description: string | null): string[] {
  const text = `${topic || ''} ${description || ''}`.toLowerCase();
  const terms = new Set<string>();
  const keywords = ['kopalnia', 'kopalń', 'górnik', 'hutę', 'stal', 'cegielnia', 'młyn', 'fabryka', 'zakład', 'rynek', 'katedra', 'kościół', 'zamek', 'pałac', 'dworzec', 'most', 'ulica', 'plac', 'osiedle', 'dzielnica', 'szpital', 'szkoła', 'teatr', 'kino'];
  for (const kw of keywords) {
    if (text.includes(kw)) terms.add(kw);
  }
  return Array.from(terms);
}

function buildSearchQueries(data: AppData): SearchQuery[] {
  const topic = data.project.topic;
  const city = topic?.city || '';
  const name = topic?.chosenTopic || '';
  const description = topic?.topicDescription || '';
    const facts = data.project.facts || [];
  const scenario = data.project.scenario;
  
  const textPool: string[] = [];
  if (city) textPool.push(city);
  if (name) textPool.push(name);
  if (description) textPool.push(description);
    facts.forEach(f => { if (f.text) textPool.push(f.text); if (f.sourceName) textPool.push(f.sourceName); });
  if (scenario?.title) textPool.push(scenario.title);
  if (scenario?.description) textPool.push(scenario.description);
  
  const ownTerms = topicTerms(name, description);

  const queries: SearchQuery[] = [];
  const add = (label: string, q: string, external = false) => {
    if (!q.trim()) return;
    if (queries.some(x => x.query.toLowerCase() === q.toLowerCase())) return;
    queries.push({ label, query: q, source: external ? 'external' : 'wikimedia' });
  };

  add('Temat historyczny w mieście', `${name} ${city} historia`.trim());
  ownTerms.forEach(t => add(`„${t}” w ${city}`, `${t} ${city} archiwalne zdjęcie`));
  if (ownTerms.some(t => /kopaln|hut|fabryka|zakład|cegielnia|młyn/.test(t))) {
    add('Zakład przemysłowy – archiwum', `${name} ${city} przedwojenne archiwalne zdjęcie`);
  }
  if (ownTerms.some(t => /górnik|pracownik|ludzie|rodzina/.test(t))) {
    add('Pracownicy zakładu', `${name} ${city} górnicy pracownicy historia`);
  }
  if (ownTerms.some(t => /szyb|zabudow|budowl|obiekt/.test(t))) {
    add('Zabudowania przemysłowe', `${name} ${city} szyb zabudowania przemysłowe`);
  }
  add('Dawne mapy i pocztówki', `${city} stare mapy pocztówki historia`);
  if (city) add(`Historia ${city}`, `${city} historia archiwalne fotografie`);

  const fpQuery = buildFotopolskaQuery(city, name);
  if (fpQuery.trim()) {
    add('Fotopolska – archiwalne zdjęcia', fpQuery, true);
  }

  return queries;
}

function scoreImage(image: ImageData, data: AppData): { tier: RelevanceTier; score: number; reasons: string[]; period: 'archival' | 'modern' | 'unknown' } {
  const topic = data.project.topic;
  const city = (topic?.city || '').toLowerCase();
  const name = (topic?.chosenTopic || '').toLowerCase();
  const description = (topic?.topicDescription || '').toLowerCase();
  const factsText = (data.project.facts || []).map(f => `${f.text} ${f.sourceName || ''}`).join(' ').toLowerCase();
  const scenarioText = `${data.project.scenario?.title || ''} ${data.project.scenario?.description || ''}`.toLowerCase();
  const allTerms = new Set<string>();
  [name, description, factsText, scenarioText].forEach(t => {
    t.split(/[\s,;.()«»–—-]+/).forEach((w: string) => { if (w.length > 3) allTerms.add(w); });
  });

  const title = (image.title || '').toLowerCase();
  const desc = (image.description || '').toLowerCase();
  const combined = `${title} ${desc}`;

  let score = 0;
  const reasons: string[] = [];

  let titleMatches = 0;
  allTerms.forEach(t => { if (title.includes(t)) { titleMatches++; score += 3; reasons.push(`tytuł zawiera „${t}"`); } });
  if (titleMatches > 0) reasons.push(`tytuł trafny (${titleMatches} trafienia)`);

  let descMatches = 0;
  allTerms.forEach(t => { if (desc.includes(t)) { descMatches++; score += 2; reasons.push(`opis zawiera „${t}"`); } });
  if (descMatches > 0) reasons.push(`opis powiązany (${descMatches} trafienia)`);

  if (city && (title.includes(city) || desc.includes(city))) { score += 2; reasons.push(`lokalizacja: ${topic?.city}`); }

  let detectedPeriod: 'archival' | 'modern' | 'unknown' = 'unknown';
  const yearMatch = combined.match(/(18|19|20)\d{2}/);
  if (yearMatch) {
    const year = parseInt(yearMatch[0], 10);
    if (year <= 1989) { detectedPeriod = 'archival'; score += 2; reasons.push(`data historyczna: ${year}`); }
    else { detectedPeriod = 'modern'; score -= 1; reasons.push(`współczesna data: ${year}`); }
  }
  const archivalWords = ['archiwalne', 'dawne', 'historyczne', 'przedwojenne', 'stare', 'pocztówka', 'mapa'];
  if (archivalWords.some(w => combined.includes(w))) { detectedPeriod = 'archival'; score += 2; reasons.push('oznaczone jako materiał archiwalny'); }
  if (/współczesne|współcześnie|dzisiaj|obecnie|nowoczesne/.test(combined)) { detectedPeriod = 'modern'; score -= 2; reasons.push('oznaczone jako materiał współczesny'); }

  let ownMatches = 0;
  allTerms.forEach(t => { if (combined.includes(t)) { ownMatches++; score += 4; reasons.push(`nazwa własna: „${t}"`); } });
  if (ownMatches > 0) reasons.push(`nazwy własne z tematu/faktów (${ownMatches})`);

  if (/mapa|pocztówka|ryciny|grawura|ilustracja/.test(combined)) { score += 1; reasons.push('materiały graficzne / mapy'); }

  let tier: RelevanceTier = 'supplementary';
  if (score >= 10) tier = 'very';
  else if (score >= 4) tier = 'related';

  return { tier, score, reasons, period: detectedPeriod };
}

export default function Step4Images({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  const [images, setImages] = useState<ImageData[]>(data.project.images);
  const [query, setQuery] = useState(data.project.topic?.city || '');
  const [loading, setLoading] = useState(false);
  const [searchQueries, setSearchQueries] = useState<SearchQuery[]>([]);
  const [scored, setScored] = useState<{ image: ImageData; tier: RelevanceTier; score: number; reasons: string[] }[]>([]);
  const [sortByRelevance, setSortByRelevance] = useState(true);
  const [showSupplementary, setShowSupplementary] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setImages(data.project.images);
  }, [data.project.images]);

  useEffect(() => {
    const qs = buildSearchQueries(data);
    setSearchQueries(qs);
  }, [data]);

  const runWikimedia = useCallback(async (q: string) => {
    setLoading(true);
    setError(null);
    try {
      const { searchWikimediaImagesAdvanced } = await import("../lib/api");
      const found = await searchWikimediaImagesAdvanced({ query: q, limit: 12 });
      const next: ImageData[] = found.map(wm => ({
        id: wm.id,
        url: wm.url,
        thumbUrl: wm.thumbUrl,
        title: wm.title,
        description: wm.description,
        author: wm.author,
        date: wm.date,
        license: wm.license,
        licenseUrl: wm.licenseUrl,
        sourceUrl: wm.sourceUrl,
        source: "wikimedia",
        downloaded: false,
        fileId: undefined,
        period: "unknown",
        relevance: "supplementary",
        relevanceScore: 0,
        relevanceReasons: [],
        assetType: "external" as AssetType,
        status: "available" as AssetStatus,
        originalUrl: wm.url,
      }));
      const scored = next.map(img => {
        const r = scoreImage(img, data);
        return { image: { ...img, period: r.period, relevance: r.tier, relevanceScore: r.score, relevanceReasons: r.reasons }, tier: r.tier, score: r.score, reasons: r.reasons };
      });
      setScored(scored);
      setImages(next);
      const nextData = { ...data };
      nextData.project.images = next;
      onUpdate(nextData);
    } catch {
      setError("Błąd wyszukiwania w Wikimedia Commons. Otwórz archiwum w osobnej karcie.");
    } finally {
      setLoading(false);
    }
  }, [data, onUpdate]);

  const handleSearch = useCallback((q: string) => {
    setQuery(q);
    runWikimedia(q);
  }, [runWikimedia]);
  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const added: ImageData[] = [];
    for (const file of files) {
      const objectUrl = URL.createObjectURL(file);
      let fileId: string | undefined;
      try {
        const id = `upload-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        await saveFile(id, file, { name: file.name, type: file.type, kind: 'image', size: file.size });
        fileId = id;
      } catch {
        // IndexedDB niedostępne – quedan przy czystym adresze obiektowym sesji.
      }
      added.push({
        id: `${Date.now()}-${file.name}`,
        url: objectUrl,
        thumbUrl: objectUrl,
        title: file.name,
        description: "",
        author: "Użytkownik – uzupełnij autora",
        date: "",
        license: "Własne – potwierdź prawa do publikacji",
        licenseUrl: "",
        sourceUrl: "",
        source: "upload",
        downloaded: true,
        fileId,
        period: "unknown",
        relevance: "supplementary",
        relevanceScore: 0,
        relevanceReasons: ["Dodane ręcznie przez użytkownika"],
        assetType: fileId ? "local" : "external" as AssetType,
        status: fileId ? "available" : "pending" as AssetStatus,
      });
    }
    const next = [...images, ...added];
    setImages(next);
    const nextData = { ...data };
    nextData.project.images = next;
    onUpdate(nextData);
    e.target.value = "";
  };

  const updateImage = (id: string, field: keyof ImageData, value: string) => {
    const nextImages = images.map(image => image.id === id ? { ...image, [field]: value } : image);
    setImages(nextImages);
    const nextData = { ...data };
    nextData.project.images = nextImages;
    onUpdate(nextData);
  };

  const removeImage = (id: string) => {
    const nextImages = images.filter(image => image.id !== id);
    setImages(nextImages);
    const nextData = { ...data };
    nextData.project.images = nextImages;
    onUpdate(nextData);
  };

  const addImageToProject = (image: ImageData) => {
    if (images.some(i => i.id === image.id && i.source === image.source)) return;
    const next = [...images, image];
    setImages(next);
    const nextData = { ...data };
    nextData.project.images = next;
    onUpdate(nextData);
  };

  const displayable = useMemo(() => {
    let list = [...scored];
    if (!showSupplementary) list = list.filter(s => s.tier !== "supplementary");
    if (sortByRelevance) list.sort((a, b) => b.score - a.score || b.score - a.score);
    return list;
  }, [scored, sortByRelevance, showSupplementary]);

  const tierLabel = (tier: RelevanceTier) => {
    switch (tier) {
      case "very": return "Bardzo trafne";
      case "related": return "Powiązane";
      default: return "Uzupełniające";
    }
  };

  const tierColor = (tier: RelevanceTier) => {
    switch (tier) {
      case "very": return "text-green-400";
      case "related": return "text-cyan-400";
      default: return "text-slate-400";
    }
  };

  return (
    <div className="space-y-6">
    <div className="card">
      <div className="flex items-center gap-3 mb-3">
        <span className="step-badge">4</span>
        <div>
          <h3 className="text-xl font-bold">Archiwum zdjęć i dokumentów</h3>
          <p className="text-sm text-slate-400">Wyszukiwanie kontekstowe powiązane z tematem rolki. Materiały dodajesz do biblioteki przyciskiem „Dodaj do projektu”.</p>
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-3 mb-4">
        {archiveSources.map(source => (
          <article key={source.name} className="rounded-xl border border-slate-700 bg-slate-900/70 p-4">
            <h4 className="font-semibold text-cyan-300 mb-2">{source.name}</h4>
            <p className="text-xs leading-relaxed text-slate-400 mb-3">{source.detail}</p>
            <div className="flex flex-col gap-2">
              <a className="open-tab-btn justify-center text-sm" href={source.search(query || 'historia fotografia')} target="_blank" rel="noopener noreferrer">Szukaj w archiwum ↗</a>
              <a className="text-xs text-cyan-400 underline" href={source.url} target="_blank" rel="noopener noreferrer">Otwórz portal</a>
            </div>
          </article>
        ))}
        <article className="rounded-xl border border-slate-700 bg-slate-900/70 p-4">
          <h4 className="font-semibold text-cyan-300 mb-2">Fotopolska – archiwalne fotografie i historia miejsc</h4>
          <p className="text-xs leading-relaxed text-slate-400 mb-3">Serwis: fotopolska.eu. Brak publicznego API – otwierasz przygotowane wyszukiwanie w nowej karcie i kopiujesz hasło. Nie pobieramy ani nie kopiujemy zdjęć z naruszeniem warunków serwisu.</p>
          <div className="flex flex-col gap-2">
            <button className="open-tab-btn justify-center text-sm" onClick={() => {
              const fp = buildFotopolskaQuery(data.project.topic?.city, data.project.topic?.chosenTopic || '');
              window.open(`https://fotopolska.eu/szukaj?q=${encodeURIComponent(fp)}`, "_blank");
            }}>Otwórz wyszukiwanie Fotopolska ↗</button>
            <button className="text-xs text-cyan-400 underline" onClick={() => {
              const fp = buildFotopolskaQuery(data.project.topic?.city, data.project.topic?.chosenTopic || '');
              navigator.clipboard.writeText(fp);
            }}>Kopiuj hasło do schowka</button>
          </div>
        </article>
      </div>

      <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-4">
        <h4 className="font-semibold text-cyan-300 mb-2">Zapytania przygotowane z tematu rolki</h4>
        <p className="text-xs text-slate-400 mb-3">Kliknij zapytanie, aby wyszukać w Wikimedia Commons. Źródła zewnętrzne otwierają odnośnik w nowej karcie.</p>
        <div className="flex flex-wrap gap-2">
          {searchQueries.map((sq, i) => (
            <button key={i} className="btn-secondary text-xs" onClick={() => {
              setQuery(sq.query);
              if (sq.source === 'external') {
                const url = sq.label.includes('Fotopolska') ? `https://fotopolska.eu/szukaj?q=${encodeURIComponent(sq.query)}` : (sq.url || `https://www.google.com/search?q=${encodeURIComponent(sq.query)}`);
                window.open(url, "_blank");
              } else {
                runWikimedia(sq.query);
              }
            }}>{sq.label}</button>
          ))}
        </div>
        {error && <p className="text-xs text-red-400 mt-2">{error}</p>}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row mb-4">
        <input className="input flex-1" value={query} onChange={e => setQuery(e.target.value)} placeholder="np. Zabrze kopalnia Guido 1930" />
        <button className="btn-secondary" onClick={() => handleSearch(query)} disabled={loading}>{loading ? 'Wyszukiwanie…' : 'Szukaj w Commons'}</button>
      </div>
    </div>
    {scored.length > 0 && (
      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-lg font-bold">Wyniki wyszukiwania (Wikimedia Commons)</h3>
            <p className="text-sm text-slate-400">{scored.length} materiałów • ocena związku z tematem</p>
          </div>
          <div className="flex items-center gap-2">
            <label className="label text-xs">Sortuj:</label>
            <button className={`btn-secondary text-xs ${sortByRelevance ? 'bg-cyan-900/30' : ''}`} onClick={() => setSortByRelevance(true)}>Trafność</button>
            <button className="btn-secondary text-xs" onClick={() => setSortByRelevance(false)}>Kolejność</button>
            <button className="btn-secondary text-xs" onClick={() => setShowSupplementary(!showSupplementary)}>
              {showSupplementary ? 'Ukryj uzupełniające' : 'Pokaż uzupełniające'}
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayable.map(({ image, tier, reasons }) => {
            const archival = image.period === 'archival';
            return (
              <article key={image.id} className="rounded-xl border border-slate-700 bg-slate-900 p-3">
                <div className="flex justify-between items-start mb-2">
                  <span className={`text-xs font-semibold ${tierColor(tier)}`}>{tierLabel(tier)}</span>
                  {archival && <span className="text-xs text-green-400">Archiwalne</span>}
                </div>
                <img src={image.thumbUrl} alt={image.title} className="w-full h-40 object-cover rounded-lg mb-3" />
                <h4 className="text-sm font-semibold break-words mb-1">{image.title}</h4>
                <p className="text-xs text-slate-400 mb-2">{image.description || image.author}</p>
                {image.date && <p className="text-xs text-slate-500 mb-2">Data: {image.date}</p>}
                <div className="text-xs text-slate-400 mb-3 space-y-1">
                  {reasons.slice(0, 4).map((r, ri) => <span key={ri} className="block">{r}</span>)}
                </div>
                <button className="btn-secondary w-full text-xs mb-1" onClick={() => addImageToProject(image)}>Dodaj do projektu</button>
                <a className="text-xs text-cyan-400 underline block" href={image.sourceUrl} target="_blank" rel="noopener noreferrer">Otwórz obiekt ↗</a>
              </article>
            );
          })}
        </div>
      </div>
    )}

    <div className="card">
      <h3 className="text-lg font-bold mb-2">Dodaj własne materiały</h3>
      <p className="text-sm text-slate-400 mb-3">Dodawaj wyłącznie pliki, do których masz prawa lub których licencja pozwala na planowany sposób wykorzystania.</p>
      <input type="file" accept="image/*" multiple onChange={handleFiles} className="input" />
    </div>
    <div className="card">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-lg font-bold">Biblioteka materiałów</h3>
        <span className="text-sm text-slate-400">{images.length} plików</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {images.map(img => (
          <article key={img.id} className="rounded-xl border border-slate-700 bg-slate-900 p-3">
            <img src={img.thumbUrl} alt={img.title} className="w-full h-40 object-cover rounded-lg mb-3" />
            <h4 className="text-sm font-semibold break-words mb-2">{img.title}</h4>
            <label className="label">Autor / instytucja</label>
            <input className="input mb-2 text-sm" value={img.author} onChange={e => updateImage(img.id, 'author', e.target.value)} />
            <label className="label">Licencja / oznaczenie praw</label>
            <input className="input mb-2 text-sm" value={img.license} onChange={e => updateImage(img.id, 'license', e.target.value)} />
            <label className="label">Bezpośredni link do obiektu</label>
            <input className="input mb-2 text-sm" value={img.sourceUrl || ''} onChange={e => updateImage(img.id, 'sourceUrl', e.target.value)} placeholder="Link do skanu / karty archiwalnej" />
            <label className="label">Link do licencji</label>
            <input className="input mb-3 text-sm" value={img.licenseUrl} onChange={e => updateImage(img.id, 'licenseUrl', e.target.value)} placeholder="https://..." />
            <button className="text-xs text-red-400 underline" onClick={() => removeImage(img.id)}>Usuń z projektu</button>
          </article>
        ))}
        {images.length === 0 && <p className="text-sm text-slate-500">Biblioteka jest pusta. Otwórz jedno z archiwów i dodaj pobrane materiały.</p>}
      </div>
    </div>
    <div className="help-box">
      <strong>Ważne przy monetyzacji:</strong> samo pobranie zdjęcia nie oznacza prawa do publikacji. Sprawdź status konkretnego obiektu. Odrzucaj oznaczenia NC (zakaz użytku komercyjnego) i materiały bez jasnego prawa do publikacji. Przy licencji BY podaj autora i źródło; przy BY-SA uwzględnij dodatkowe warunki tej licencji. Wiek materiału musi wynikać z metadanych lub opisu – nie z nazwy pliku.
    </div>
  </div>
  );
}