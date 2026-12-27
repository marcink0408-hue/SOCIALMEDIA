import { useCurrentFrame, Easing } from 'remotion';

interface BarProps {
  value: number;
  maxValue: number;
  label: string;
  startFrame: number;
  durationFrames: number;
  color?: string;
  index: number;
  total: number;
}

function Cubic(t: number): number {
  return t * t * t;
}

export function BarChart({ value, maxValue, label, startFrame, durationFrames, color = '#22d3ee', index, total }: BarProps) {
  const frame = useCurrentFrame();
  const progress = Math.max(0, Math.min(1, (frame - startFrame) / durationFrames));
  const eased = Easing.out(Cubic)(progress);
  const easedHeight = ((value / maxValue) * 100) * eased;
  const gap = 18;
  const barWidth = (100 - gap * (total - 1)) / total;
  const x = index * (barWidth + gap);

  const show = frame >= startFrame;

  return (
    <div
      style={{
        position: 'absolute',
        left: `${x}%`,
        bottom: 120,
        width: `${barWidth}%`,
        opacity: show ? 1 : 0,
        transition: 'opacity 0.3s ease',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center'
      }}
    >
      <div
        style={{
          width: '100%',
          height: `${Math.max(0, easedHeight)}%`,
          background: color,
          borderRadius: '6px 6px 0 0',
          transition: 'height 0.6s ease',
          boxShadow: '0 4px 14px rgba(0,0,0,0.35)'
        }}
      />
      <div
        style={{
          marginTop: 8,
          fontSize: 16,
          fontWeight: 700,
          color: '#ffffff',
          textShadow: '0 1px 6px rgba(0,0,0,0.5)',
          textAlign: 'center',
          whiteSpace: 'nowrap'
        }}
      >
        {Math.round(value).toLocaleString('pl-PL')}
      </div>
      <div
        style={{
          fontSize: 13,
          color: '#e5e7eb',
          marginTop: 4,
          textAlign: 'center',
          textShadow: '0 1px 4px rgba(0,0,0,0.5)'
        }}
      >
        {label}
      </div>
    </div>
  );
}
