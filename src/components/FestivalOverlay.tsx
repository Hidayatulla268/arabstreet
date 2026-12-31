import React, { useMemo } from 'react';
import type { FestivalId } from '../types/store';

interface FestivalOverlayProps {
  festival: FestivalId;
  enabled: boolean;
}

export function getCelebrationYear(): number {
  const now = new Date();
  // From October onward, celebrate the upcoming New Year (e.g. Dec 31, 2026 -> 2027)
  return now.getMonth() >= 9 ? now.getFullYear() + 1 : now.getFullYear();
}

interface StickerItem {
  symbol: string;
  label?: string;
  top: string;
  left?: string;
  right?: string;
  rot: string;
  delay: string;
  size: string;
  tint: string;
}

const FIREWORKS = [
  { top: '14%', left: '12%', color: '#FFE49E', delay: '0s' },
  { top: '20%', left: '84%', color: '#FF9EBB', delay: '1.1s' },
  { top: '34%', left: '22%', color: '#8CF0FF', delay: '2.2s' },
  { top: '18%', left: '54%', color: '#FFD166', delay: '3.3s' },
  { top: '42%', left: '78%', color: '#FFE49E', delay: '4.1s' },
];

const HOLI_SPLASHES = [
  { top: '16%', left: '8%', color: '#FF4F9A', size: '180px', delay: '0s' },
  { top: '28%', right: '6%', color: '#FFD166', size: '210px', delay: '1.4s' },
  { top: '58%', left: '5%', color: '#00C2FF', size: '190px', delay: '2.6s' },
  { top: '70%', right: '8%', color: '#9B5DE5', size: '200px', delay: '3.5s' },
];

const FALLING_POSITIONS = [
  { left: '5%', delay: '0s', dur: '10s', size: '18px' },
  { left: '14%', delay: '1.8s', dur: '13s', size: '13px' },
  { left: '24%', delay: '0.7s', dur: '11s', size: '16px' },
  { left: '36%', delay: '3.1s', dur: '14s', size: '12px' },
  { left: '49%', delay: '0.4s', dur: '12s', size: '15px' },
  { left: '61%', delay: '2.3s', dur: '10.5s', size: '17px' },
  { left: '74%', delay: '1.2s', dur: '13.5s', size: '14px' },
  { left: '85%', delay: '3.8s', dur: '11.5s', size: '16px' },
  { left: '94%', delay: '2.1s', dur: '12.5s', size: '12px' },
];

const HOLI_COLORS = ['#FF5FA2', '#FFD166', '#4CC9F0', '#9B5DE5', '#2EC4B6', '#FF9F1C'];

