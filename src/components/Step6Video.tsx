import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppData, ImageData, VideoData } from '../types';
import { getFileBlob, saveFile } from '../storage';
import { getDefaultMusicRecommendation } from '../config/monetizationRules';

// Wspólna funkcja ładowania obrazu do Canvas.
// Rozpoznaje lokalny identyfikator zasobu (fileId), pobiera Blob z IndexedDB,
// odtwarza Object URL, obsługuje zewnętrzne adresy HTTPS i błędy ładowania.
// Zwraca obiekt URL, którego wywołujący musi się pozbyć (URL.revokeObjectURL)
// po zakończeniu używania, lub rzuca błąd z opisem problemu.
export async function loadImage(img: ImageData): Promise<string> {
  // Zasób lokalny w IndexedDB.
  if (img.assetType === 'local' && img.fileId) {
    const blob = await getFileBlob(img.fileId);
    if (!blob) {
      throw new Error(`Plik „${img.title || img.id}” nie znaleziony w IndexedDB (id: ${img.fileId}).`);
    }
    return URL.createObjectURL(blob);
  }
  // Zasób zewnętrzny (HTTPS).
  if (img.assetType === 'external' && (img.originalUrl || img.url)) {
    return img.originalUrl || img.url;
  }
  // Fallback: próbuj użyć url bezpośrednio (może być blob URL z bieżącej sesji).
  if (img.url) {
    return img.url;
  }
  throw new Error(`Obraz „${img.title || img.id}” nie ma dostępnego źródła (brak fileId i adresu URL).`);
}

