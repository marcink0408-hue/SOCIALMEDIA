import type { AppData, AssetType, ImageData, MigrationReport, ProjectState, SaveResult } from './types';

const STORAGE_KEY = 'social_studio_v1';
const MIGRATION_STATUS_KEY = 'social_studio_migration_status';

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
    monetization: null,
  },
  settings: {
    openrouterApiKey: '',
    firebaseUrl: '',
    useFirebase: false,
    showRegulamin: true,
    europeanaApiKey: '',
  },
  results: [],
  plan: [],
  cinematic: null,
  automation: { step: 'city', progress: 0, currentStepLabel: 'Miasto', loading: false, error: null },
  research: null,
};

// ---------- localStorage ----------

// Migracja jest oznaczona jako zakończona, aby nie uruchamiać jej przy każdym przejściu do Kroku 6.
export function getMigrationStatus(): { done: boolean; version: number } | null {
  try {
    const raw = localStorage.getItem(MIGRATION_STATUS_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as { done: boolean; version: number };
  } catch {
    return null;
  }
}

export function setMigrationStatus(done: boolean, version: number): void {
  try {
    localStorage.setItem(MIGRATION_STATUS_KEY, JSON.stringify({ done, version }));
  } catch {
    // localStorage niedostępne – ignorujemy, migracja nadal będzie działać w pamięci sesji.
  }
}

const DATA_URL_REGEX = /^data:/i;
const BLOB_URL_REGEX = /^blob:/i;
const HTTPS_URL_REGEX = /^https?:\/\//i;

function isBlobOrDataUrl(url: string | null | undefined): boolean {
  return Boolean(url && (DATA_URL_REGEX.test(url) || BLOB_URL_REGEX.test(url)));
}

function isExternalUrl(url: string | null | undefined): boolean {
  return Boolean(url && HTTPS_URL_REGEX.test(url));
}

// Usuwa tymczasowe adresy blob z danych przed zapisem do localStorage.
// Dla plików lokalnych zapisywany jest wyłącznie fileId (identyfikator w IndexedDB).
// Adresy blob są tworzone dynamicznie w sesji i nigdy nie są utrwalane.
export function cleanForStorage(data: AppData): AppData {
  const next = JSON.parse(JSON.stringify(data)) as AppData;

  for (const img of next.project.images) {
    if (img.fileId && isBlobOrDataUrl(img.url)) {
      img.url = '';
    }
    if (img.fileId && isBlobOrDataUrl(img.thumbUrl)) {
      img.thumbUrl = '';
    }
  }

  const v = next.project.video;
  if (v) {
    const rec = v as unknown as Record<string, string | null>;
    if (rec.canvasFileId && isBlobOrDataUrl(rec.canvasUrl || undefined)) rec.canvasUrl = null;
    if (rec.videoFileId && isBlobOrDataUrl(rec.videoUrl || undefined)) rec.videoUrl = null;
  }

  const voice = next.project.voice;
  if (voice && voice.audioFileId && isBlobOrDataUrl(voice.audioUrl)) {
    voice.audioUrl = '';
  }

  return next;
}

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
    const cleaned = cleanForStorage(data);
    const next = { ...cleaned, updatedAt: new Date().toISOString() };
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
  const safeSettings = { ...settings, openrouterApiKey: '', europeanaApiKey: '' };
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

async function fetchAsBlob(url: string): Promise<Blob> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} przy pobieraniu ${url}`);
  return res.blob();
}

function generateFileId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// Klasyfikuje adres URL zdjęcia: lokalny (blob/data/IndexedDB) czy zewnętrzny (HTTPS).
function classifyImage(img: ImageData): { type: AssetType; migratable: boolean } {
  if (img.fileId) return { type: 'local', migratable: false };
  if (isExternalUrl(img.url)) return { type: 'external', migratable: false };
  if (isBlobOrDataUrl(img.url)) return { type: 'local', migratable: true };
  return { type: 'external', migratable: false };
}

// Próbuje odzyskać dane pliku z dotychczasowego zapisu w localStorage.
async function tryRecoverFromLegacyStorage(img: ImageData): Promise<Blob | null> {
  try {
    const raw = localStorage.getItem(`legacy_asset_${img.id}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.dataUrl) {
        const res = await fetch(parsed.dataUrl);
        return res.blob();
      }
    }
  } catch {
    // ignoruj
  }
  return null;
}

