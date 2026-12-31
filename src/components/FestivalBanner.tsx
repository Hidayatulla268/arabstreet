import React, { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { FESTIVAL_PRESETS } from '../data/festivals';
import { getCelebrationYear } from './FestivalOverlay';

function getCountdownToNewYear(targetYear: number) {
  const target = new Date(`${targetYear}-01-01T00:00:00`).getTime();
  const diff = target - Date.now();
  if (diff <= 0) return null;
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);
  return { days, hours, mins, secs };
}

/**
 * Dynamic grand celebration banner rendered right below the Hero when any festival
 * is active — automatically detects the real upcoming/current New Year (e.g. 2027)!
 */
export const FestivalBanner: React.FC<{ onExplore: () => void }> = ({ onExplore }) => {
  const { theme } = useStore();
  const [dismissed, setDismissed] = useState(false);
  const year = getCelebrationYear();
  const [countdown, setCountdown] = useState(() => getCountdownToNewYear(year));

  useEffect(() => {
    setDismissed(false);
  }, [theme.festival]);

  useEffect(() => {
    if (theme.festival !== 'new-year') return;
    const id = window.setInterval(() => {
      setCountdown(getCountdownToNewYear(year));
    }, 1000);
    return () => window.clearInterval(id);
  }, [theme.festival, year]);

  if (dismissed || !theme.festival || theme.festival === 'none') return null;

  const preset = FESTIVAL_PRESETS.find((f) => f.id === theme.festival);
  if (!preset) return null;

  const isNewYear = theme.festival === 'new-year';
  const headline = isNewYear
    ? `Happy New Year ${year}!`
    : theme.festivalGreeting || preset.greeting || preset.name;

  const subtext = isNewYear
    ? `Welcome ${year} with our grand royal Mandi platters, sizzling charcoal kebabs & unforgettable family feasts.`
    : preset.announcement;

  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <section
      className="relative overflow-hidden py-8 sm:py-10 px-4 border-y border-[#F0D58C]/35"
      style={{
        background: `linear-gradient(125deg, ${theme.bgDeep} 0%, ${theme.bgMid} 50%, ${theme.bgDeep} 100%)`,
      }}
    >
      <div className="absolute inset-0 arabesque-pattern opacity-30 pointer-events-none" />
      <div
        className="absolute -top-24 left-1/2 -translate-x-1/2 w-[620px] h-[220px] rounded-full blur-3xl opacity-25 pointer-events-none"
        style={{ backgroundColor: theme.accentBright }}
      />

      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="absolute top-3.5 right-4 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/75 cursor-pointer z-10"
        aria-label="Close festival banner"
      >
        <X className="w-3.5 h-3.5" />
      </button>

      <div className="relative z-10 max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 text-center md:text-left">
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-4xl border border-white/30 bg-white/10 backdrop-blur-md shadow-[0_14px_30px_rgba(0,0,0,0.4)] animate-crest-float shrink-0">
            {preset.emoji}
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.26em] text-[#F0D58C]">
              <Sparkles className="w-3 h-3" />
              <span>{isNewYear ? `Season Celebration · ${year}` : `${preset.name} Special`}</span>
            </div>
            <h2 className="font-display text-2xl sm:text-4xl gold-shimmer-text tracking-[0.06em] uppercase mt-0.5">
              {headline}
            </h2>
            <p className="text-xs sm:text-sm text-[#E9DFC8]/85 mt-1 max-w-xl">{subtext}</p>
          </div>
        </div>

        <div className="flex flex-col items-center md:items-end gap-3 shrink-0">
          {isNewYear && countdown && (
            <div className="flex items-center gap-2">
              {[
                { lbl: 'D', val: pad(countdown.days) },
                { lbl: 'H', val: pad(countdown.hours) },
                { lbl: 'M', val: pad(countdown.mins) },
                { lbl: 'S', val: pad(countdown.secs) },
              ].map((u) => (
                <div
                  key={u.lbl}
                  className="px-2.5 py-1.5 rounded-xl bg-black/35 border border-[#F0D58C]/40 text-center min-w-[44px]"
                >
                  <div className="font-mono font-bold text-base text-[#FFE49E] leading-none tabular-nums">
                    {u.val}
                  </div>
                  <div className="text-[9px] text-white/60 uppercase mt-0.5">{u.lbl}</div>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onExplore}
            className="px-6 py-2.5 rounded-full text-[#031E19] font-bold text-xs uppercase tracking-[0.15em] shadow-lg hover:brightness-110 cursor-pointer"
            style={{
              background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright})`,
            }}
          >
            {isNewYear ? `Order ${year} Feast` : 'Explore Festival Specials'}
          </button>
        </div>
      </div>
    </section>
  );
};
