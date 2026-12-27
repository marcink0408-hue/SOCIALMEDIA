import type { FactProposal, ResearchItem, ResearchSourceResult, ResearchState } from '../types';

// ---------- Źródła researchu historycznego ----------

const RESEARCH_SOURCES = [
  { id: 'wikimedia', name: 'Wikimedia Commons', url: 'https://commons.wikimedia.org/', detail: 'Miliony wolnych plików multimedialnych z opisami i licencjami.' },
  { id: 'europeana', name: 'Europeana', url: 'https://www.europeana.eu/', detail: 'Europejska biblioteka cyfrowa – miliony obiektów dziedzictwa kulturowego.' },
  { id: 'polona', name: 'POLONA – Biblioteka Narodowa', url: 'https://polona.pl/', detail: 'Fotografie, pocztówki, mapy, grafiki i dawna prasa polska.' },
  { id: 'archiwa', name: 'Szukaj w Archiwach', url: 'https://www.szukajwarchiwach.gov.pl/', detail: 'Archiwalne fotografie i dokumenty z polskich archiwów państwowych.' },
  { id: 'nac', name: 'Narodowe Archiwum Cyfrowe', url: 'https://www.nac.gov.pl/', detail: 'Zbiory Narodowego Archiwum Cyfrowego.' },
  { id: 'fbc', name: 'Federacja Bibliotek Cyfrowych', url: 'https://fbc.pionier.net.pl/', detail: 'Cyfrowe zbiory polskich bibliotek – zdjęcia, mapy, pocztówki, dokumenty.' },
  { id: 'sbc', name: 'Śląska Biblioteka Cyfrowa', url: 'https://www.sbc.org.pl/', detail: 'Cyfrowe zbiory z regionu Śląska – fotografie, pocztówki, gazety.' },
  { id: 'bs', name: 'Biblioteka Śląska', url: 'https://www.bs.katowice.pl/', detail: 'Zbiory dotyczące Górnego Śląska i regionu.' },
];

// ---------- Cache wyników researchu (unika powtórnych zapytań przy re-renderach) ----------

const researchCache = new Map<string, ResearchState>();

function cacheKey(city: string, topic: string): string {
  return `${city.trim().toLowerCase()}|${topic.trim().toLowerCase()}`;
}

function getCachedResearch(city: string, topic: string): ResearchState | null {
  return researchCache.get(cacheKey(city, topic)) || null;
}

function setCachedResearch(city: string, topic: string, state: ResearchState): void {
  researchCache.set(cacheKey(city, topic), state);
}

// ---------- Pobieranie danych z dostępnych API ----------

async function fetchWithTimeout(url: string, ms: number = 15000): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, { signal: controller.signal });
    return res;
  } finally {
    clearTimeout(timeout);
  }
}

function extractYear(text: string): string | undefined {
  const match = text.match(/\b(1[0-9]{3}|20[0-2][0-9])\b/);
  return match ? match[0] : undefined;
}

