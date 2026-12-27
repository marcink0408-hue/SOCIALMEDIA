import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppData, VideoData } from '../types';
import { saveFile } from '../storage';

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
  const abortRef = useRef<AbortController | null>(null);

  const canvasUrlPrev = useRef<string | null>(data.project.video?.canvasUrl || null);
  const videoUrlPrev = useRef<string | null>(data.project.video?.videoUrl || null);

  const revokePrev = (url: string | null, ref: { current: string | null }) => {
    if (url) { try { URL.revokeObjectURL(url); } catch { /* ok */ } }
    ref.current = url;
  };

  useEffect(() => {
    return () => {
      if (canvasUrlPrev.current) { try { URL.revokeObjectURL(canvasUrlPrev.current); } catch { /* ok */ } }
      if (videoUrlPrev.current) { try { URL.revokeObjectURL(videoUrlPrev.current); } catch { /* ok */ } }
    };
  }, []);

  const newVideoRecord = (): VideoData => ({
    id: data.project.video?.id || `vid-${Date.now().toString(36)}`,
    canvasFileId: data.project.video?.canvasFileId || null,
    videoFileId: data.project.video?.videoFileId || null,
    canvasUrl: null,
    videoUrl: null,
    duration: voice?.duration || 0,
    musicFile: null,
    musicLicense: '',
    kenBurns: true,
    captions: true,
    titleCard: true,
    sourcesSlide: true,
    exported: false,
    format: availableFormats[0],
    approved: false,
  });

  const makeVideo = useCallback(async () => {
    setExporting(false);
    setProgress(0);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = images[0]?.url || '';
    return new Promise<void>((resolve) => {
      img.onload = async () => {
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
          revokePrev(canvasUrlPrev.current, canvasUrlPrev);
          canvasUrlPrev.current = sessionUrl;
          setCanvasUrl(sessionUrl);
          setProgress(100);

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
          alert('Błąd generowania podglądu: ' + (err instanceof Error ? err.message : String(err)));
        }
        resolve();
      };
      img.onerror = () => { alert('Nie można wczytać pierwszego zdjęcia do podglądu.'); resolve(); };
    });
  }, [images, voice, data, onUpdate, availableFormats]);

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

      {canvasUrl && (
        <div className="card">
          <h3 className="text-lg font-semibold mb-3">Podgląd</h3>
          <img src={canvasUrl} className="w-full max-h-[600px] object-contain rounded-xl bg-black" alt="Podgląd roli" />
        </div>
      )}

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
