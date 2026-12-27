export interface WikiSearchResult {
  title: string;
  snippet: string;
  pageid: number;
}

export interface WikiPage {
  title: string;
  extract: string;
  url: string;
  pageid: number;
}

export async function searchWikipedia(city: string): Promise<WikiSearchResult[]> {
  const res = await fetch(
    `https://pl.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(city)}&format=json&origin=*`
  );
  if (!res.ok) throw new Error('Błąd wyszukiwania Wikipedii');
  const json = await res.json();
  return (json.query?.search || []).map((h: any) => ({
    title: h.title,
    snippet: h.snippet.replace(/<[^>]*>/g, ''),
    pageid: h.pageid,
  }));
}

export async function getWikipediaPage(pageid: number): Promise<WikiPage> {
  const res = await fetch(
    `https://pl.wikipedia.org/w/api.php?action=query&prop=extracts&exintro&explaintext&pageids=${pageid}&format=json&origin=*`
  );
  if (!res.ok) throw new Error('Błąd pobierania artykułu');
  const json = await res.json();
  const pages = json.query?.pages || {};
  const key = Object.keys(pages)[0];
  const p = pages[key];
  return {
    title: p.title,
    extract: p.extract || '',
    url: `https://pl.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`,
    pageid: p.pageid,
  };
}

export interface WikimediaImage {
  id: string;
  url: string;
  thumbUrl: string;
  title: string;
  description: string;
  author: string;
  date: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
}

const ALLOWED_LICENSES = ['Public domain', 'CC0', 'CC BY', 'CC BY-SA'];

function extractLicense(ii: any): { license: string; licenseUrl: string; allowed: boolean } {
  const lic = (ii.extmetadata?.LicenseShortName || {}).value || '';
  const normalized = lic.toLowerCase();
  const allowed = ALLOWED_LICENSES.some(l => lic.includes(l)) && !normalized.includes('nc') && !normalized.includes('nd');
  return {
    license: lic || 'Nieznana',
    licenseUrl: ii.extmetadata?.LicenseUrl?.value || 'https://creativecommons.org/publicdomain/zero/1.0/',
    allowed,
  };
}

export async function searchWikimediaImages(query: string, limit: number = 6): Promise<WikimediaImage[]> {
  return searchWikimediaImagesAdvanced({ query, limit });
}

export interface WikimediaSearchOptions {
  query: string;
  limit: number;
}

export async function searchWikimediaImagesAdvanced(options: WikimediaSearchOptions): Promise<WikimediaImage[]> {
  const { query, limit = 12 } = options;
  const res = await fetch(
    `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrnamespace=6&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1920&format=json&origin=*&gsrlimit=50`
  );
  if (!res.ok) throw new Error('Błąd wyszukiwania Wikimedia Commons');
  const json = await res.json();
  const pages = json.query?.pages || {};
  const found: WikimediaImage[] = [];
  for (const key of Object.keys(pages)) {
    const p: any = pages[key];
    const ii = p.imageinfo?.[0] || {};
    const { license, licenseUrl, allowed } = extractLicense(ii);
    if (!allowed || !ii.url) continue;
    found.push({
      id: `wm-${p.pageid}`,
      url: ii.url,
      thumbUrl: ii.thumburl || ii.url,
      title: p.title || '',
      description: (ii.extmetadata?.ImageDescription || {}).value || '',
      author: (ii.extmetadata?.Artist || {}).value || 'Nieznany',
      date: (ii.extmetadata?.DateTime || {}).value || '',
      license,
      licenseUrl,
      sourceUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title || '')}`,
    });
    if (found.length >= limit) break;
  }
  return found;
}

// ---------- OpenRouter API helpers ----------

const OPENROUTER_API_BASE = 'https://openrouter.ai/api/v1';

export async function generateWithOpenRouter(apiKey: string, prompt: string, model: string = 'openrouter/free'): Promise<string> {
  if (!apiKey) throw new Error('Brak klucza OpenRouter API');
  const res = await fetch(`${OPENROUTER_API_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (res.status === 401) throw new Error('Nieprawidłowy klucz OpenRouter API (401)');
  if (res.status === 402) throw new Error('Problem z limitem lub płatnościami OpenRouter (402)');
  if (res.status === 429) throw new Error('Ograniczenie liczby zapytań OpenRouter (429)');
  if (res.status === 400) throw new Error('Nieprawidłowe żądanie lub model OpenRouter (400)');
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenRouter API błąd ${res.status}: ${errText}`);
  }
  const json = await res.json();
  return json.choices?.[0]?.message?.content || '';
}

export async function checkOpenRouterConnection(apiKey: string): Promise<{ ok: boolean; message: string }> {
  if (!apiKey.trim()) return { ok: false, message: 'Wpisz klucz przed sprawdzeniem połączenia.' };
  try {
    const res = await fetch(`${OPENROUTER_API_BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'openrouter/free',
        messages: [{ role: 'user', content: 'test' }],
        max_tokens: 1,
      }),
    });
    if (res.status === 401) return { ok: false, message: 'Nieprawidłowy klucz OpenRouter (401)' };
    if (res.status === 402) return { ok: false, message: 'Problem z limitem lub płatnościami (402)' };
    if (res.status === 429) return { ok: false, message: 'Ograniczenie liczby zapytań (429)' };
    if (res.status === 400) return { ok: false, message: 'Nieprawidłowe żądanie lub model (400)' };
    if (!res.ok) return { ok: false, message: `Błąd API OpenRouter (${res.status})` };
    return { ok: true, message: 'Połączenie z OpenRouter OK.' };
  } catch {
    return { ok: false, message: 'Brak połączenia z siecią.' };
  }
}

export function pcmToWav(pcmData: ArrayBuffer, sampleRate: number = 24000, channels: number = 1, bitDepth: number = 16): ArrayBuffer {
  const dataLength = pcmData.byteLength;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * (bitDepth / 8), true);
  view.setUint16(32, channels * (bitDepth / 8), true);
  view.setUint16(34, bitDepth, true);
  writeString(36, 'data');
  view.setUint32(40, dataLength, true);

  const dataOffset = 44;
  const pcm = new Uint8Array(pcmData);
  for (let i = 0; i < dataLength; i++) view.setUint8(dataOffset + i, pcm[i]);
  return buffer;
}