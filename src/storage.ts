import type { AppData, MigrationReport, ProjectState, SaveResult } from './types';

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

export function saveData(data: AppData): SaveResult {
  try {
    const next = { ...data, updatedAt: new Date().toISOString() };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    syncToFirebase(next);
    return { ok: true };
  } catch (error: unknown) {
    const isQuota = error instanceof DOMException && error.name === 'QuotaExceededError';
    return { ok: false, error: isQuota ? 'QuotaExceededError' : String(error) };
  }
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
    const result = saveData(data);
    return result.ok;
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
    let remote: { updatedAt?: string; [key: string]: unknown } | null = null;
    if (res.ok) {
      remote = (await res.json()) as { updatedAt?: string; [key: string]: unknown } | null;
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
    const remote = (await res.json()) as { project?: ProjectState; updatedAt?: string; [key: string]: unknown } | null;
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

// ---------- IndexedDB for media files ----------

const DB_NAME = 'SocialStudioFiles';
const DB_VERSION = 2;
const STORE_NAME = 'files';

let dbPromise: Promise<IDBDatabase> | null = null;

export interface StoredFileMeta {
  id: string;
  name: string;
  type: string;
  kind: 'image' | 'thumb' | 'audio' | 'video' | 'canvas' | 'other';
  size: number;
  savedAt: string;
}

function getDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('kind', 'kind', { unique: false });
        store.createIndex('savedAt', 'savedAt', { unique: false });
      }
    };
  });
  return dbPromise;
}

function txComplete(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transakcja IndexedDB przerwana'));
  });
}

export async function saveFile(id: string, data: ArrayBuffer | Blob, meta: Partial<StoredFileMeta> & { kind: StoredFileMeta['kind'] }): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);
  const buffer = data instanceof ArrayBuffer ? data : await data.arrayBuffer();
  const record: StoredFileMeta & { data: ArrayBuffer } = {
    id,
    name: meta.name || 'plik',
    type: meta.type || 'application/octet-stream',
    kind: meta.kind,
    size: buffer.byteLength,
    savedAt: new Date().toISOString(),
    data: buffer,
  };
  await store.put(record);
  await txComplete(tx);
}

export async function getFile(id: string): Promise<(StoredFileMeta & { data: ArrayBuffer }) | null> {
  const db = await getDB();
  const tx = db.transaction(STORE_NAME, 'readonly');
  const store = tx.objectStore(STORE_NAME);
  return new Promise((resolve) => {
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result as (StoredFileMeta & { data: ArrayBuffer }) | null);
    req.onerror = () => resolve(null);
  });
}

export async function getFileBlob(id: string): Promise<Blob | null> {
  const record = await getFile(id);
  if (!record) return null;
  return new Blob([record.data], { type: record.type });
}

const resolvedUrlCache = new Map<string, string>();

export async function resolveFileUrl(id: string): Promise<string> {
  const cached = resolvedUrlCache.get(id);
  if (cached) return cached;
  const blob = await getFileBlob(id);
  if (!blob) throw new Error(`Plik ${id} nie znaleziony w IndexedDB`);
  const url = URL.createObjectURL(blob);
  resolvedUrlCache.set(id, url);
  return url;
}

export function revokeFileUrl(id: string): void {
  const url = resolvedUrlCache.get(id);
  if (url) {
    try { URL.revokeObjectURL(url); } catch { /* ok */ }
    resolvedUrlCache.delete(id);
  }
}

export async function deleteFile(id: string): Promise<void> {
  revokeFileUrl(id);
  const db = await getDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);
  store.delete(id);
  await txComplete(tx);
}

export async function listFiles(kind?: StoredFileMeta['kind']): Promise<StoredFileMeta[]> {
  const db = await getDB();
  const tx = db.transaction(STORE_NAME, 'readonly');
  const store = tx.objectStore(STORE_NAME);
  const indexOrStore = kind ? store.index('kind') : store;
  const req = kind ? indexOrStore.getAll(kind) : store.getAll();
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result as StoredFileMeta[]);
    req.onerror = () => reject(req.error);
  });
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

// ---------- Migracja danych z localStorage (Krok 6) ----------

const DATA_URL_REGEX = /^data:/i;
const BLOB_URL_REGEX = /^blob:/i;