function buildStickers(festival: FestivalId, year: number): StickerItem[] {
  const randPick = (arr: string[], seed: number) => arr[seed % arr.length];
  const leftSlots = ['2%', '3.5%', '1.5%'];
  const rightSlots = ['2%', '3.5%', '1.5%'];

  switch (festival) {
    case 'new-year':
      return [
        { symbol: '🥂', label: String(year), top: '20%', left: leftSlots[0], rot: '-10deg', delay: '0s', size: '26px', tint: 'rgba(255,219,112,0.28)' },
        { symbol: '🎉', label: 'HAPPY ' + year, top: '34%', right: rightSlots[0], rot: '9deg', delay: '0.8s', size: '24px', tint: 'rgba(255,180,100,0.24)' },
        { symbol: '🎆', top: '56%', left: leftSlots[1], rot: '-6deg', delay: '1.5s', size: '26px', tint: 'rgba(140,220,255,0.22)' },
        { symbol: '✨', label: 'CELEBRATE', top: '72%', right: rightSlots[1], rot: '7deg', delay: '2.2s', size: '22px', tint: 'rgba(255,228,158,0.26)' },
        { symbol: '🕛', top: '84%', left: leftSlots[2], rot: '-8deg', delay: '1.1s', size: '24px', tint: 'rgba(240,213,140,0.25)' },
      ];
    case 'ramzan':
      return [
        { symbol: '🌙', label: 'KAREEM', top: '22%', left: leftSlots[0], rot: '-8deg', delay: '0s', size: '26px', tint: 'rgba(255,216,115,0.26)' },
        { symbol: '🏮', label: 'IFTAR', top: '36%', right: rightSlots[0], rot: '8deg', delay: '0.9s', size: '26px', tint: 'rgba(240,185,75,0.28)' },
        { symbol: '✨', top: '58%', left: leftSlots[1], rot: '-5deg', delay: '1.6s', size: '24px', tint: 'rgba(46,196,155,0.24)' },
        { symbol: '🕌', label: 'BLESSED', top: '74%', right: rightSlots[1], rot: '6deg', delay: '2.1s', size: '25px', tint: 'rgba(255,224,135,0.25)' },
      ];
    case 'bakrid':
      return [
        { symbol: '🕌', label: 'EID MUBARAK', top: '22%', left: leftSlots[0], rot: '-7deg', delay: '0s', size: '26px', tint: 'rgba(246,219,154,0.26)' },
        { symbol: '🌙', top: '38%', right: rightSlots[0], rot: '10deg', delay: '0.8s', size: '26px', tint: 'rgba(82,210,200,0.24)' },
        { symbol: '✨', label: 'FEAST', top: '60%', left: leftSlots[1], rot: '-6deg', delay: '1.4s', size: '24px', tint: 'rgba(240,196,95,0.26)' },
        { symbol: '🍖', top: '75%', right: rightSlots[1], rot: '8deg', delay: '2s', size: '24px', tint: 'rgba(220,165,85,0.25)' },
      ];
    case 'sankranti':
      return [
        { symbol: '🪁', label: 'SANKRANTI', top: '20%', left: leftSlots[0], rot: '-12deg', delay: '0s', size: '26px', tint: 'rgba(255,175,65,0.28)' },
        { symbol: '☀️', top: '36%', right: rightSlots[0], rot: '8deg', delay: '0.7s', size: '26px', tint: 'rgba(255,205,90,0.28)' },
        { symbol: '🪔', label: 'HARVEST', top: '58%', left: leftSlots[1], rot: '-5deg', delay: '1.4s', size: '25px', tint: 'rgba(245,130,50,0.26)' },
        { symbol: '🌾', top: '74%', right: rightSlots[1], rot: '7deg', delay: '2.1s', size: '24px', tint: 'rgba(255,215,115,0.26)' },
      ];
    case 'christmas':
      return [
        { symbol: '🎄', label: 'MERRY XMAS', top: '20%', left: leftSlots[0], rot: '-9deg', delay: '0s', size: '26px', tint: 'rgba(218,75,75,0.28)' },
        { symbol: '🎁', top: '36%', right: rightSlots[0], rot: '9deg', delay: '0.8s', size: '25px', tint: 'rgba(255,215,120,0.26)' },
        { symbol: '❄️', label: 'HOLIDAYS', top: '58%', left: leftSlots[1], rot: '-6deg', delay: '1.5s', size: '25px', tint: 'rgba(180,235,255,0.25)' },
        { symbol: '⭐', top: '74%', right: rightSlots[1], rot: '8deg', delay: '2.2s', size: '24px', tint: 'rgba(255,224,140,0.28)' },
      ];
    case 'holi':
      return [
        { symbol: '🎨', label: 'HOLI HAI!', top: '21%', left: leftSlots[0], rot: '-10deg', delay: '0s', size: '26px', tint: randPick(['rgba(255,80,160,0.3)'], 0) },
        { symbol: '💛', top: '37%', right: rightSlots[0], rot: '10deg', delay: '0.7s', size: '24px', tint: 'rgba(255,209,102,0.3)' },
        { symbol: '💜', label: 'COLORS', top: '59%', left: leftSlots[1], rot: '-6deg', delay: '1.5s', size: '24px', tint: 'rgba(155,93,229,0.3)' },
        { symbol: '🩵', top: '74%', right: rightSlots[1], rot: '8deg', delay: '2.2s', size: '24px', tint: 'rgba(76,201,240,0.3)' },
      ];
    default:
      return [];
  }
}

/**
 * Full festival animation engine: 3D glossy floating stickers, radial fireworks
 * (New Year), swaying lanterns (Ramzan/Bakrid), soaring kites (Sankranti),
 * fairy lights & snow (Christmas), and color powder splashes (Holi).
 */
