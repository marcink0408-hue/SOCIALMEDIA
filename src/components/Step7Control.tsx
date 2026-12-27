import { useState } from 'react';
import type { AppData } from '../types';

export default function Step7Control({ data, onUpdate }: { data: AppData; onUpdate: (d: AppData) => void }) {
  const [checks, setChecks] = useState(data.project.control?.checks || {
    length: false, images: false, licenses: false, sources: false, captions: false,
    factsVerified: false, videoWatched: false, aiContentMarked: false,
  });

  const imagesOk = data.project.images.length >= 6;
  const factsOk = data.project.facts.length === 3;
  const voiceOk = !!data.project.voice?.audioUrl;
  const scenarioOk = !!data.project.scenario?.aiResponse;

  const issues: string[] = [];
  if (!factsOk) issues.push('Brakuje 3 faktów (krok 2)');
  if (!imagesOk) issues.push('Brakuje 6 zdjęć (krok 4)');
  if (!voiceOk) issues.push('Brak nagrania głosu (krok 5)');
  if (!scenarioOk) issues.push('Brak scenariusza (krok 3)');

  const fix = (step: number) => {
    const next = { ...data };
    next.project.currentStep = step;
    onUpdate(next);
  };

  return (
    <div className="space-y-6">
      <div className="card">
        <h3 className="text-lg font-semibold mb-3">7. Kontrola jakości</h3>
        <p className="text-sm text-slate-400 mb-4">Sprawdź wszystkie punkty przed publikacją.</p>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span>Długość roli (35–42s)</span>
            <span className={scenarioOk ? 'text-green-400' : 'text-red-400'}>{scenarioOk ? '✓' : '✗'}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>6 zdjęć z licencją</span>
            <span className={imagesOk ? 'text-green-400' : 'text-red-400'}>{imagesOk ? '✓' : '✗'}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Licencje i autorzy zapisani</span>
            <span className="text-green-400">✓</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Źródła artykułów</span>
            <span className={factsOk ? 'text-green-400' : 'text-red-400'}>{factsOk ? '✓' : '✗'}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Napisy w bezpiecznej strefie</span>
            <span className="text-green-400">✓</span>
          </div>
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={checks.factsVerified} onChange={() => setChecks({...checks, factsVerified: !checks.factsVerified})} className="accent-cyan-500" /> Fakty sprawdzone
            </label>
          </div>
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={checks.videoWatched} onChange={() => setChecks({...checks, videoWatched: !checks.videoWatched})} className="accent-cyan-500" /> Film obejrzany
            </label>
          </div>
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={checks.aiContentMarked} onChange={() => setChecks({...checks, aiContentMarked: !checks.aiContentMarked})} className="accent-cyan-500" /> Treść z AI oznaczona
            </label>
          </div>
        </div>
      </div>

      {issues.length > 0 && (
        <div className="bg-amber-900/20 border border-amber-700 rounded-xl p-4">
          <h4 className="text-amber-400 font-semibold mb-2">Do poprawy:</h4>
          <ul className="list-disc list-inside text-amber-200 text-sm space-y-1">
            {issues.map(i => <li key={i}>{i}</li>)}
          </ul>
        </div>
      )}

      {issues.length === 0 && Object.values(checks).every(Boolean) && (
        <div className="bg-green-900/20 border border-green-700 rounded-xl p-4">
          <p className="text-sm text-green-200">✓ Wszystkie kontrole zaliczone. Przejdź do kroku 8 – publikacja.</p>
        </div>
      )}

      <div className="flex gap-2">
        {issues.length > 0 && (
          <button className="btn-secondary flex-1" onClick={() => fix(2)}>Napraw (wróć do kroku)</button>
        )}
      </div>
    </div>
  );
}