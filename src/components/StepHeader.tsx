export interface StepHeaderProps {
  stepNumber: number;
  totalSteps: number;
  title: string;
  instruction: string;
  example?: string;
  helpTitle?: string;
  helpBody?: string;
}

export default function StepHeader({
  stepNumber,
  totalSteps,
  title,
  instruction,
  example,
  helpTitle = 'Nie działa?',
  helpBody,
}: StepHeaderProps) {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="step-badge">{stepNumber}</span>
          <span className="text-xs text-slate-400 font-medium">Krok {stepNumber} z {totalSteps}</span>
        </div>
        <h2 className="text-xl font-bold text-white">{title}</h2>
      </div>

      <div className="bg-slate-900/50 border border-slate-700 rounded-xl p-5">
        <p className="text-sm font-semibold text-cyan-400 mb-2">Instrukcja:</p>
        <p className="text-sm text-slate-300">{instruction}</p>
      </div>

      {example && (
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
          <p className="text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider">Przykład:</p>
          <div className="bg-slate-900 border border-slate-700 rounded-lg p-3 text-xs text-slate-400 font-mono break-all">
            {example}
          </div>
        </div>
      )}

      {helpBody && (
        <div className="bg-amber-900/20 border border-amber-700/50 rounded-xl p-4">
          <div className="flex items-start gap-2 mb-2">
            <span className="text-amber-400 font-bold text-xs">?</span>
            <p className="text-sm font-semibold text-amber-300">{helpTitle}</p>
          </div>
          <p className="text-sm text-amber-200">{helpBody}</p>
        </div>
      )}
    </div>
  );
}