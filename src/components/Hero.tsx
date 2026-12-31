import React, { useEffect, useState } from 'react';
import { ArrowDown, Calendar, Sparkles, UtensilsCrossed } from 'lucide-react';
import { HERO_STATS } from '../data/restaurant';
import { useStore } from '../context/StoreContext';
import { DiamondFlourish, HangingLantern } from './Ornaments';

interface HeroProps {
  onOpenReservation: () => void;
  onExploreCategory: (catId: 'mandi' | 'special-thalis' | 'biryani') => void;
}

export const Hero: React.FC<HeroProps> = ({ onOpenReservation, onExploreCategory }) => {
  const { theme } = useStore();
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      setScrollY(Math.min(window.scrollY, 800));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const blurPx = Math.min(14, (scrollY / 650) * 14);
  const bgScale = 1.03 + (scrollY / 800) * 0.08;
  const contentOpacity = Math.max(0.18, 1 - scrollY / 720);
  const contentTranslate = scrollY * 0.16;

  return (
    <section
      id="top"
      className="relative min-h-[100svh] flex flex-col justify-between overflow-hidden"
      style={{ backgroundColor: theme.bgDeep }}
    >
      {/* Full-bleed luxury food backdrop with live scroll blur & parallax */}
      <div className="absolute inset-0 overflow-hidden">
        <img
          src="/images/hero-mandi.jpg"
          alt="Arab Street Royal Arabian Mandi Feast"
          fetchPriority="high"
          decoding="async"
          className="w-full h-full object-cover object-center brightness-[0.68] saturate-[1.12] transition-[filter] duration-75 will-change-transform"
          style={{
            transform: `scale(${bgScale}) translate3d(0, ${scrollY * 0.12}px, 0)`,
            filter: `blur(${blurPx.toFixed(1)}px) brightness(0.68) saturate(1.12)`,
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#031E19]/85 via-[#042A23]/55 to-[#031E19]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(212,175,90,0.14)_0%,transparent_58%)]" />
        <div className="absolute inset-0 arabesque-pattern opacity-45" />
      </div>

      {/* Decorative hanging brass lanterns */}
      <div className="hidden md:flex absolute inset-x-0 top-0 justify-between max-w-7xl mx-auto px-6 pointer-events-none">
        <div className="flex gap-8">
          <HangingLantern chainHeight={88} scale={0.92} className="animate-lantern" />
          <HangingLantern chainHeight={46} scale={0.62} className="animate-lantern-slow opacity-85" />
        </div>
        <div className="flex gap-8">
          <HangingLantern chainHeight={52} scale={0.66} className="animate-lantern-slow opacity-85" />
          <HangingLantern chainHeight={96} scale={0.94} className="animate-lantern" />
        </div>
      </div>

      {/* Center Content with subtle parallax fade on scroll */}
      <div
        className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 pt-32 pb-12 text-center flex-1 flex flex-col justify-center will-change-transform"
        style={{
          opacity: contentOpacity,
          transform: `translate3d(0, ${contentTranslate}px, 0)`,
        }}
      >
        {theme.festivalGreeting && (
          <div className="animate-hero-rise inline-flex items-center gap-2 self-center px-5 py-1.5 rounded-full bg-[#D4AF5A]/22 border border-[#F0D58C]/65 text-[#F0D58C] text-[11px] font-bold tracking-[0.18em] uppercase mb-3 shadow-md">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{theme.festivalGreeting}</span>
          </div>
        )}

        <div
          className="animate-hero-rise inline-flex items-center gap-2 self-center px-5 py-1.5 rounded-full border border-[#D4AF5A]/45 liquid-pill bg-[#031E19]/50 text-[#F0D58C] text-[11px] font-medium tracking-[0.26em] uppercase mb-7 shadow-[0_0_24px_rgba(212,175,90,0.18)]"
          style={{ animationDelay: '0.55s' }}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{theme.hours}</span>
        </div>

        <p
          className="animate-hero-rise font-editorial italic text-xl sm:text-2xl text-[#E9DFC8] tracking-wide mb-2"
          style={{ animationDelay: '0.68s' }}
        >
          {theme.content.heroEyebrow}
        </p>

        <h1
          className="animate-hero-rise font-display text-5xl sm:text-6xl md:text-7xl lg:text-[5.25rem] font-semibold tracking-[0.1em] uppercase leading-[1.05] gold-shimmer-text drop-shadow-[0_6px_30px_rgba(0,0,0,0.65)]"
          style={{ animationDelay: '0.8s' }}
        >
          {theme.restaurantName}
        </h1>

        <p
          className="animate-hero-rise font-display text-sm sm:text-lg tracking-[0.38em] uppercase text-[#F8F2E4] mt-3"
          style={{ animationDelay: '0.92s' }}
        >
          {theme.restaurantSubtitle}
        </p>

        <div className="animate-hero-rise" style={{ animationDelay: '1.0s' }}>
          <DiamondFlourish className="my-7 max-w-md mx-auto w-full" />
        </div>

        <p
          className="animate-hero-rise max-w-2xl mx-auto text-sm sm:text-base md:text-lg text-[#E9DFC8]/90 leading-relaxed font-light"
          style={{ animationDelay: '1.08s' }}
        >
          {theme.content.heroDescription}
        </p>

        {/* Primary CTAs */}
        <div
          className="animate-hero-rise mt-10 flex flex-wrap items-center justify-center gap-4"
          style={{ animationDelay: '1.2s' }}
        >
          <a
            href="#menu"
            className="inline-flex items-center gap-2.5 px-8 py-4 rounded-full bg-gradient-to-r from-[#C2973D] via-[#F0D58C] to-[#C2973D] text-[#031E19] font-bold text-xs sm:text-sm tracking-[0.16em] uppercase shadow-[0_12px_36px_rgba(212,175,90,0.38)] hover:brightness-110 hover:-translate-y-0.5 transition-all"
          >
            <UtensilsCrossed className="w-4 h-4" />
            <span>{theme.content.heroPrimaryBtn}</span>
          </a>

          <button
            onClick={onOpenReservation}
            className="inline-flex items-center gap-2.5 px-8 py-4 rounded-full border border-[#D4AF5A]/65 bg-[#042A23]/60 backdrop-blur-md text-[#F8F2E4] hover:bg-[#D4AF5A]/15 hover:border-[#F0D58C] font-semibold text-xs sm:text-sm tracking-[0.16em] uppercase transition-all cursor-pointer"
          >
            <Calendar className="w-4 h-4 text-[#F0D58C]" />
            <span>{theme.content.heroSecondaryBtn}</span>
          </button>
        </div>

        {/* Quick Craving Chips */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5 text-xs">
          <span className="text-[#C8BEAA] tracking-[0.18em] uppercase mr-1">Jump to:</span>
          {[
            { id: 'mandi' as const, label: 'Royal Mandi' },
            { id: 'special-thalis' as const, label: 'Family Thalis' },
            { id: 'biryani' as const, label: 'Dum Biryani' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => onExploreCategory(item.id)}
              className="px-4 py-1.5 rounded-full border border-[#D4AF5A]/30 bg-[#073D33]/65 text-[#F0D58C] hover:bg-[#D4AF5A]/20 hover:border-[#F0D58C] transition-colors tracking-wider cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom Liquid Glass Stats Ribbon */}
      <div className="relative z-10 border-t border-[#D4AF5A]/25 liquid-glass bg-[#031E19]/65">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {HERO_STATS.map((stat) => (
            <div key={stat.label} className="space-y-0.5">
              <div className="font-display text-2xl sm:text-3xl text-[#F0D58C] tabular-nums">
                {stat.value}
              </div>
              <div className="text-[10px] sm:text-[11px] tracking-[0.2em] uppercase text-[#C8BEAA]">
                {stat.label}
              </div>
            </div>
          ))}
        </div>
        <a
          href="#signatures"
          className="hidden sm:flex items-center justify-center pb-3 text-[#D4AF5A]/70 hover:text-[#F0D58C] transition-colors"
          aria-label="Scroll to Signature Feasts"
        >
          <ArrowDown className="w-4 h-4 animate-bounce" />
        </a>
      </div>
    </section>
  );
};
