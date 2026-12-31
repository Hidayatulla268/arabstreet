import React from 'react';
import { Crown, Plus, Sparkles } from 'lucide-react';
import { FEATURED_SHOWCASE } from '../data/restaurant';
import { type MenuItem, type PriceVariant } from '../data/menu';
import { useStore } from '../context/StoreContext';
import { DiamondFlourish } from './Ornaments';
import { ScrollReveal } from './ScrollReveal';

interface SignatureShowcaseProps {
  onAddItem: (item: MenuItem, variant?: PriceVariant) => void;
  onJumpToMenu: (itemId: string) => void;
}

export const SignatureShowcase: React.FC<SignatureShowcaseProps> = ({
  onAddItem,
  onJumpToMenu,
}) => {
  const { menuItems, theme } = useStore();
  return (
    <section
      id="signatures"
      className="relative py-20 sm:py-28 overflow-hidden"
      style={{ backgroundColor: theme.bgPrimary }}
    >
      <div className="absolute inset-0 arabesque-pattern opacity-35 pointer-events-none" />
      <div className="absolute top-0 inset-x-0 royal-tile-border opacity-90" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 text-[#D4AF5A] text-xs font-medium tracking-[0.26em] uppercase mb-3">
            <Crown className="w-4 h-4" />
            <span>The Royal Collection</span>
          </div>
          <h2 className="font-display text-3xl sm:text-5xl text-[#F8F2E4] tracking-[0.06em] uppercase">
            Signature Feasts
          </h2>
          <DiamondFlourish className="my-5 max-w-xs mx-auto" />
          <p className="font-editorial italic text-xl text-[#E9DFC8]/90">
            Crafted to anchor every celebration — delivered piping hot or presented over gleaming brass at your family table.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-10">
          {FEATURED_SHOWCASE.map((card, idx) => {
            const matchedItem = menuItems.find((m) => m.id === card.itemId);
            const defaultVariant = matchedItem?.variants?.[matchedItem.variants.length - 1];
            return (
              <ScrollReveal key={card.id} delayMs={idx * 90}>
                <article
                  className="group relative rounded-3xl overflow-hidden liquid-glass border border-[#D4AF5A]/30 hover:border-[#F0D58C]/65 transition-all duration-500 flex flex-col h-full"
                >
                {/* Image with arch accent */}
                <div className="relative aspect-[4/3] overflow-hidden">
                  <img
                    src={card.image}
                    alt={card.title}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#053028] via-transparent to-black/25" />
                  <div className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#031E19]/85 backdrop-blur-md border border-[#D4AF5A]/45 text-[#F0D58C] text-[10px] font-semibold tracking-[0.18em] uppercase">
                    <Sparkles className="w-3 h-3" />
                    <span>{card.eyebrow}</span>
                  </div>
                  <div className="absolute bottom-4 right-4 px-4 py-1.5 rounded-full bg-[#D4AF5A] text-[#031E19] font-bold text-sm tabular-nums shadow-lg">
                    {card.priceLabel}
                  </div>
                </div>

                {/* Body */}
                <div className="p-6 sm:p-8 flex flex-col flex-1">
                  <div className="text-[11px] uppercase tracking-[0.2em] text-[#D4AF5A] mb-2">
                    0{idx + 1} · {card.serves}
                  </div>
                  <h3 className="font-display text-2xl sm:text-[1.65rem] text-[#F8F2E4] tracking-[0.03em] leading-snug mb-3">
                    {card.title}
                  </h3>
                  <p className="text-sm text-[#E9DFC8]/80 leading-relaxed flex-1">
                    {card.description}
                  </p>

                  <div className="mt-6 pt-5 border-t border-[#D4AF5A]/20 flex flex-wrap items-center justify-between gap-3">
                    <button
                      onClick={() => onJumpToMenu(card.itemId)}
                      className="text-xs font-medium tracking-[0.16em] uppercase text-[#F0D58C] hover:text-white underline underline-offset-4 cursor-pointer"
                    >
                      View Portion Options
                    </button>

                    {matchedItem && (
                      <button
                        onClick={() => onAddItem(matchedItem, defaultVariant)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#C89F45] via-[#F0D58C] to-[#C89F45] text-[#031E19] font-bold text-xs tracking-[0.12em] uppercase hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>
                          Add {defaultVariant ? defaultVariant.label : 'Now'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
                </article>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
};
