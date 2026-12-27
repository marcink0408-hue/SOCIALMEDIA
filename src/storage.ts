import type { AppData, GeminiModel, ProjectState } from './types';

const STORAGE_KEY = 'social_studio_v1';

export const defaultData: AppData = {
  version: '1.0.0',
  updatedAt: new Date().toISOString(),
  started: false,
  user: {
    name: '',
    email: '',
    city: '',
    fbPageId: '',
    fbPageName: '',
    hasMetaBusinessSuite: false,
    googleAccount: false,
    elevenlabsAccount: false,
  },
  project: {
    currentStep: 1,
    topic: null,
    facts: [],
    scenario: null,
    images: [],
    voice: null,
    video: null,
    control: null,
    publish: null,
  },
  settings: {
    geminiApiKey: '',
    firebaseUrl: '',
    useFirebase: false,
    showRegulamin: true,
    geminiModels: [],
    selectedModel: '',
  },
  results: [],
  plan: [],
  cinematic: null,
  automation: { step: 'city', progress: 0, currentStepLabel: 'Miasto', loading: false, error: null },
};

// ---------- localStorage ----------

export function loadData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...defaultData };
    const parsed = JSON.parse(raw) as Partial<AppData>;
    return { ...defaultData, ...parsed };
  } catch {
    return { ...defaultData };
  }
}

export function saveData(data: AppData): void {
  const next = { ...data, updatedAt: new Date().toISOString() };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  syncToFirebase(next);
}

export function exportJSON(): string {
  const data = loadData();
  const { settings, ...rest } = data;
  const safeSettings = { ...settings, geminiApiKey: '' };
  return JSON.stringify({ ...rest, settings: safeSettings }, null, 2);
}

export function importJSON(json: string): boolean {
  try {
    const data = JSON.parse(json) as AppData;
    if (!data.version) return false;
    saveData(data);
    return true;
  } catch {
    return false;
  }
}

// ---------- Firebase RTDB ----------

function getFirebaseUrl(data: AppData): string | null {
  if (!data.settings.useFirebase || !data.settings.firebaseUrl) return null;
  return data.settings.firebaseUrl.replace(/\/$/, '');
}

export async function syncToFirebase(data: AppData): Promise<void> {
  const baseUrl = getFirebaseUrl(data);
  if (!baseUrl) return;

  const projectRecord = {
    id: data.project.topic?.city || 'default',
    updatedAt: data.updatedAt,
    project: data.project,
    user: data.user,
  };

  try {
    const res = await fetch(`${baseUrl}/social_media/projects/${projectRecord.id}.json`);
    let remote: { updatedAt?: string; [key: string]: any } | null = null;
    if (res.ok) {
      remote = (await res.json()) as { updatedAt?: string; [key: string]: any } | null;
    }

    if (!remote || Object.keys(remote).length === 0) {
      const putRes = await fetch(`${baseUrl}/social_media/projects/${projectRecord.id}.json`, {
        method: 'PUT',
        body: JSON.stringify({ ...projectRecord, updatedAt: new Date().toISOString() }),
        headers: { 'Content-Type': 'application/json' },
      });
      if (!putRes.ok) throw new Error('Firebase PUT failed');
      return;
    }

    if (remote.updatedAt && remote.updatedAt > data.updatedAt) {
      return;
    }

    const putRes = await fetch(`${baseUrl}/social_media/projects/${projectRecord.id}.json`, {
      method: 'PUT',
      body: JSON.stringify({ ...projectRecord, updatedAt: new Date().toISOString() }),
      headers: { 'Content-Type': 'application/json' },
    });
    if (!putRes.ok) throw new Error('Firebase PUT failed');
  } catch {
    // Błąd Firebase – dane pozostają w localStorage
  }
}

export async function loadFromFirebase(data: AppData): Promise<AppData | null> {
  const baseUrl = getFirebaseUrl(data);
  if (!baseUrl) return null;

  try {
    const city = data.project.topic?.city || 'default';
    const res = await fetch(`${baseUrl}/social_media/projects/${city}.json`);
    if (!res.ok) return null;
    const remote = (await res.json()) as { project?: ProjectState; updatedAt?: string; [key: string]: any } | null;
    if (!remote || !remote.project) return null;

    const next = { ...data };
    next.project = remote.project;
    return next;
  } catch {
    return null;
  }
}

// ---------- Gemini API helpers ----------

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

export async function fetchGeminiModels(apiKey: string): Promise<GeminiModel[]> {
  if (!apiKey) return [];
  try {
    const res = await fetch(`${GEMINI_API_BASE}/models?key=${encodeURIComponent(apiKey)}`);
    if (!res.ok) return [];
    const json = await res.json();
    const models: GeminiModel[] = (json.models || []).map((m: any) => {
      const name = m.name || '';
      return {
        name: name.startsWith('models/') ? name : `models/${name}`,
        displayName: m.displayName || name,
        isFlash: /flash/i.test(name),
      };
    });
    const filtered = models.filter(m => !m.name.includes('gemini-1.5-flash'));
    const flash = filtered.find(m => m.isFlash);
    if (flash) filtered.sort((a, b) => (a.isFlash === b.isFlash ? 0 : a.isFlash ? -1 : 1));
    return filtered;
  } catch {
    return [];
  }
}

export async function generateWithGemini(apiKey: string, modelName: string, prompt: string): Promise<string> {
  if (!apiKey) throw new Error('Brak klucza Gemini API');
  const model = modelName.startsWith('models/') ? modelName : `models/${modelName}`;
  const url = `${GEMINI_API_BASE}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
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
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!text) throw new Error('Brak odpowiedzi z Gemini');
  return text;
}

export async function generateTtsWithGemini(apiKey: string, modelName: string, text: string): Promise<{ audioData: ArrayBuffer; mimeType: string }> {
  if (!apiKey) throw new Error('Brak klucza Gemini API');
  const model = modelName.startsWith('models/') ? modelName : `models/${modelName}`;
  const url = `${GEMINI_API_BASE}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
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
  return {
    audioData: base64ToArrayBuffer(inlineData.data),
    mimeType: inlineData.mimeType || 'audio/L16;rate=24000',
  };
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

// ---------- IndexedDB for files ----------

const DB_NAME = 'SocialStudioFiles';
const DB_VERSION = 1;
const STORE_NAME = 'files';

let dbPromise: Promise<IDBDatabase> | null = null;

function getDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
      }
    };
  });
  return dbPromise;
}

export async function saveFile(id: string, file: File): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);
  const arrayBuffer = await file.arrayBuffer();
  await store.add({ id, name: file.name, type: file.type, data: arrayBuffer, savedAt: new Date().toISOString() });
  await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); });
}

export async function getFile(id: string): Promise<{ name: string; type: string; data: ArrayBuffer } | null> {
  const db = await getDB();
  const tx = db.transaction(STORE_NAME, 'readonly');
  const store = tx.objectStore(STORE_NAME);
  return new Promise((resolve) => {
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result as { name: string; type: string; data: ArrayBuffer } | null);
    req.onerror = () => resolve(null);
  });
}

export async function deleteFile(id: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);
  store.delete(id);
  await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); });
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}