export async function migrateStoredData(data: AppData): Promise<{ data: AppData; report: MigrationReport }> {
  const existingStatus = getMigrationStatus();
  if (existingStatus?.done) {
    return { data, report: { migrated: 0, errors: [], details: ['Migracja już zakończona wcześniej – pominięta.'] } };
  }

  const report: MigrationReport = { migrated: 0, errors: [], details: [] };
  const next = JSON.parse(JSON.stringify(data)) as AppData;

  for (const img of next.project.images) {
    const classification = classifyImage(img);
    if (img.fileId && img.status === 'available') {
      report.details.push(`Obraz ${img.id} („${img.title}”) już w IndexedDB – pominięto.`);
      continue;
    }
    if (classification.type === 'external') {
      img.assetType = 'external';
      img.status = 'available';
      img.originalUrl = img.url;
      img.errorMessage = undefined;
      report.details.push(`Obraz ${img.id} („${img.title}”) to zasób zewnętrzny (${img.url}) – zachowano oryginalny adres.`);
      continue;
    }
    if (classification.migratable && img.url) {
      let blob: Blob | null = null;
      try {
        blob = await fetchAsBlob(img.url);
      } catch {
        try {
          const recovered = await tryRecoverFromLegacyStorage(img);
          if (recovered) blob = recovered;
        } catch {
          // ignoruj
        }
      }
      if (blob) {
        try {
          const id = generateFileId('img');
          await saveFile(id, blob, { name: img.title || 'obraz', type: blob.type, kind: 'image', size: blob.size });
          img.fileId = id;
          img.assetType = 'local';
          img.status = 'available';
          img.errorMessage = undefined;
          const sessionUrl = URL.createObjectURL(blob);
          img.url = sessionUrl;
          if (!img.thumbUrl || isBlobOrDataUrl(img.thumbUrl)) img.thumbUrl = sessionUrl;
          report.migrated++;
          report.details.push(`Obraz ${img.id} („${img.title}”) przeniesiony do IndexedDB (${id}).`);
        } catch (error: unknown) {
          const message = error instanceof Error ? error.message : String(error);
          img.assetType = 'local';
          img.status = 'unavailable';
          img.errorMessage = `Błąd zapisu do IndexedDB: ${message}`;
          report.errors.push(`Nie udało się zapisać obrazu ${img.id} („${img.title}”) do IndexedDB: ${message}.`);
        }
      } else {
        img.assetType = 'local';
        img.status = 'unavailable';
        img.errorMessage = 'Plik niedostępny – adres blob utracony po odświeżeniu strony.';
        report.errors.push(`Obraz ${img.id} („${img.title}”) nie mógł zostać odzyskany – plik niedostępny. Metadane zachowane.`);
        report.details.push(`Obraz ${img.id} („${img.title}”) oznaczony jako niedostępny (brak pliku źródłowego).`);
      }
      continue;
    }
    if (!img.url && !img.fileId) {
      img.assetType = 'local';
      img.status = 'unavailable';
      img.errorMessage = 'Brak adresu źródłowego i identyfikatora pliku.';
      report.errors.push(`Obraz ${img.id} („${img.title}”) nie ma ani adresu, ani identyfikatora pliku.`);
      continue;
    }
  }

  // Wideo.
  const video = next.project.video;
  if (video) {
    const fields = [
      { field: 'canvasFileId', urlField: 'canvasUrl', kind: 'canvas' as const },
      { field: 'videoFileId', urlField: 'videoUrl', kind: 'video' as const },
    ] as const;
    for (const { field, urlField, kind } of fields) {
      const record = video as unknown as Record<string, string | null>;
      const url = record[urlField];
      if (!url || record[field]) continue;
      if (!isBlobOrDataUrl(url)) continue;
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

  // Głos.
  const voice = next.project.voice;
  if (voice && voice.audioUrl && !voice.audioFileId && isBlobOrDataUrl(voice.audioUrl)) {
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

  try {
    setMigrationStatus(true, 1);
  } catch {
    // ignoruj
  }

  return { data: next, report };
}

// Przywraca tymczasowe adresy obiektów z IndexedDB do stanu w pamięci (po odświeżeniu strony).
// Nie zapisuje nic do localStorage – zwraca tylko obiekt AppData z URL-ami gotowymi do użycia.
export async function rehydrateUrls(data: AppData): Promise<AppData> {
  const next = JSON.parse(JSON.stringify(data)) as AppData;

  for (const img of next.project.images) {
    // Pliki lokalne z fileId (również stare rekordy bez assetType): odtwórz adres blob z IndexedDB.
    if (img.fileId && (!img.assetType || img.assetType === 'local') && (!img.status || img.status === 'available')) {
      img.assetType = 'local';
      img.status = 'available';
      if (!img.url || isBlobOrDataUrl(img.url)) {
        try {
          const url = await resolveFileUrl(img.fileId);
          img.url = url;
        } catch {
          img.status = 'unavailable';
          img.errorMessage = 'Nie można odtworzyć pliku z IndexedDB.';
        }
      }
      if ((!img.thumbUrl || isBlobOrDataUrl(img.thumbUrl)) && img.url) {
        img.thumbUrl = img.url;
      }
    }
    // Zasoby zewnętrzne (również stare rekordy z adresem HTTPS): zachowaj oryginalny adres HTTPS.
    if (!img.fileId && img.url && isExternalUrl(img.url) && (!img.assetType || img.assetType === 'external')) {
      img.assetType = 'external';
      img.status = 'available';
      img.originalUrl = img.url;
    }
    // Stare adresy blob bez fileId – nie można ich odtworzyć, oznacz jako niedostępne.
    if (!img.fileId && img.url && isBlobOrDataUrl(img.url) && (!img.assetType || img.assetType === 'local')) {
      img.assetType = 'local';
      img.status = 'unavailable';
      img.errorMessage = 'Plik niedostępny – adres blob utracony po odświeżeniu strony.';
    }
  }

  const v = next.project.video;
  if (v) {
    const rec = v as unknown as Record<string, string | null>;
    if (rec.canvasFileId && (!rec.canvasUrl || isBlobOrDataUrl(rec.canvasUrl || ''))) {
      try { rec.canvasUrl = await resolveFileUrl(rec.canvasFileId); } catch { /* ok */ }
    }
    if (rec.videoFileId && (!rec.videoUrl || isBlobOrDataUrl(rec.videoUrl || ''))) {
      try { rec.videoUrl = await resolveFileUrl(rec.videoFileId); } catch { /* ok */ }
    }
  }

  const voice = next.project.voice;
  if (voice && voice.audioFileId && (!voice.audioUrl || isBlobOrDataUrl(voice.audioUrl || ''))) {
    try { voice.audioUrl = await resolveFileUrl(voice.audioFileId); } catch { /* ok */ }
  }

  return next;
}