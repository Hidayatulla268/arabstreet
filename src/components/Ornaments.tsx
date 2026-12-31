import React from 'react';

export const HangingLantern: React.FC<{
  className?: string;
  chainHeight?: number;
  scale?: number;
}> = ({ className = '', chainHeight = 70, scale = 1 }) => (
  <div
    className={`pointer-events-none select-none flex flex-col items-center ${className}`}
    style={{ transform: `scale(${scale})`, transformOrigin: 'top center' }}
    aria-hidden="true"
  >
    <div
      className="w-[1.5px] bg-gradient-to-b from-[#D4AF5A]/20 via-[#D4AF5A]/70 to-[#F0D58C]"
      style={{ height: `${chainHeight}px` }}
    />
    <div className="relative">
      <div className="lantern-glow absolute -inset-6 rounded-full bg-[#F5C96A]/25 blur-2xl" />
      <svg
        width="44"
        height="84"
        viewBox="0 0 44 84"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative drop-shadow-[0_0_18px_rgba(240,200,105,0.45)]"
      >
        {/* Top loop & dome */}
        <circle cx="22" cy="5" r="3" stroke="#D4AF5A" strokeWidth="1.4" />
        <path
          d="M22 8 C16 14 10 18 9 25 H35 C34 18 28 14 22 8 Z"
          fill="#8E6C24"
          stroke="#F0D58C"
          strokeWidth="1.1"
        />
        {/* Main lantern body */}
        <path
          d="M11 25 H33 L36 53 H8 L11 25 Z"
          fill="url(#lanternWarmGlow)"
          stroke="#D4AF5A"
          strokeWidth="1.3"
        />
        {/* Lattice lines */}
        <path
          d="M16 25 L14 53 M28 25 L30 53 M22 25 V53 M10 38 H34"
          stroke="#75551B"
          strokeWidth="0.9"
          opacity="0.7"
        />
        {/* Flame core */}
        <ellipse cx="22" cy="40" rx="5" ry="9" fill="#FFF4C2" opacity="0.85" />
        {/* Bottom rim & tassel */}
        <path
          d="M8 53 H36 L30 62 H14 L8 53 Z"
          fill="#7D5D1E"
          stroke="#D4AF5A"
          strokeWidth="1.1"
        />
        <path
          d="M22 62 L25 71 L22 79 L19 71 Z"
          fill="#D4AF5A"
        />
        <defs>
          <radialGradient id="lanternWarmGlow" cx="0.5" cy="0.5" r="0.55">
            <stop offset="0%" stopColor="#FFF0B2" />
            <stop offset="55%" stopColor="#E6AE43" />
            <stop offset="100%" stopColor="#8F6118" />
          </radialGradient>
        </defs>
      </svg>
    </div>
  </div>
);

export const ArabStreetCrest: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M32 3 L40 24 L61 32 L40 40 L32 61 L24 40 L3 32 L24 24 Z"
      stroke="url(#crestGold)"
      strokeWidth="1.8"
      fill="rgba(212,175,90,0.08)"
    />
    <path
      d="M32 10 L48 16 L54 32 L48 48 L32 54 L16 48 L10 32 L16 16 Z"
      stroke="url(#crestGold)"
      strokeWidth="1.1"
      opacity="0.7"
    />
    <path
      d="M32 18 C25 24 22 30 22 36 C22 41 26.5 45 32 45 C37.5 45 42 41 42 36 C42 30 39 24 32 18 Z"
      stroke="url(#crestGold)"
      strokeWidth="1.6"
      fill="rgba(212,175,90,0.12)"
    />
    <circle cx="32" cy="34" r="3" fill="#F0D58C" />
    <defs>
      <linearGradient id="crestGold" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
        <stop stopColor="#F5DFA1" />
        <stop offset="0.5" stopColor="#D4AF5A" />
        <stop offset="1" stopColor="#A68232" />
      </linearGradient>
    </defs>
  </svg>
);

export const DietaryBadge: React.FC<{ dietary: 'veg' | 'non-veg'; size?: 'sm' | 'md' }> = ({
  dietary,
  size = 'sm',
}) => {
  const box = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const dot = size === 'sm' ? 'w-1.5 h-1.5' : 'w-2 h-2';
  if (dietary === 'veg') {
    return (
      <span
        className={`inline-flex items-center justify-center ${box} rounded-[3px] border border-[#1E824C] bg-[#1E824C]/10 shrink-0`}
        title="Vegetarian"
      >
        <span className={`${dot} rounded-full bg-[#1E824C]`} />
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center justify-center ${box} rounded-[3px] border border-[#B23041] bg-[#B23041]/10 shrink-0`}
      title="Non-Vegetarian"
    >
      <span className={`${dot} rotate-45 bg-[#B23041]`} />
    </span>
  );
};

export const DiamondFlourish: React.FC<{ dark?: boolean; className?: string }> = ({
  dark = false,
  className = '',
}) => (
  <div className={`gold-divider ${dark ? 'gold-divider-dark' : ''} ${className}`} aria-hidden="true">
    <span
      className={`inline-block w-2 h-2 rotate-45 border ${
        dark ? 'border-[#A6853C] bg-[#D4AF5A]/40' : 'border-[#F0D58C] bg-[#D4AF5A]/50'
      }`}
    />
  </div>
);