function cleanText(text: string): string {
  return text.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

// Określa czy błąd HTTP to autoryzacja (401/403) – nie ponawiać takich zapytań.
function isAuthError(status: number): boolean {
  return status === 401 || status === 403;
}

// Pobiera materiały z Wikimedia Commons API (obsługuje CORS).
async function fetchWikimedia(query: string): Promise<ResearchSourceResult> {
  const items: ResearchItem[] = [];
  try {
    const { searchWikimediaImagesAdvanced } = await import('./api');
    const found = await searchWikimediaImagesAdvanced({ query, limit: 12 });
    for (const wm of found) {
      items.push({
        title: wm.title || 'Materiał z Wikimedia Commons',
        description: cleanText(wm.description) || 'Brak opisu.',
        date: wm.date || extractYear(wm.title),
        url: wm.sourceUrl,
        sourceName: 'Wikimedia Commons',
      });
    }
  } catch (err) {
    return {
      source: 'wikimedia',
      sourceName: 'Wikimedia Commons',
      url: `https://commons.wikimedia.org/wiki/Special:Search/${encodeURIComponent(query)}`,
      items: [],
      error: err instanceof Error ? err.message : 'Błąd pobierania z Wikimedia Commons.',
      status: 'error',
    };
  }
  return {
    source: 'wikimedia',
    sourceName: 'Wikimedia Commons',
    url: `https://commons.wikimedia.org/wiki/Special:Search/${encodeURIComponent(query)}`,
    items,
    status: items.length > 0 ? 'searched' : 'searched',
  };
}

// Pobiera materiały z Europeana API – wymaga klucza API (wskey).
// Nigdy nie wysyła przykładowego klucza 'demo'. Brak klucza = źródło pominięte.
async function fetchEuropeana(query: string, apiKey?: string): Promise<ResearchSourceResult> {
  const items: ResearchItem[] = [];

  if (!apiKey || !apiKey.trim()) {
    return {
      source: 'europeana',
      sourceName: 'Europeana',
      url: `https://www.europeana.eu/pl/search?query=${encodeURIComponent(query)}`,
      items: [],
      error: 'Brak klucza API Europeana – źródło pominięte. Skonfiguruj klucz w Ustawieniach.',
      status: 'skipped',
    };
  }

  try {
    const res = await fetchWithTimeout(
      `https://api.europeana.eu/record/v2/search.json?query=${encodeURIComponent(query)}&wskey=${encodeURIComponent(apiKey.trim())}&rows=12&profile=standard`
    );

    if (isAuthError(res.status)) {
      return {
        source: 'europeana',
        sourceName: 'Europeana',
        url: `https://www.europeana.eu/pl/search?query=${encodeURIComponent(query)}`,
        items: [],
        error: `Europeana: błąd autoryzacji (${res.status}) – sprawdź klucz API.`,
        status: 'error',
      };
    }

    if (!res.ok) {
      return {
        source: 'europeana',
        sourceName: 'Europeana',
        url: `https://www.europeana.eu/pl/search?query=${encodeURIComponent(query)}`,
        items: [],
        error: `Europeana API zwróciło status ${res.status}.`,
        status: 'error',
      };
    }

    const json = await res.json();
    for (const item of (json.items || []).slice(0, 12)) {
      items.push({
        title: item.title?.[0] || 'Materiał z Europeana',
        description: cleanText(item.description?.[0] || '') || 'Brak opisu.',
        date: item.date?.[0] || extractYear(item.title?.[0] || ''),
        url: item.link?.[0] || `https://www.europeana.eu/pl/item/${item.id}`,
        sourceName: 'Europeana',
      });
    }
    return {
      source: 'europeana',
      sourceName: 'Europeana',
      url: `https://www.europeana.eu/pl/search?query=${encodeURIComponent(query)}`,
      items,
      status: 'searched',
    };
  } catch (err) {
    return {
      source: 'europeana',
      sourceName: 'Europeana',
      url: `https://www.europeana.eu/pl/search?query=${encodeURIComponent(query)}`,
      items: [],
      error: err instanceof Error ? err.message : 'Błąd pobierania z Europeana.',
      status: 'error',
    };
  }
}

// ---------- Budowanie zapytań badawczych ----------

function buildResearchQueries(city: string, topic: string): string[] {
  const queries: string[] = [];
  const base = `${topic} ${city}`;
  queries.push(base);
  queries.push(`${base} historia`);
  queries.push(`${base} archiwalne`);
  queries.push(`${base} zabytki`);
  queries.push(`${base} fotografie`);
  return queries;
}

// ---------- Przekształcanie wyników w propozycje faktów ----------

function itemsToFactProposals(
  items: ResearchItem[],
  _city: string,
  _topic: string,
  existingIds: Set<string>
): FactProposal[] {
  const proposals: FactProposal[] = [];
  for (const item of items) {
    if (existingIds.has(item.title)) continue;
    const date = item.date;
    const text = item.description || item.title;
    if (!text || text.length < 10) continue;

    let confidence: 'high' | 'medium' | 'low' = 'low';
    let verifiedBySource = false;
    if (date && item.url && text.length > 30) {
      confidence = 'high';
      verifiedBySource = true;
    } else if (text.length > 30 && item.url) {
      confidence = 'medium';
      verifiedBySource = false;
    } else {
      confidence = 'low';
    }

    proposals.push({
      id: `fact-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      text: text,
      date,
      sourceName: item.sourceName,
      sourceUrl: item.url,
      description: item.description || 'Brak szczegółowego opisu.',
      confidence,
      verifiedBySource,
      selected: false,
    });
  }
  return proposals;
}

// ---------- Główna funkcja researchu ----------

export async function researchTopic(
  city: string,
  topic: string,
  apiKey?: string,
  europeanaApiKey?: string
): Promise<ResearchState> {
  // Cache – nie uruchamiaj researchu ponownie dla tych samych parametrów.
  const cached = getCachedResearch(city, topic);
  if (cached) return cached;

  const state: ResearchState = {
    status: 'searching',
    query: `${topic} ${city}`,
    city,
    topic,
    facts: [],
    sources: [],
    selectedCount: 0,
  };

  const queries = buildResearchQueries(city, topic);
  const primaryQuery = queries[0];

  // Źródła z próbą pobrania rzeczywistych danych
  const fetchable: Array<Promise<ResearchSourceResult>> = [
    fetchWikimedia(primaryQuery),
    fetchEuropeana(primaryQuery, europeanaApiKey),
  ];

  // Źródła tylko z linkami do wyszukiwania (brak CORS/API)
  const searchOnly: ResearchSourceResult[] = RESEARCH_SOURCES.filter(
    s => s.id !== 'wikimedia' && s.id !== 'europeana'
  ).map(s => {
    let searchUrl: string;
    switch (s.id) {
      case 'polona': searchUrl = `https://polona.pl/search/?query=${encodeURIComponent(primaryQuery)}`; break;
      case 'archiwa': searchUrl = `https://www.szukajwarchiwach.gov.pl/search?q=${encodeURIComponent(primaryQuery)}`; break;
      case 'nac': searchUrl = `https://www.szukajwarchiwach.gov.pl/search?q=${encodeURIComponent(`NAC ${primaryQuery}`)}`; break;
      case 'fbc': searchUrl = `https://fbc.pionier.net.pl/search?query=${encodeURIComponent(primaryQuery)}`; break;
      case 'sbc': searchUrl = `https://www.sbc.org.pl/dlibra/search?p=0&q=${encodeURIComponent(primaryQuery)}`; break;
      case 'bs': searchUrl = `https://www.google.com/search?q=${encodeURIComponent(`site:bs.katowice.pl ${primaryQuery}`)}`; break;
      default: searchUrl = s.url; break;
    }
    return { source: s.id, sourceName: s.name, url: searchUrl, items: [], status: 'skipped' };
  });

  let allItems: ResearchItem[] = [];
  let wmResult: ResearchSourceResult | null = null;
  let eurResult: ResearchSourceResult | null = null;

  // Promise.allSettled – jedno źródło nie może zablokować pozostałych.
  const results = await Promise.allSettled(fetchable);
  for (const result of results) {
    if (result.status === 'fulfilled') {
      const r = result.value;
      if (r.source === 'wikimedia') wmResult = r;
      if (r.source === 'europeana') eurResult = r;
      allItems = allItems.concat(r.items);
      state.sources.push(r);
    } else {
      // Odrzucona obietnica – traktuj jako błąd źródła.
      state.sources.push({
        source: 'unknown',
        sourceName: 'Nieznane źródło',
        url: '',
        items: [],
        error: 'Zapytanie nie zostało wykonane.',
        status: 'error',
      });
    }
  }

  // Dodaj źródła search-only (ręczne linki do archiwów).
  for (const s of searchOnly) {
    state.sources.push(s);
  }

  // Jeśli mamy klucz OpenRouter, spróbuj przeanalizować opisy i wyodrębnić fakty
  if (apiKey && allItems.length > 0) {
    try {
      const analysisPrompt = `
Na podstawie poniższych materiałów historycznych o mieście "${city}" i temacie "${topic}", wyodrębnij maksymalnie 8 konkretnych, weryfikowalnych faktów historycznych.
Każdy fakt musi opierać się na podanych materiałach – nie wymyślaj informacji.
Dla każdego faktu podaj: treść, datę (jeśli dostępna), źródło i ocenę wiarygodności.
Odpowiedz w formacie JSON: [{"text": "...", "date": "...", "confidence": "high|medium|low"}]

Materiały:
${allItems.map((i, idx) => `${idx + 1}. ${i.title}\n${i.description}\nŹródło: ${i.sourceName}\nData: ${i.date || 'brak'}\n`).join('\n\n')}
`;

      const { generateWithOpenRouter } = await import('./api');
      const analysis = await generateWithOpenRouter(apiKey, analysisPrompt, 'openrouter/free');
      const parsed = JSON.parse(analysis) as Array<{ text: string; date?: string; confidence?: string }>;
      const existingIds = new Set(allItems.map(i => i.title));
      const aiFacts = itemsToFactProposals(
        parsed.map(p => ({ title: p.text, description: p.text, date: p.date, url: '', sourceName: 'OpenRouter analiza' })),
        city,
        topic,
        existingIds
      );
      allItems = allItems.concat(aiFacts.map(f => ({ title: f.text, description: f.text, date: f.date, url: f.sourceUrl, sourceName: f.sourceName })));
    } catch {
      // OpenRouter niedostępne – używaj surowych wyników
    }
  }

  // Buduj propozycje faktów z wszystkich znalezionych materiałów
  const existingIds = new Set(allItems.map(i => i.title));
  const proposals = itemsToFactProposals(allItems, city, topic, existingIds);

  // Sortuj: najpierw high confidence, potem medium, potem low
  proposals.sort((a, b) => {
    const order = { high: 3, medium: 2, low: 1 };
    return order[b.confidence] - order[a.confidence];
  });

  // Zaznacz domyślnie 3 najlepsze fakty o wysokiej wiarygodności
  const highConf = proposals.filter(p => p.confidence === 'high');
  const toSelect = highConf.length >= 3 ? highConf.slice(0, 3) : proposals.slice(0, Math.min(3, proposals.length));
  for (const p of toSelect) {
    const idx = proposals.findIndex(x => x.id === p.id);
    if (idx >= 0) proposals[idx].selected = true;
  }

  state.facts = proposals;
  state.selectedCount = toSelect.length;
  state.status = proposals.length > 0 ? 'results' : 'error';
  state.error = proposals.length === 0
    ? 'Nie znaleziono wystarczającej liczby wiarygodnych materiałów historycznych w dostępnych źródłach. Spróbuj inne hasło lub miasto.'
    : undefined;

  if (wmResult) state.sources.unshift(wmResult);
  if (eurResult) state.sources.unshift(eurResult);

  // Zapisz w cache.
  setCachedResearch(city, topic, state);
  return state;
}