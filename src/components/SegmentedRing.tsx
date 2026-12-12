import React from 'react';

interface Props {
  progress: number; // 0..100
  label: string;
  sublabel?: string;
}

export const SegmentedRing: React.FC<Props> = ({ progress, label, sublabel }) => {
  const segments = 24;
  const filled = Math.round((Math.min(100, Math.max(0, progress)) / 100) * segments);
  const cx = 64;
  const cy = 64;
  const r = 50;

  return (
    <div className="relative w-32 h-32 flex items-center justify-center shrink-0">
      <svg viewBox="0 0 128 128" className="w-full h-full -rotate-90">
        {Array.from({ length: segments }).map((_, i) => {
          const angle = (i / segments) * 2 * Math.PI;
          const x1 = cx + (r - 8) * Math.cos(angle);
          const y1 = cy + (r - 8) * Math.sin(angle);
          const x2 = cx + r * Math.cos(angle);
          const y2 = cy + r * Math.sin(angle);
          const active = i < filled;
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={active ? '#009966' : '#444444'}
              strokeWidth="4"
              strokeLinecap="round"
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-lg font-bold text-[#009966]">{label}</span>
        {sublabel && <span className="text-[11px] text-neutral-400">{sublabel}</span>}
      </div>
    </div>
  );
};
