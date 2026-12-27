import { useCurrentFrame, Easing } from 'remotion';

interface CounterProps {
  target: number;
  startFrame: number;
  durationFrames: number;
  label?: string;
  suffix?: string;
  prefix?: string;
  decimalPlaces?: number;
}

export function Counter({ target, startFrame, durationFrames, label, suffix = '', prefix = '', decimalPlaces = 0 }: CounterProps) {
  const frame = useCurrentFrame();
  const progress = Math.max(0, Math.min(1, (frame - startFrame) / durationFrames));
  const eased = Easing.out(Cubic)(progress);
  const value = target * eased;
  const showLabel = frame >= startFrame;

  const formatted = value.toLocaleString('pl-PL', {
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces,
    useGrouping: true
  });

  return (
    <div
      style={{
        opacity: showLabel ? 1 : 0,
        transition: 'opacity 0.2s ease',
        fontSize: 56,
        fontWeight: 800,
        letterSpacing: '-1px',
        lineHeight: 1.1,
        color: '#ffffff',
        textShadow: '0 2px 12px rgba(0,0,0,0.45)'
      }}
    >
      {prefix}{formatted}{suffix}
      {label && (
        <div
          style={{
            fontSize: 18,
            fontWeight: 500,
            opacity: 0.85,
            marginTop: 6,
            color: '#e5e7eb',
            textShadow: '0 1px 6px rgba(0,0,0,0.4)'
          }}
        >
          {label}
        </div>
      )}
    </div>
  );
}

function Cubic(t: number): number {
  return t * t * t;
}
