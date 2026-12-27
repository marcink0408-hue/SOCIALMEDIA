import { useState } from 'react';
import type { AppData } from '../types';

export default function Step5Voice({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  const scenario = data.project.scenario;
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState(data.project.voice?.audioUrl || null);
  const [duration, setDuration] = useState(data.project.voice?.duration || 0);

  const startRecord = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      mediaRecorder.ondataavailable = e => chunks.push(e.data);
      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        setDuration(Math.round(blob.size / 1000));
        const next = { ...data };
        next.project.voice = { id: Date.now().toString(), method: 'record', audioUrl: url, duration, text: scenario?.aiResponse || '', file: null, model: '' };
        onUpdate(next);
        stream.getTracks().forEach(t => t.stop());
      };
      mediaRecorder.start();
      setRecording(true);
      setTimeout(() => mediaRecorder.stop(), 60000);
    } catch { alert('Brak dostępu do mikrofonu.'); }
  };

  return (
    <div className="space-y-6">
      <div className="card">
        <h3 className="text-lg font-semibold mb-3">5. Głos do roli</h3>
        <p className="text-sm text-slate-400 mb-4">Nagraj się lub użyj ElevenLabs. Tekst scenariusza jest dostępny jako prompter.</p>
        {scenario?.aiResponse && (
          <div className="bg-slate-900 border border-slate-700 rounded-xl p-4 mb-4 max-h-64 overflow-y-auto">
            {scenario.aiResponse}
          </div>
        )}
        <div className="flex gap-2">
          <button className="btn-primary px-6 flex-1" onClick={startRecord} disabled={recording}>
            {recording ? 'Nagrywanie… (60s max)' : 'Nagraj się'}
          </button>
          <a href="https://elevenlabs.io/app/speech-synthesis/text-to-speech" target="_blank" rel="noopener noreferrer" className="open-tab-btn flex-1">Otwórz ElevenLabs</a>
        </div>
      </div>

      {audioUrl && (
        <div className="card">
          <h3 className="text-lg font-semibold mb-3">Nagranie</h3>
          <audio controls className="w-full" src={audioUrl} />
          <p className="text-sm text-slate-400 mt-2">Czas: {duration}s</p>
          <p className="text-xs text-slate-500">Po pobraniu MP3 z ElevenLabs, wrzuć plik tutaj (w pełnej wersji aplikacji).</p>
        </div>
      )}
    </div>
  );
}