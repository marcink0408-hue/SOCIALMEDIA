'use client';

import { useEffect, useRef, useState } from 'react';

interface VideoCanvasProps {
  images: Array<{ id: string; url: string; title: string; author: string; license: string }>;
  audioUrl: string | null;
  duration: number;
  onVideoReady: (url: string) => void;
}

export default function VideoCanvas({ images, audioUrl, duration, onVideoReady }: VideoCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [recording, setRecording] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const prevVideoUrlRef = useRef<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d')!;

    let audioBuffer: AudioBuffer | null = null;
    let animationId: number | null = null;
    let mediaRecorder: MediaRecorder | null = null;
    let recordedChunks: Blob[] = [];
    let stream: MediaStream | null = null;

    // Load audio
    const loadAudio = async () => {
      if (!audioUrl) return;
      const res = await fetch(audioUrl);
      const arrayBuffer = await res.arrayBuffer();
      const ac = new AudioContext();
      audioBuffer = await ac.decodeAudioData(arrayBuffer);
    };
    loadAudio();

    // Draw one image with Ken Burns effect
    const drawImageCover = (img: HTMLImageElement, t: number, total: number) => {
      const { width: iw, height: ih } = img;
      const cw = 1080, ch = 1920;
      const scale = Math.max(cw / iw, ch / ih);
      const sw = iw * scale, sh = ih * scale;
      const progress = t / total;
      const z = 1 + 0.1 * progress;
      const dx = (cw - sw * z) / 2;
      const dy = (ch - sh * z) / 2;
      ctx.drawImage(img, dx, dy, sw * z, sh * z);
    };

    const startRender = async () => {
      try {
        stream = canvas.captureStream(30);
        const ac = new AudioContext();
        if (audioBuffer) {
          const src = ac.createBufferSource();
          src.buffer = audioBuffer;
          src.connect(ac.destination);
          const dest = ac.createMediaStreamDestination();
          src.connect(dest);
          (stream as any).addTrack?.(dest.stream.getAudioTracks()[0]);
        }

        const mimeType = MediaRecorder.isTypeSupported('video/mp4') ? 'video/mp4' : 'video/webm';
        mediaRecorder = new MediaRecorder(stream, { mimeType });
        mediaRecorder.ondataavailable = (e) => { if (e.data.size) recordedChunks.push(e.data); };
        mediaRecorder.onstop = async () => {
          const blob = new Blob(recordedChunks, { type: mimeType });
          const url = URL.createObjectURL(blob);
          if (prevVideoUrlRef.current) { try { URL.revokeObjectURL(prevVideoUrlRef.current); } catch { /* ok */ } }
          prevVideoUrlRef.current = url;
          setVideoUrl(url);
          onVideoReady(url);
          setRecording(false);
        };

        mediaRecorder.start();
        setRecording(true);

        const totalTime = duration + 3;
        const start = performance.now();

        const animate = () => {
          const now = performance.now();
          const t = (now - start) / 1000;
          ctx.fillStyle = '#000';
          ctx.fillRect(0, 0, 1080, 1920);

          if (t < totalTime && images.length > 0) {
            const idx = Math.floor((t / totalTime) * images.length);
            const imgIdx = Math.min(idx, images.length - 1);
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.src = images[imgIdx].url;
            img.onload = () => drawImageCover(img, t, totalTime);
          }

          if (t < totalTime) {
            animationId = requestAnimationFrame(animate);
          } else {
            mediaRecorder!.stop();
            if (animationId) cancelAnimationFrame(animationId);
          }
        };

        animationId = requestAnimationFrame(animate);
      } catch (e: any) {
        setError(e.message || 'Błąd renderowania');
      }
    };

    startRender();

    return () => {
      if (animationId) cancelAnimationFrame(animationId);
      if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
      if (stream) stream.getTracks().forEach(t => t.stop());
      if (prevVideoUrlRef.current) { try { URL.revokeObjectURL(prevVideoUrlRef.current); } catch { /* ok */ } }
      if (videoUrl) { try { URL.revokeObjectURL(videoUrl); } catch { /* ok */ } }
    };
  }, [images, audioUrl, duration, onVideoReady]);

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h3 className="text-lg font-semibold mb-2">Podgląd filmu</h3>
      <div className="relative w-full max-w-xs mx-auto aspect-[9/16] bg-black mb-4">
        <canvas ref={canvasRef} className="w-full h-full" />
        <video ref={videoRef} className="absolute inset-0 w-full h-full hidden" />
        {recording && <div className="absolute top-2 right-2 bg-red-500 text-white px-2 py-1 rounded text-xs">Nagrywanie…</div>}
      </div>
      {videoUrl && (
        <div className="mb-4">
          <video controls className="w-full max-w-xs mx-auto" src={videoUrl} />
        </div>
      )}
      {error && <p className="text-red-600 text-sm">{error}</p>}
    </div>
  );
}