export const FestivalOverlay: React.FC<FestivalOverlayProps> = ({ festival, enabled }) => {
  const year = getCelebrationYear();
  const stickers = useMemo(() => buildStickers(festival, year), [festival, year]);

  if (!enabled || festival === 'none') return null;

  const fallingSymbol =
    festival === 'christmas'
      ? '❄'
      : festival === 'ramzan'
      ? '☾'
      : festival === 'bakrid'
      ? '✧'
      : festival === 'sankranti'
      ? '🪁'
      : festival === 'new-year'
      ? '✦'
      : '●';

  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-[25] overflow-hidden"
    >
      {/* Top Festive Fairy Lights Strip for Christmas / New Year / Ramzan */}
      {(festival === 'christmas' || festival === 'new-year' || festival === 'ramzan') && (
        <div className="absolute top-0 inset-x-0 flex justify-around px-2">
          {Array.from({ length: 14 }).map((_, i) => (
            <span
              key={i}
              className="festival-bulb w-2 h-2 rounded-full mt-0.5"
              style={{
                backgroundColor:
                  festival === 'christmas'
                    ? ['#FF5555', '#FFD966', '#4ADE80', '#FFFFFF'][i % 4]
                    : festival === 'new-year'
                    ? ['#FFE49E', '#FFFFFF', '#F59E0B'][i % 3]
                    : ['#FFE294', '#34D399', '#F5C96A'][i % 3],
                animationDelay: `${(i * 0.27).toFixed(2)}s`,
              }}
            />
          ))}
        </div>
      )}

      {/* Radial Firework Bursts for New Year */}
      {festival === 'new-year' &&
        FIREWORKS.map((fw, i) => (
          <div
            key={i}
            className="firework-burst absolute"
            style={{ top: fw.top, left: fw.left, animationDelay: fw.delay }}
          >
            {Array.from({ length: 10 }).map((_, s) => (
              <span
                key={s}
                className="firework-spark"
                style={{
                  backgroundColor: fw.color,
                  boxShadow: `0 0 10px ${fw.color}`,
                  transform: `rotate(${s * 36}deg) translateY(-28px)`,
                }}
              />
            ))}
          </div>
        ))}

      {/* Soft Expanding Color Powder Splashes for Holi */}
      {festival === 'holi' &&
        HOLI_SPLASHES.map((sp, i) => (
          <div
            key={i}
            className="holi-splash absolute rounded-full blur-3xl"
            style={{
              top: sp.top,
              left: sp.left,
              right: sp.right,
              width: sp.size,
              height: sp.size,
              backgroundColor: sp.color,
              animationDelay: sp.delay,
            }}
          />
        ))}

      {/* Multi-depth Falling Particles / Snowflakes / Soaring Kites / Confetti */}
      {FALLING_POSITIONS.map((p, idx) => (
        <span
          key={idx}
          className={`absolute -top-8 select-none ${
            festival === 'sankranti' ? 'kite-soar' : 'festival-particle'
          }`}
          style={{
            left: p.left,
            fontSize: p.size,
            color:
              festival === 'holi'
                ? HOLI_COLORS[idx % HOLI_COLORS.length]
                : festival === 'christmas'
                ? '#FFFFFF'
                : '#FFE49E',
            animationDelay: p.delay,
            animationDuration: p.dur,
          }}
        >
          {fallingSymbol}
        </span>
      ))}

      {/* Random Glossy 3D Floating Stickers (side rails only — never blocks buttons/menus!) */}
      <div className="hidden sm:block">
        {stickers.map((st, idx) => (
          <div
            key={idx}
            className="sticker-3d-wrap absolute"
            style={{
              top: st.top,
              left: st.left,
              right: st.right,
              animationDelay: st.delay,
            }}
          >
            <div
              className="sticker-3d flex flex-col items-center justify-center rounded-2xl px-3 py-2 border border-white/35 backdrop-blur-md"
              style={{
                background: `linear-gradient(145deg, rgba(255,255,255,0.22) 0%, ${st.tint} 100%)`,
                transform: `perspective(500px) rotate(${st.rot}) rotateY(-8deg) rotateX(6deg)`,
                boxShadow:
                  'inset 0 2px 3px rgba(255,255,255,0.45), inset 0 -3px 6px rgba(0,0,0,0.22), 0 14px 28px rgba(0,0,0,0.34)',
              }}
            >
              <span
                className="leading-none drop-shadow-[0_6px_8px_rgba(0,0,0,0.45)]"
                style={{ fontSize: st.size }}
              >
                {st.symbol}
              </span>
              {st.label && (
                <span className="mt-1 text-[8.5px] font-bold tracking-[0.14em] uppercase text-white drop-shadow whitespace-nowrap">
                  {st.label}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