async function fetchAsBlob(url: string): Promise<Blob> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} przy pobieraniu ${url}`);
  return res.blob();
}

function isMigratableUrl(url: string | null | undefined): boolean {
  return Boolean(url && (DATA_URL_REGEX.test(url) || BLOB_URL_REGEX.test(url)));
}

function generateFileId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function migrateStoredData(data: AppData): Promise<{ data: AppData; report: MigrationReport }> {
  const report: MigrationReport = { migrated: 0, errors: [], details: [] };
  const next = JSON.parse(JSON.stringify(data)) as AppData;

  // Obrazy z biblioteki: przenieś Base64 / object URL do IndexedDB, zastąp identyfikatorem.
  for (const img of next.project.images) {
    if (img.fileId) {
      continue; // już wcześniej przeniesiony – unikaj duplikatów przy ponownym uruchomieniu
    }
    if (!isMigratableUrl(img.url)) continue;
    try {
      const blob = await fetchAsBlob(img.url);
      const id = generateFileId('img');
      await saveFile(id, blob, { name: img.title || 'obraz', type: blob.type, kind: 'image', size: blob.size });
      img.fileId = id;
      // Roboczy adres tylko na czas bieżącej sesji (nie jest utrwalany w localStorage).
      const sessionUrl = URL.createObjectURL(blob);
      img.url = sessionUrl;
      if (!img.thumbUrl || isMigratableUrl(img.thumbUrl)) {
        img.thumbUrl = sessionUrl;
      }
      report.migrated++;
      report.details.push(`Obraz ${img.id} („${img.title}”) przeniesiony do IndexedDB (${id}).`);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      report.errors.push(`Nie udało się przenieść obrazu ${img.id} („${img.title}”): ${message}.`);
    }
  }

  // Wideo: klatka podglądu i wyeksportowany film.
  const video = next.project.video;
  if (video) {
    const fields = [
      { field: 'canvasFileId', urlField: 'canvasUrl', kind: 'canvas' as const },
      { field: 'videoFileId', urlField: 'videoUrl', kind: 'video' as const },
    ] as const;
    for (const { field, urlField, kind } of fields) {
      const record = video as unknown as Record<string, string | null>;
      const url = record[urlField];
      if (!url || record[field] || !isMigratableUrl(url)) continue;
      try {
        const blob = await fetchAsBlob(url);
        const id = generateFileId('vid');
        await saveFile(id, blob, { name: `rolka-${urlField}`, type: blob.type, kind, size: blob.size });
        record[field] = id;
        const sessionUrl = URL.createObjectURL(blob);
        record[urlField] = sessionUrl;
        report.migrated++;
        report.details.push(`Plik wideo ${urlField} przeniesiony do IndexedDB (${id}).`);
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        report.errors.push(`Nie udało się przenieść pliku wideo ${urlField}: ${message}.`);
      }
    }
    const record = video as unknown as Record<string, unknown>;
    if (record.canvasFileId) delete record.canvasUrl;
    if (record.videoFileId) delete record.videoUrl;
    if (!record.canvasFileId && !record.videoFileId) {
      delete record.canvasUrl;
      delete record.videoUrl;
    }
  }

  // Głos nagrany użytkownika.
  const voice = next.project.voice;
  if (voice && voice.audioUrl && !voice.audioFileId && isMigratableUrl(voice.audioUrl)) {
    try {
      const blob = await fetchAsBlob(voice.audioUrl);
      const id = generateFileId('audio');
      await saveFile(id, blob, { name: 'nagranie-glosu', type: blob.type, kind: 'audio', size: blob.size });
      voice.audioFileId = id;
      const sessionUrl = URL.createObjectURL(blob);
      voice.audioUrl = sessionUrl;
      report.migrated++;
      report.details.push(`Nagranie głosu przeniesione do IndexedDB (${id}).`);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      report.errors.push(`Nie udało się przenieść nagrania głosu: ${message}.`);
    }
  }

  return { data: next, report };
}

// Przywraca tymczasowe adresy obiektów z IndexedDB do stanu w pamięci (po odświeżeniu strony).
// Nie zapisuje nic do localStorage – zwraca tylko obiekt AppData z URL-ami gotowymi do użycia.
export async function rehydrateUrls(data: AppData): Promise<AppData> {
  const next = JSON.parse(JSON.stringify(data)) as AppData;

  for (const img of next.project.images) {
    if (img.fileId && (!img.url || /^(blob:|data:)/i.test(img.url))) {
      try {
        const url = await resolveFileUrl(img.fileId);
        img.url = url;
        if (!img.thumbUrl || /^(blob:|data:)/i.test(img.thumbUrl)) img.thumbUrl = url;
      } catch {
        // Nieblokujące – obraz pozostaje bez podglądu do momentu ponownego wyboru.
      }
    }
  }

  const v = next.project.video;
  if (v) {
    const rec = v as unknown as Record<string, string | null>;
    if (rec.canvasFileId && (!rec.canvasUrl || /^(blob:|data:)/i.test(rec.canvasUrl || ''))) {
      try { rec.canvasUrl = await resolveFileUrl(rec.canvasFileId); } catch { /* ok */ }
    }
    if (rec.videoFileId && (!rec.videoUrl || /^(blob:|data:)/i.test(rec.videoUrl || ''))) {
      try { rec.videoUrl = await resolveFileUrl(rec.videoFileId); } catch { /* ok */ }
    }
  }

  const voice = next.project.voice;
  if (voice && voice.audioFileId && (!voice.audioUrl || /^(blob:|data:)/i.test(voice.audioUrl || ''))) {
    try { voice.audioUrl = await resolveFileUrl(voice.audioFileId); } catch { /* ok */ }
  }

  return next;
}