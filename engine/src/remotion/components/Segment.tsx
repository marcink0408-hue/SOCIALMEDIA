import { BarChart } from './BarChart';

const BG_COLORS = [
  '#0f172a', '#1e293b', '#0f172a', '#1e1b4b', '#0f172a', '#1e293b', '#0f1b2d', '#1e1b4b'
];

const colors = ['#22d3ee', '#f472b6', '#a78bfa', '#fbbf24', '#34d399'];

interface SegmentProps {
  text: string;
  valueKeys: Record<string, string>;
  results: unknown[];
  startFrame: number;
  durationFrames: number;
  segmentIndex: number;
  maxBarValue: number;
}

export function Segment({ text, valueKeys, results, startFrame, durationFrames, segmentIndex, maxBarValue }: SegmentProps) {
  const bg = BG_COLORS[segmentIndex % BG_COLORS.length];

  const barItems: Array<{ value: number; label: string; color: string }> = [];
  if (Array.isArray(results) && results.length > 0) {
    const first = results[0] as Record<string, unknown>;
    for (const [key, val] of Object.entries(first)) {
      if (typeof val === 'number') {
        barItems.push({ value: val, label: key, color: colors[barItems.length % colors.length] });
      }
    }
  }

  return (
    <div
      style={{
        position: 'relative',
        width: 1080,
        height: 1920,
        background: bg,
        overflow: 'hidden'
      }}
    >
      {segmentIndex === 0 && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: 1080,
            height: 6,
            background: '#22d3ee'
          }}
        />
      )}

      <div
        style={{
          position: 'absolute',
          top: 260,
          left: 90,
          right: 90,
          fontSize: 44,
          fontWeight: 800,
          lineHeight: 1.25,
          color: '#ffffff',
          textAlign: 'center',
          textShadow: '0 3px 14px rgba(0,0,0,0.55)',
          maxHeight: 1100,
          overflow: 'hidden'
        }}
      >
        {text}
      </div>

      {Object.keys(valueKeys).length > 0 && barItems.length > 0 && (
        <div
          style={{
            position: 'absolute',
            bottom: 340,
            left: 60,
            right: 60,
            height: 220,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between'
          }}
        >
          {barItems.map((item, i) => (
            <BarChart
              key={i}
              value={item.value}
              maxValue={maxBarValue}
              label={item.label}
              startFrame={startFrame}
              durationFrames={durationFrames}
              color={item.color}
              index={i}
              total={barItems.length}
            />
          ))}
        </div>
      )}

      {Object.keys(valueKeys).length > 0 && (
        <div
          style={{
            position: 'absolute',
            top: 520,
            left: 90,
            right: 90,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          {Object.entries(valueKeys).map(([key, val]) => (
            <div key={key} style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 17, color: '#94a3b8', marginBottom: 4, textShadow: '0 1px 4px rgba(0,0,0,0.5)' }}>
                {key.replace(/_/g, ' ')}
              </div>
              <div style={{ fontSize: 42, fontWeight: 800, color: '#22d3ee', textShadow: '0 2px 10px rgba(0,0,0,0.5)' }}>
                {val}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
