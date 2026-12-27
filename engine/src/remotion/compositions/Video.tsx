import { Sequence, Audio, useVideoConfig } from 'remotion';
import { Segment } from '../components/Segment';

interface SegmentInput {
  text: string;
  valueKeys: Record<string, string>;
  results: unknown[];
  durationSec: number;
}

interface VideoProps {
  segments: SegmentInput[];
  totalDurationSec: number;
  musicFile?: string;
}

const WIDTH = 1080;
const HEIGHT = 1920;
const FPS = 30;

export function Video({ segments, totalDurationSec, musicFile }: VideoProps) {
  const { fps } = useVideoConfig();

  const totalFrames = Math.ceil((totalDurationSec || 0) * fps);

  let maxBarValue = 1;
  for (const seg of segments) {
    for (const r of seg.results) {
      const obj = r as Record<string, unknown>;
      for (const v of Object.values(obj)) {
        if (typeof v === 'number' && v > maxBarValue) maxBarValue = v;
      }
    }
  }

  let offset = 0;
  const segmentElements = segments.map((seg, i) => {
    const segFrames = Math.ceil(seg.durationSec * fps);
    const el = (
      <Segment
        key={i}
        text={seg.text}
        valueKeys={seg.valueKeys}
        results={seg.results}
        startFrame={offset}
        durationFrames={segFrames}
        segmentIndex={i}
        maxBarValue={maxBarValue}
      />
    );
    offset += segFrames;
    return el;
  });

  return (
    <Sequence durationInFrames={totalFrames}>
      {segmentElements}
      <div
        style={{
          position: 'absolute',
          bottom: 220,
          left: 90,
          right: 90,
          fontSize: 36,
          fontWeight: 800,
          lineHeight: 1.3,
          color: '#ffffff',
          textAlign: 'center',
          textShadow: '0 3px 14px rgba(0,0,0,0.55)'
        }}
      >
        Nie Przepłacaj – sprawdź, ile możesz odłożyć.
      </div>
      {musicFile && (
        <Audio src={musicFile} volume={0.15} />
      )}
    </Sequence>
  );
}

export const getVideoMeta = () => ({
  width: WIDTH,
  height: HEIGHT,
  fps: FPS,
  durationInFrames: Math.ceil(60 * FPS)
});
