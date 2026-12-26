import type { AppData } from './types';

const STORAGE_KEY = 'social_studio_v1';

export const defaultData: AppData = {
  version: '1.0.0',
  updatedAt: new Date().toISOString(),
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