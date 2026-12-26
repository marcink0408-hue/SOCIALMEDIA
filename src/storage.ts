import type { AppData, GeminiModel } from './types';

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
};

// ---------- localStorage ----------

export function loadData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultData;
    const parsed = JSON.parse(raw) as Partial<AppData>;
    return { ...defaultData, ...parsed };
  } catch {
    return defaultData;
  }
}

export function saveData(data: AppData): void {
  data.updatedAt = new Date().toISOString();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  syncToFirebase(data);
}

export function exportJSON(): string {
  const data = loadData();
  return JSON.stringify(data, null, 2);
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

  try {
    const res = await fetch(`${baseUrl}/social_media.json`);
    if (!res.ok) return;
    const remote = (await res.json()) as { updatedAt?: string; [key: string]: any } | null;

    let merged = { ...data };
    if (remote && remote.updatedAt && remote.updatedAt > data.updatedAt) {
      merged = { ...remote, ...data, updatedAt: data.updatedAt };
    }

    const putRes = await fetch(`${baseUrl}/social_media.json`, {
      method: 'PUT',
      body: JSON.stringify(merged),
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
    const res = await fetch(`${baseUrl}/social_media.json`);
    if (!res.ok) return null;
    const remote = (await res.json()) as AppData | null;
    if (!remote || !remote.version) return null;
    return remote;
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
    const models: GeminiModel[] = (json.models || []).map((m: any) => ({
      name: m.name || '',
      displayName: m.displayName || m.name || '',
      isFlash: /flash/i.test(m.name || ''),
    }));
    const flash = models.find(m => m.isFlash);
    if (flash) models.sort((a, b) => (a.isFlash === b.isFlash ? 0 : a.isFlash ? -1 : 1));
    return models;
  } catch {
    return [];
  }
}

export async function generateWithGemini(apiKey: string, modelName: string, prompt: string): Promise<string> {
  if (!apiKey) throw new Error('Brak klucza Gemini API');
  const model = modelName || 'gemini-1.5-flash';
  const url = `${GEMINI_API_BASE}/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.7, maxOutputTokens: 800 },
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