import { useState } from 'react';

export interface OpenTabButtonProps {
  label: string;
  url: string;
  copyText: string;
  instructionTitle: string;
  instructionBody: string;
  className?: string;
}

export default function OpenTabButton({
  label,
  url,
  copyText,
  instructionTitle,
  instructionBody,
  className,
}: OpenTabButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleOpen = async () => {
    try {
      await navigator.clipboard.writeText(copyText);
    } catch {
      // fallback: nie udało się skopiować, nadal otwieramy kartę
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    window.open(url, '_blank');
  };

  return (
    <div className="space-y-2">
      <button
        onClick={handleOpen}
        className={`open-tab-btn w-full ${className || ''}`}
      >
        {copied ? 'Skopiowano i otwarto' : label}
      </button>
      <div className="bg-slate-900/50 border border-slate-700 rounded-xl p-4 text-sm">
        <h4 className="text-cyan-400 font-semibold mb-2">Co tam zrobić i co tu wkleić:</h4>
        <p className="text-slate-300 mb-2">{instructionTitle}</p>
        <p className="text-slate-400 text-sm">{instructionBody}</p>
        <div className="mt-3 pt-3 border-t border-slate-700/50">
          <p className="text-xs font-bold text-slate-500 mb-1">Skopiowany tekst do schowka:</p>
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-slate-400 font-mono break-all">
            {copyText}
          </div>
        </div>
      </div>
    </div>
  );
}