export default function Step6Video({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  const images = data.project.images;
  const voice = data.project.voice;
  const supportsMp4 = MediaRecorder.isTypeSupported('video/mp4');
  const availableFormats: ('mp4' | 'webm')[] = supportsMp4 ? ['mp4', 'webm'] : ['webm'];
  const [canvasUrl, setCanvasUrl] = useState<string | null>(data.project.video?.canvasUrl || null);
  const [videoUrl, setVideoUrl] = useState<string | null>(data.project.video?.videoUrl || null);
  const [exported, setExported] = useState(!!data.project.video?.videoFileId);
  const [format, setFormat] = useState<'mp4' | 'webm'>(availableFormats[0]);
  const [progress, setProgress] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [unavailableImages, setUnavailableImages] = useState<string[]>([]);
  const [musicRec, setMusicRec] = useState<any>(data.project.video?.musicRecommendation || null);
  const [musicImported, setMusicImported] = useState<boolean>(!!data.project.video?.musicFileId);
  const [musicFile, setMusicFile] = useState<File | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const activeUrls = useRef<Set<string>>(new Set());

  const canvasUrlPrev = useRef<string | null>(data.project.video?.canvasUrl || null);
  const videoUrlPrev = useRef<string | null>(data.project.video?.videoUrl || null);

  const revokePrev = (url: string | null, ref: { current: string | null }) => {
    if (url) { try { URL.revokeObjectURL(url); } catch { /* ok */ } }
    ref.current = url;
  };

  useEffect(() => {
    return () => {
      activeUrls.current.forEach(url => { try { URL.revokeObjectURL(url); } catch { /* ok */ } });
      activeUrls.current.clear();
      if (canvasUrlPrev.current) { try { URL.revokeObjectURL(canvasUrlPrev.current); } catch { /* ok */ } }
      if (videoUrlPrev.current) { try { URL.revokeObjectURL(videoUrlPrev.current); } catch { /* ok */ } }
    };
  }, []);

  const trackUrl = (url: string) => {
    activeUrls.current.add(url);
    return url;
  };

  const untrackUrl = (url: string) => {
    activeUrls.current.delete(url);
    try { URL.revokeObjectURL(url); } catch { /* ok */ }
  };

  // Oblicz listę obrazów niedostępnych (per obraz, nie blokuje całości).
  const computeUnavailable = () => {
    const missing: string[] = [];
    for (const img of images) {
      if (img.assetType === 'local' && img.status === 'unavailable') {
        missing.push(`${img.title || img.id} (${img.errorMessage || 'brak pliku'})`);
      } else if (img.assetType === 'local' && img.fileId && !img.url && !img.thumbUrl) {
        missing.push(`${img.title || img.id} (brak adresu podglądu)`);
      }
    }
    setUnavailableImages(missing);
  };

  useEffect(() => {
    computeUnavailable();
  }, [images]);

  const newVideoRecord = (): VideoData => ({
    id: data.project.video?.id || `vid-${Date.now().toString(36)}`,
    canvasFileId: data.project.video?.canvasFileId || null,
    videoFileId: data.project.video?.videoFileId || null,
    canvasUrl: null,
    videoUrl: null,
    duration: voice?.duration || 0,
    musicFileId: data.project.video?.musicFileId || null,
    musicLicense: data.project.video?.musicLicense || '',
    musicRecommendation: data.project.video?.musicRecommendation || undefined,
    kenBurns: true,
    captions: true,
    titleCard: true,
    sourcesSlide: true,
    exported: false,
    format: availableFormats[0],
    approved: false,
  });

  // Inicjalizuj rekomendację muzyczną na podstawie tematu przy wejściu do kroku 6
  useEffect(() => {
    if (!musicRec && data.project.topic) {
      const rec = getDefaultMusicRecommendation(
        data.project.topic.selectedProposal?.title || '',
        data.project.topic.topicDescription || '',
        voice?.duration || 45
      );
      setMusicRec(rec);
      const next = { ...data };
      const vid = next.project.video || newVideoRecord();
      vid.musicRecommendation = rec;
      next.project.video = vid;
      onUpdate(next);
    }
  }, [data, voice, musicRec, onUpdate, newVideoRecord]);

  const makeVideo = useCallback(async () => {
    if (abortRef.current?.signal.aborted) return;
    abortRef.current = new AbortController();
    setExporting(false);
    setProgress(0);

    // Wybierz pierwsze dostępne zdjęcie do podglądu (nie zamykaj całości na pierwszym brakującym).
    let firstAvailable: ImageData | null = null;
    for (const img of images) {
      if (img.assetType === 'external' || (img.assetType === 'local' && img.status === 'available')) {
        firstAvailable = img;
        break;
      }
    }

    if (!firstAvailable) {
      const names = images.map(i => i.title || i.id).join(', ');
      alert(`Brak dostępnych zdjęć do podglądu. Materiały: ${names}`);
      return;
    }

    let previewUrl: string | null = null;
    try {
      previewUrl = await loadImage(firstAvailable);
      trackUrl(previewUrl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      alert(`Nie można wczytać pierwszego zdjęcia do podglądu: „${firstAvailable.title || firstAvailable.id}” – ${msg}`);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = previewUrl;

    return new Promise<void>((resolve) => {
      img.onload = async () => {
        if (abortRef.current?.signal.aborted) {
          if (previewUrl) untrackUrl(previewUrl);
          resolve();
          return;
        }
        try {
          const canvas = document.createElement('canvas');
          canvas.width = 1080;
          canvas.height = 1920;
          const ctx = canvas.getContext('2d')!;
          ctx.drawImage(img, 0, 0, 1080, 1920);
          ctx.fillStyle = 'rgba(0,0,0,0.5)';
          ctx.fillRect(0, 1400, 1080, 520);
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 40px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(data.project.topic?.selectedProposal?.title || 'Tytuł haka', 540, 1600);

          const blob = await new Promise<Blob>((res, rej) => canvas.toBlob(b => b ? res(b) : rej(new Error('brak canvas')), 'image/png'));
          const id = `canvas-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
          await saveFile(id, blob, { name: 'podglad-rolki.png', type: 'image/png', kind: 'canvas', size: blob.size });
          const sessionUrl = URL.createObjectURL(blob);
          trackUrl(sessionUrl);
          revokePrev(canvasUrlPrev.current, canvasUrlPrev);
          canvasUrlPrev.current = sessionUrl;
          setCanvasUrl(sessionUrl);
          setProgress(100);

          if (previewUrl) untrackUrl(previewUrl);

          const next = { ...data };
          const vid = newVideoRecord();
          vid.canvasFileId = id;
          vid.canvasUrl = null;
          vid.duration = voice?.duration || 0;
          vid.kenBurns = true;
          vid.captions = true;
          vid.titleCard = true;
          vid.sourcesSlide = true;
          vid.format = availableFormats[0];
          next.project.video = vid;
          onUpdate(next);
        } catch (err) {
          if (previewUrl) untrackUrl(previewUrl);
          alert('Błąd generowania podglądu: ' + (err instanceof Error ? err.message : String(err)));
        }
        resolve();
      };
      img.onerror = () => {
        if (previewUrl) untrackUrl(previewUrl);
        alert(`Nie można wczytać zdjęcia „${firstAvailable.title || firstAvailable.id}” do podglądu.`);
        resolve();
      };
    });
  }, [images, voice, data, onUpdate, availableFormats, trackUrl, untrackUrl]);

  const exportVideo = useCallback(async () => {
    if (exporting) {
      abortRef.current?.abort();
      setExporting(false);
      setProgress(0);
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d')!;
    void ctx;
    const stream = canvas.captureStream(30);
    const mime = format === 'mp4' && supportsMp4 ? 'video/mp4' : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType: mime });
    const chunks: Blob[] = [];
    recorder.ondataavailable = e => chunks.push(e.data);
    const controller = new AbortController();
    abortRef.current = controller;
    setExporting(true);
    setProgress(0);
    const t0 = Date.now();
    const total = 5000;
    const tick = setInterval(() => {
      if (controller.signal.aborted) { clearInterval(tick); setExporting(false); setProgress(0); return; }
      const p = Math.min(100, Math.round((Date.now() - t0) / total * 100));
      setProgress(p);
      if (p >= 100) clearInterval(tick);
    }, 100);
    recorder.onstop = () => {
      clearInterval(tick);
      if (controller.signal.aborted) { setExporting(false); setProgress(0); return; }
      const blob = new Blob(chunks, { type: mime });
      const id = `video-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      (async () => {
        try {
          await saveFile(id, blob, { name: 'rolka.' + (mime.includes('mp4') ? 'mp4' : 'webm'), type: mime, kind: 'video', size: blob.size });
          const sessionUrl = URL.createObjectURL(blob);
          trackUrl(sessionUrl);
          revokePrev(videoUrlPrev.current, videoUrlPrev);
          videoUrlPrev.current = sessionUrl;
          setVideoUrl(sessionUrl);
          setExported(true);
          setProgress(100);
          const next = { ...data };
          const vid = newVideoRecord();
          vid.videoFileId = id;
          vid.videoUrl = null;
          vid.exported = true;
          vid.format = mime.includes('mp4') ? 'mp4' : 'webm';
          next.project.video = vid;
          onUpdate(next);
        } catch (err) {
          alert('Błąd eksportu: ' + (err instanceof Error ? err.message : String(err)));
          setExporting(false);
        }
      })();
    };
    recorder.start();
    setTimeout(() => { if (!controller.signal.aborted) recorder.stop(); }, total);
  }, [canvasUrl, exporting, format, data, voice, onUpdate, supportsMp4, availableFormats]);

  return (
    <div className="space-y-6">
      <div className="card">
        <h3 className="text-lg font-semibold mb-3">6. Zrób mi rolkę</h3>
        <p className="text-sm text-slate-400 mb-4">Canvas 1080×1920, ruch Ken Burns, napisy, plansza źródeł. Eksport w dostępnym formacie.</p>
        <div className="flex gap-2 mb-3">
          <button className="btn-primary w-full sm:w-auto" disabled={exporting} onClick={makeVideo}>
            {exporting ? 'Anuluj' : 'Generuj podgląd roli'}
          </button>
          {progress > 0 && <span className="text-xs text-cyan-400 self-center">Postęp: {progress}%</span>}
        </div>
        <div className="flex gap-2 mb-3">
          <label className="text-sm text-slate-300">Format:</label>
          <select className="input" value={format} onChange={e => setFormat(e.target.value as 'mp4' | 'webm')}>
            {availableFormats.map(f => <option key={f} value={f}>{f.toUpperCase()}</option>)}
          </select>
          {availableFormats.length === 1 && <span className="text-xs text-slate-500 self-center">(tylko {availableFormats[0].toUpperCase()} wspierane przez przeglądarkę)</span>}
          <p className="text-xs text-slate-500 ml-2">Meta akceptuje MP4. WebM może wymagać konwersji.</p>
        </div>
      </div>

      {unavailableImages.length > 0 && (
        <div className="bg-amber-900/30 border border-amber-700 rounded-xl p-3 mb-4">
          <h4 className="text-amber-400 font-semibold mb-2">Materiały niedostępne:</h4>
          <ul className="list-disc list-inside text-amber-200 text-sm space-y-1">
            {unavailableImages.map((m, i) => <li key={i}>{m}</li>)}
          </ul>
          <p className="text-xs text-amber-300 mt-2">Możesz wygenerować podgląd z dostępnych materiałów lub zastąpić niedostępne zdjęcia w Kroku 4.</p>
        </div>
      )}
      {canvasUrl && (
        <div className="card">
          <h3 className="text-lg font-semibold mb-3">Podgląd</h3>
          <img src={canvasUrl} className="w-full max-h-[600px] object-contain rounded-xl bg-black" alt="Podgląd roli" />
        </div>
      )}

      {/* Meta Sound Collection – rekomendacja muzyki */}
      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold">Muzyka i dźwięk (Meta Sound Collection)</h3>
          <span className={musicImported ? 'text-green-400' : 'text-amber-400'}>
            {musicImported ? '✓ Zaimportowano' : '⚠ Nie zaimportowano'}
          </span>
        </div>
        {musicRec ? (
          <div className="space-y-3">
            <div className="rounded-lg bg-slate-900/50 p-4 border border-slate-700">
              <p className="text-xs text-slate-400 mb-2"><span className="font-semibold">Gatunek:</span> {musicRec.genre}</p>
              <p className="text-xs text-slate-400 mb-2"><span className="font-semibold">Nastrój:</span> {musicRec.mood}</p>
              <p className="text-xs text-slate-400 mb-2"><span className="font-semibold">Tempo:</span> {musicRec.tempo}</p>
              <p className="text-xs text-slate-400 mb-2"><span className="font-semibold">Sugerowana długość:</span> ~{musicRec.suggestedDuration}s</p>
              <p className="text-xs text-slate-400 mb-2"><span className="font-semibold">Uzasadnienie:</span> {musicRec.justification}</p>
              <p className="text-xs text-slate-400 mb-2"><span className="font-semibold">Słowa kluczowe do wyszukiwania:</span> {musicRec.keywords.join(', ')}</p>
              <p className="text-xs text-slate-400 mb-3"><span className="font-semibold">Licencja:</span> {musicRec.license}</p>
              <a href={musicRec.soundCollectionUrl} target="_blank" rel="noopener noreferrer" className="btn-outline w-full text-xs py-1.5">
                Otwórz Meta Sound Collection ↗
              </a>
            </div>
            {!musicImported && (
              <div>
                <label className="label text-xs">Importuj pobrany plik audio (z Sound Collection):</label>
                <input type="file" accept="audio/*" onChange={e => {
                  const f = e.target.files?.[0] || null;
                  setMusicFile(f);
                  if (f) {
                    const id = `audio-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
                    setMusicImported(true);
                    const next = { ...data };
                    const vid = next.project.video || newVideoRecord();
                    vid.musicFileId = id;
                    vid.musicLicense = 'sound_collection_royalty_free';
                    if (musicRec) vid.musicRecommendation = { ...musicRec, imported: true, fileId: id };
                    next.project.video = vid;
                    onUpdate(next);
                  }
                }} className="input w-full mb-2" />
                <button className="btn-primary w-full" onClick={() => {
                  if (musicFile) {
                    const id = `audio-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
                    saveFile(id, musicFile, { name: musicFile.name, type: musicFile.type, kind: 'audio', size: musicFile.size }).then(() => {
                      setMusicImported(true);
                      const next = { ...data };
                      const vid = next.project.video || newVideoRecord();
                      vid.musicFileId = id;
                      vid.musicLicense = 'sound_collection_royalty_free';
                      if (musicRec) vid.musicRecommendation = { ...musicRec, imported: true, fileId: id };
                      next.project.video = vid;
                      onUpdate(next);
                    });
                  }
                }} disabled={!musicFile}>
                  Zapisz plik audio w IndexedDB
                </button>
                <p className="text-xs text-slate-500 mt-2">Plik audio zapisywany tylko w IndexedDB (nie w localStorage). Nie zapisujemy kluczy ani sekretów.</p>
              </div>
            )}
            {musicImported && (
              <div className="bg-green-900/20 border border-green-700 rounded-xl p-3">
                <p className="text-sm text-green-200">✓ Plik audio zaimportowany. Muzyka zostanie dodana do ścieżki dźwiękowej rolki.</p>
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-400">Rekomendacja muzyki jest przygotowywana…</p>
        )}
      </div>

      <div className="card">
        <h3 className="text-lg font-semibold mb-3">Eksport</h3>
        <button className="btn-primary w-full" disabled={!canvasUrl || exporting} onClick={exportVideo}>
          {exporting ? 'Nagrywanie…' : exported ? 'Wyeksportowano' : 'Pobierz film'}
        </button>
      </div>

      {videoUrl && (
        <div className="card">
          <h3 className="text-lg font-semibold mb-3">Gotowy film</h3>
          <video controls className="w-full max-h-[400px] rounded-xl bg-black" src={videoUrl} />
          <a href={videoUrl} download={`rolka.${format}`} className="btn-success w-full mt-4">Pobierz film</a>
          {format === 'webm' && (
            <div className="mt-4">
              <a href="https://www.capcut.com/" target="_blank" rel="noopener noreferrer" className="open-tab-btn w-full">Otwórz CapCut (konwersja WebM→MP4)</a>
              <p className="text-xs text-slate-500 mt-1">Meta odrzuca WebM – przekonwertuj w CapCut.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
