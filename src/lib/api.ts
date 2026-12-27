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
  author: string;
  license: string;
  licenseUrl: string;
}

const ALLOWED_LICENSES = ['Public domain', 'CC0', 'CC BY', 'CC BY-SA'];

export async function searchWikimediaImages(query: string, limit: number = 6): Promise<WikimediaImage[]> {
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
    const lic = (ii.extmetadata?.LicenseShortName || {}).value || '';
    if (!ALLOWED_LICENSES.some(l => lic.includes(l))) continue;
    found.push({
      id: `wm-${p.pageid}`,
      url: ii.url || '',
      thumbUrl: ii.thumburl || ii.url || '',
      title: p.title || '',
      author: (ii.extmetadata?.Artist || {}).value || 'Nieznany',
      license: lic,
      licenseUrl: ii.extmetadata?.LicenseUrl?.value || 'https://creativecommons.org/publicdomain/zero/1.0/',
    });
    if (found.length >= limit) break;
  }
  return found;
}

// ---------- Gemini API helpers ----------

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

export function normalizeModelName(name: string): string {
  return name.startsWith('models/') ? name : `models/${name}`;
}

export async function fetchGeminiModels(apiKey: string): Promise<Array<{ name: string; displayName: string; isFlash: boolean }>> {
  if (!apiKey) return [];
  try {
    const res = await fetch(`${GEMINI_API_BASE}/models?key=${encodeURIComponent(apiKey)}`);
    if (!res.ok) return [];
    const json = await res.json();
    const models = (json.models || []).map((m: any) => {
      const n = m.name || '';
      return {
        name: n.startsWith('models/') ? n : `models/${n}`,
        displayName: m.displayName || n,
        isFlash: /flash/i.test(n),
      };
    });
    return models.filter((m: { name: string }) => !m.name.includes('gemini-1.5-flash'));
  } catch {
    return [];
  }
}

export async function generateWithGemini(apiKey: string, modelName: string, prompt: string): Promise<string> {
  if (!apiKey) throw new Error('Brak klucza Gemini API');
  const model = normalizeModelName(modelName);
  const res = await fetch(`${GEMINI_API_BASE}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.7, maxOutputTokens: 2000 },
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API błąd ${res.status}: ${errText}`);
  }
  const json = await res.json();
  return json.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

export async function generateTtsWithGemini(apiKey: string, modelName: string, text: string): Promise<{ audioData: ArrayBuffer; mimeType: string }> {
  if (!apiKey) throw new Error('Brak klucza Gemini API');
  const model = normalizeModelName(modelName);
  const res = await fetch(`${GEMINI_API_BASE}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text }] }],
      generationConfig: { temperature: 0.7 },
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini TTS błąd ${res.status}: ${errText}`);
  }
  const json = await res.json();
  const inlineData = json.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  if (!inlineData) throw new Error('Brak danych audio z Gemini TTS');
  const bin = atob(inlineData.data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return {
    audioData: bytes.buffer,
    mimeType: inlineData.mimeType || 'audio/L16;rate=24000',
  };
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