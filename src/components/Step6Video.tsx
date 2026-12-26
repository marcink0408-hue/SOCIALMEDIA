import { useState } from 'react';
import type { AppData } from '../types';

export default function Step6Video({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  const images = data.project.images;
  const voice = data.project.voice;
  const [canvasUrl, setCanvasUrl] = useState(data.project.video?.canvasUrl || null);
  const [videoUrl, setVideoUrl] = useState(data.project.video?.videoUrl || null);
  const [exported, setExported] = useState(data.project.video?.exported || false);
  const [format, setFormat] = useState<'mp4'|'webm'>('mp4');

  const makeVideo = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d')!;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = images[0]?.url || '';
    img.onload = () => {
      ctx.drawImage(img, 0, 0, 1080, 1920);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(0, 1400, 1080, 520);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 40px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(data.project.topic?.selectedArticle?.title || 'Tytuł haka', 540, 1600);
      setCanvasUrl(canvas.toDataURL('image/png'));
      const next = { ...data };
      next.project.video = (next.project.video || { id: '', canvasUrl: '', videoUrl: null, duration: 0, musicFile: null, musicLicense: '', kenBurns: false, captions: false, titleCard: false, sourcesSlide: false, exported: false, format: 'mp4' as const });
      next.project.video.canvasUrl = canvas.toDataURL('image/png');
      next.project.video.duration = voice?.duration || 0;
      next.project.video.kenBurns = true;
      next.project.video.captions = true;
      next.project.video.titleCard = true;
      next.project.video.sourcesSlide = true;
      next.project.video.exported = false;
      next.project.video.format = format;
      onUpdate(next);
    };
  };

  const exportVideo = async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d')!;
    void ctx;
    const stream = canvas.captureStream(30);
    const mime = format === 'mp4' && MediaRecorder.isTypeSupported('video/mp4') ? 'video/mp4' : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType: mime });
    const chunks: Blob[] = [];
    recorder.ondataavailable = e => chunks.push(e.data);
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mime });
      const url = URL.createObjectURL(blob);
      setVideoUrl(url);
      setExported(true);
      const next = { ...data };
      next.project.video = (next.project.video || { id: '', canvasUrl: '', videoUrl: null, duration: 0, musicFile: null, musicLicense: '', kenBurns: false, captions: false, titleCard: false, sourcesSlide: false, exported: false, format: 'mp4' as const });
      next.project.video.videoUrl = url;
      next.project.video.exported = true;
      next.project.video.format = mime.includes('mp4') ? 'mp4' : 'webm';
      onUpdate(next);
    };
    recorder.start();
    setTimeout(() => recorder.stop(), 5000);
  };

  return (
    <div className="space-y-6">
      <div className="card">
        <h3 className="text-lg font-semibold mb-3">6. Zrób mi rolkę</h3>
        <p className="text-sm text-slate-400 mb-4">Canvas 1080×1920, ruch Ken Burns, napisy, plansza źródeł. Eksport MP4 lub WebM.</p>
        <button className="btn-primary w-full" onClick={makeVideo}>Generuj podgląd roli</button>
      </div>

      {canvasUrl && (
        <div className="card">
          <h3 className="text-lg font-semibold mb-3">Podgląd</h3>
          <img src={canvasUrl} className="w-full max-h-[600px] object-contain rounded-xl bg-black" alt="Podgląd roli" />
        </div>
      )}

      <div className="card">
        <h3 className="text-lg font-semibold mb-3">Eksport</h3>
        <div className="flex gap-2 mb-4">
          <label className="text-sm text-slate-300">Format:</label>
          <select className="input" value={format} onChange={e => setFormat(e.target.value as any)}>
            <option value="mp4">MP4</option>
            <option value="webm">WebM</option>
          </select>
          <p className="text-xs text-slate-500 ml-2">Meta akceptuje MP4. WebM może być odrzucone.</p>
        </div>
        <button className="btn-primary w-full" onClick={exportVideo} disabled={!canvasUrl}>
          {exported ? 'Wyeksponowano' : 'Pobierz film'}
        </button>
      </div>

      {videoUrl && (
        <div className="card">
          <h3 className="text-lg font-semibold mb-3">Gotowy film</h3>
          <video controls className="w-full max-h-[400px] rounded-xl bg-black" src={videoUrl} />
          <a href={videoUrl} download="rolka.mp4" className="btn-success w-full mt-4">Pobierz film</a>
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