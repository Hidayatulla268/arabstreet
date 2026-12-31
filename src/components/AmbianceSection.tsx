import React from 'react';
import { Calendar, Flame, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { RESTAURANT_CONFIG } from '../data/restaurant';
import { useStore } from '../context/StoreContext';
import { DiamondFlourish } from './Ornaments';
import { ScrollReveal } from './ScrollReveal';

interface AmbianceSectionProps {
  onOpenReservation: (spaceId?: string) => void;
}

export const AmbianceSection: React.FC<AmbianceSectionProps> = ({ onOpenReservation }) => {
  const { theme } = useStore();
  return (
    <section
      id="ambiance"
      className="relative py-20 sm:py-28 overflow-hidden"
      style={{ backgroundColor: theme.bgDeep }}
    >
      <div className="absolute inset-0 arabesque-pattern opacity-35 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Split Feature: Arch Photography + Hospitality Story */}
        <ScrollReveal>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
          <div className="lg:col-span-6 relative">
            <div className="relative arch-top overflow-hidden border-2 border-[#D4AF5A]/50 shadow-[0_30px_80px_rgba(0,0,0,0.65)] aspect-[4/3] sm:aspect-[16/12]">
              <img
                src="/images/interior-majlis.jpg"
                alt="Arab Street Grand Lantern Hall & Private Family Majlis"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#031E19]/75 via-transparent to-transparent" />
              <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between gap-4">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.26em] text-[#F0D58C] block">
                    Private Family Alcoves
                  </span>
                  <p className="font-display text-xl text-white tracking-wide mt-0.5">
                    The Royal Majlis Experience
                  </p>
                </div>
              </div>
            </div>
            {/* Decorative golden offset frame */}
            <div className="hidden sm:block absolute -inset-3 -z-10 arch-top border border-[#D4AF5A]/25 translate-x-3 translate-y-3" />
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 text-[#D4AF5A] text-xs font-medium tracking-[0.26em] uppercase">
              <Sparkles className="w-4 h-4" />
              <span>Atmosphere &amp; Hospitality</span>
            </div>
            <h2 className="font-display text-3xl sm:text-5xl text-[#F8F2E4] leading-tight tracking-[0.04em] uppercase">
              Dine Beneath Glowing Brass Lanterns
            </h2>
            <p className="font-editorial italic text-2xl text-[#F0D58C]/90">
              “A table meant for generations to gather, break bread, and share a royal brass platter together.”
            </p>
            <p className="text-sm sm:text-base text-[#E9DFC8]/80 leading-relaxed">
              Every detail at <span className="text-[#F0D58C] font-medium">Arab Street — The Family Restaurant</span> evokes
              the timeless warmth of Arabian nights blended with beloved Indian royal kitchens. Sink into emerald velvet
              booths, savor freshly pounded spice blends straight from our clay tandoor, and let our hosts craft an
              unforgettable evening for families, couples, and celebratory feasts.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              {[
                { icon: Flame, title: 'Live Charcoal', desc: 'Smoky clay-oven kebabs & Al-Faham' },
                { icon: Users, title: 'Family Majlis', desc: 'Plush private dining for up to 16' },
                { icon: ShieldCheck, title: 'Halal & Fresh', desc: 'Hand-selected cuts & daily spices' },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-2xl p-4 bg-[#073D33]/65 border border-[#D4AF5A]/25"
                  >
                    <Icon className="w-5 h-5 text-[#F0D58C] mb-2" />
                    <div className="font-display text-sm text-[#F8F2E4] tracking-wide">
                      {feat.title}
                    </div>
                    <p className="text-xs text-[#C8BEAA] mt-1">{feat.desc}</p>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 flex flex-wrap gap-4">
              <button
                onClick={() => onOpenReservation('private-majlis')}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-gradient-to-r from-[#C89F45] via-[#F0D58C] to-[#C89F45] text-[#031E19] font-bold text-xs tracking-[0.16em] uppercase hover:brightness-110 transition-all cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                <span>Reserve Private Majlis</span>
              </button>
              <a
                href="#menu"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full border border-[#D4AF5A]/50 text-[#F0D58C] hover:bg-[#D4AF5A]/15 text-xs font-semibold tracking-[0.16em] uppercase transition-all"
              >
                Order Family Feast Online
              </a>
            </div>
          </div>
        </div>
        </ScrollReveal>

        {/* Seating Spaces Grid */}
        <div className="mt-20">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <p className="text-xs font-semibold tracking-[0.26em] uppercase text-[#D4AF5A] mb-2">
              Choose Your Setting
            </p>
            <h3 className="font-display text-2xl sm:text-3xl text-[#F8F2E4] uppercase tracking-[0.06em]">
              Dining Experiences
            </h3>
            <DiamondFlourish className="my-4 max-w-xs mx-auto" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {RESTAURANT_CONFIG.seatingSpaces.map((space, idx) => (
              <ScrollReveal key={space.id} delayMs={idx * 75}>
              <div
                className="h-full rounded-2xl p-6 liquid-glass border border-[#D4AF5A]/25 hover:border-[#F0D58C]/60 hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between"
              >
                <div>
                  <span className="inline-block px-3 py-1 rounded-full bg-[#D4AF5A]/15 text-[#F0D58C] text-[10px] font-semibold uppercase tracking-widest mb-4">
                    {space.badge}
                  </span>
                  <h4 className="font-display text-lg text-[#F8F2E4] tracking-wide mb-1">
                    {space.name}
                  </h4>
                  <div className="text-xs font-medium text-[#D4AF5A] mb-3">{space.capacity}</div>
                  <p className="text-xs text-[#C8BEAA] leading-relaxed">{space.description}</p>
                </div>
                <button
                  onClick={() => onOpenReservation(space.id)}
                  className="mt-5 w-full py-2.5 rounded-full border border-[#D4AF5A]/40 text-[#F0D58C] hover:bg-[#D4AF5A] hover:text-[#031E19] text-xs font-semibold tracking-[0.12em] uppercase transition-all cursor-pointer"
                >
                  Book This Space
                </button>
              </div>
              </ScrollReveal>
            ))}
          </div>
        </div>

        {/* Catering & Bulk Mandi Banner */}
        <div className="mt-16 rounded-3xl p-8 sm:p-10 bg-gradient-to-r from-[#0B4D40] via-[#073D33] to-[#0B4D40] border border-[#D4AF5A]/45 flex flex-col md:flex-row items-center justify-between gap-6 shadow-[0_20px_50px_rgba(0,0,0,0.4)]">
          <div className="space-y-2 text-center md:text-left">
            <span className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#F0D58C]">
              Weddings · Corporate · Family Events
            </span>
            <h3 className="font-display text-2xl sm:text-3xl text-[#F8F2E4] uppercase tracking-wide">
              Grand Mandi &amp; Thali Bulk Catering
            </h3>
            <p className="text-sm text-[#E9DFC8]/85 max-w-xl">
              Hosting 20 to 500 guests? Let Arab Street prepare royal copper-handi Dum Biryanis, full slow-roasted
              Mandi platters, and live charcoal kebab stations tailored to your celebration.
            </p>
          </div>
          <button
            onClick={() => onOpenReservation('private-majlis')}
            className="shrink-0 px-7 py-3.5 rounded-full bg-[#F8F2E4] text-[#042A23] hover:bg-[#F0D58C] font-bold text-xs tracking-[0.16em] uppercase transition-all cursor-pointer shadow-lg"
          >
            Inquire For Events
          </button>
        </div>
      </div>
    </section>
  );
};
