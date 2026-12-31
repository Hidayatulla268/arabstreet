import React from 'react';
import { FESTIVAL_PRESETS } from '../data/festivals';
import type { FestivalId } from '../types/store';

interface FestivalOverlayProps {
  festival: FestivalId;
  enabled: boolean;
}

const POSITIONS = [
  { left: '6%', delay: '0s', dur: '11s', size: '14px' },
  { left: '16%', delay: '2s', dur: '13s', size: '12px' },
  { left: '28%', delay: '1s', dur: '10s', size: '16px' },
  { left: '41%', delay: '3.5s', dur: '14s', size: '11px' },
  { left: '53%', delay: '0.6s', dur: '12s', size: '15px' },
  { left: '66%', delay: '2.4s', dur: '11.5s', size: '13px' },
  { left: '78%', delay: '1.3s', dur: '13.5s', size: '15px' },
  { left: '90%', delay: '4s', dur: '10.5s', size: '12px' },
];

const HOLI_COLORS = ['#FF5FA2', '#FFD166', '#4CC9F0', '#9B5DE5', '#2EC4B6', '#FF9F1C'];

/**
 * Subtle, non-blocking ambient seasonal particle drift matching the active festival.
 */
export const FestivalOverlay: React.FC<FestivalOverlayProps> = ({ festival, enabled }) => {
  if (!enabled || festival === 'none') return null;
  const preset = FESTIVAL_PRESETS.find((f) => f.id === festival);
  if (!preset) return null;

  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-[25] overflow-hidden"
    >
      {POSITIONS.map((p, idx) => (
        <span
          key={idx}
          className="festival-particle absolute -top-8 select-none opacity-60"
          style={{
            left: p.left,
            fontSize: p.size,
            color:
              festival === 'holi' ? HOLI_COLORS[idx % HOLI_COLORS.length] : preset.particleColor,
            animationDelay: p.delay,
            animationDuration: p.dur,
          }}
        >
          {preset.particleSymbol}
        </span>
      ))}
    </div>
  );
};
