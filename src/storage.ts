import type { AppData, ProjectState } from './types';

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
    openrouterApiKey: '',
    firebaseUrl: '',
    useFirebase: false,
    showRegulamin: true,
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
  const safeSettings = { ...settings, openrouterApiKey: '' };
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

// ---------- OpenRouter API helpers ----------

export async function checkOpenRouterConnection(apiKey: string): Promise<{ ok: boolean; message: string }> {
  if (!apiKey.trim()) return { ok: false, message: 'Wpisz klucz przed sprawdzeniem połączenia.' };
  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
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