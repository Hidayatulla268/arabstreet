import React, { useEffect, useState } from 'react';
import { ArabStreetCrest } from './Ornaments';

interface PageLoaderProps {
  restaurantName: string;
  restaurantSubtitle: string;
}

/**
 * Brief, GPU-smooth royal curtain loader that lifts and blurs away gracefully on first mount.
 */
export const PageLoader: React.FC<PageLoaderProps> = ({
  restaurantName,
  restaurantSubtitle,
}) => {
  const [fading, setFading] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => setFading(true), 680);
    const t2 = window.setTimeout(() => setGone(true), 1250);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  if (gone) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#031E19] transition-all duration-500 ease-out pointer-events-none ${
        fading ? 'opacity-0 scale-[1.03] blur-md' : 'opacity-100 scale-100'
      }`}
    >
      <div className="absolute inset-0 arabesque-pattern opacity-35" />
      <div className="relative flex flex-col items-center text-center px-6">
        <div className="relative mb-4">
          <div className="absolute -inset-6 rounded-full bg-[#D4AF5A]/20 blur-2xl animate-pulse" />
          <ArabStreetCrest className="relative w-16 h-16 animate-crest-float" />
        </div>
        <div className="font-display text-2xl sm:text-3xl tracking-[0.22em] uppercase gold-shimmer-text">
          {restaurantName}
        </div>
        <div className="text-[10px] tracking-[0.34em] uppercase text-[#C8BEAA] mt-1.5">
          {restaurantSubtitle}
        </div>
        <div className="mt-6 w-44 h-[2px] rounded-full bg-white/10 overflow-hidden">
          <div className="h-full rounded-full bg-gradient-to-r from-[#A88332] via-[#F5DFA1] to-[#A88332] animate-loader-bar" />
        </div>
      </div>
    </div>
  );
};
