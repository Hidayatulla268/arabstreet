import React, { useState } from 'react';
import { Award, Flame, Minus, Plus, Users } from 'lucide-react';
import { type MenuItem, type PriceVariant } from '../data/menu';
import { getDishImage } from '../data/dishImages';
import { useStore } from '../context/StoreContext';
import { DietaryBadge } from './Ornaments';

interface MenuItemCardProps {
  item: MenuItem & { inStock?: boolean; isCustom?: boolean; image?: string };
  highlighted?: boolean;
  getQuantity: (itemId: string, variantId?: string) => number;
  onAdd: (item: MenuItem, variant?: PriceVariant) => void;
  onUpdateQty: (itemId: string, variantId: string | undefined, delta: number) => void;
}

export const MenuItemCard: React.FC<MenuItemCardProps> = ({
  item,
  highlighted = false,
  getQuantity,
  onAdd,
  onUpdateQty,
}) => {
  const { formatPrice, theme } = useStore();
  const soldOut = item.inStock === false;
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(
    item.variants?.[0]?.id
  );
  const [imgLoaded, setImgLoaded] = useState(false);

  const activeVariant: PriceVariant | undefined =
    item.variants?.find((v) => v.id === selectedVariantId) ?? item.variants?.[0];

  const displayPrice = activeVariant ? activeVariant.price : (item.price ?? 0);
  const currentQty = getQuantity(item.id, activeVariant?.id);
  const dishPhoto = getDishImage(item);

  return (
    <div
      id={`dish-${item.id}`}
      className={`group relative rounded-2xl overflow-hidden transition-all duration-300 ease-out flex flex-col justify-between border floating-card ${
        highlighted
          ? 'bg-[#FFFDF7] border-[#C89F45] ring-2 ring-[#D4AF5A]/60 shadow-[0_18px_44px_rgba(200,159,69,0.3)] -translate-y-1'
          : 'bg-[#FFFDF8] border-[#DFD2B5] hover:border-[#C2973D] hover:-translate-y-1.5 hover:shadow-[0_22px_48px_rgba(6,53,44,0.18)]'
      }`}
    >
      {/* Real Food Photo Banner with smooth shimmer fade-in */}
      <div className="relative aspect-[16/10] overflow-hidden img-skeleton">
        <img
          src={dishPhoto}
          alt={item.name}
          loading="lazy"
          decoding="async"
          onLoad={() => setImgLoaded(true)}
          className={`w-full h-full object-cover transition-all duration-700 ease-out group-hover:scale-105 ${
            imgLoaded ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.03]'
          } ${soldOut ? 'grayscale opacity-65' : ''}`}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/15 pointer-events-none" />

        {/* Dietary indicator top-left */}
        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <div className="p-1 rounded-md bg-white/95 backdrop-blur-sm shadow-sm flex items-center justify-center">
            <DietaryBadge dietary={item.dietary} size="sm" />
          </div>
          {item.isChefSpecial && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#06352C]/92 text-[#F0D58C] border border-[#D4AF5A]/55 text-[10px] font-semibold tracking-wider uppercase shadow-sm">
              <Award className="w-2.5 h-2.5" />
              Chef Special
            </span>
          )}
          {item.isBestseller && !item.isChefSpecial && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F0D58C] text-[#031E19] text-[10px] font-bold tracking-wider uppercase shadow-sm">
              Bestseller
            </span>
          )}
        </div>

        {/* Spicy / Shareable badges top-right */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          {item.isSpicy && (
            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#B53A12]/90 text-white text-[10px] font-semibold uppercase tracking-wide shadow-sm">
              <Flame className="w-2.5 h-2.5" />
              Spicy
            </span>
          )}
          {item.isShareable && !item.variants && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/70 text-[#F8F2E4] text-[10px] font-medium backdrop-blur-sm">
              <Users className="w-2.5 h-2.5" />
              {item.unitLabel || 'Share'}
            </span>
          )}
        </div>

        {/* Price pill anchored bottom-right on image */}
        <div className="absolute bottom-3 right-3 px-3 py-1 rounded-full bg-[#031E19]/90 backdrop-blur-sm border border-[#D4AF5A]/60 text-[#F0D58C] text-sm font-bold tabular-nums shadow-md">
          {formatPrice(displayPrice)}
        </div>

        {soldOut && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/45">
            <span className="px-4 py-1.5 rounded-full bg-rose-900/95 border border-rose-300/40 text-white text-xs font-bold uppercase tracking-widest">
              Sold Out
            </span>
          </div>
        )}
      </div>

      {/* Card Content */}
      <div className="p-4 sm:p-5 flex flex-col flex-1 justify-between">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h4 className="font-display text-[15px] sm:text-[16px] font-semibold text-[#06352C] leading-snug tracking-[0.01em] group-hover:text-[#042A23]">
              {item.name}
            </h4>
            {activeVariant?.serves && (
              <span className="text-[10px] font-semibold text-[#7A6B52] uppercase tracking-wider shrink-0 mt-1">
                {activeVariant.serves}
              </span>
            )}
          </div>

          <p className="mt-1.5 text-[12.5px] text-[#564B3A] leading-relaxed line-clamp-2">
            {item.description}
          </p>

          {/* Interactive Portion Variant Selector for Mandi / Thalis / Tandoori */}
          {item.variants && item.variants.length > 0 && (
            <div className="mt-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#7A6B52] mb-1.5">
                Choose Portion
              </div>
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5">
                {item.variants.map((variant) => {
                  const isSelected = variant.id === activeVariant?.id;
                  const vQty = getQuantity(item.id, variant.id);
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={`relative px-2.5 py-1.5 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#06352C] border-[#06352C] text-[#F8F2E4] shadow-sm'
                          : 'bg-[#F8F2E4]/70 border-[#D8C8A6] text-[#06352C] hover:border-[#A6853C]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold leading-none">
                        <span>{variant.label}</span>
                        {vQty > 0 && (
                          <span
                            className={`inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold ${
                              isSelected
                                ? 'bg-[#F0D58C] text-[#031E19]'
                                : 'bg-[#06352C] text-[#F0D58C]'
                            }`}
                          >
                            {vQty}
                          </span>
                        )}
                      </div>
                      <div
                        className={`text-[10px] mt-0.5 tabular-nums ${
                          isSelected ? 'text-[#F0D58C]' : 'text-[#6A5A42]'
                        }`}
                      >
                        {formatPrice(variant.price)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Action Bar */}
        <div className="mt-4 pt-3 border-t border-[#ECE2CC] flex items-center justify-between gap-3">
          <span className="text-[11px] text-[#84745B]">
            {item.subCategory ||
              (item.unitLabel
                ? item.unitLabel
                : item.dietary === 'veg'
                ? 'Pure Veg'
                : 'Fresh Halal Cut')}
          </span>

          {soldOut ? (
            <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-neutral-200 text-neutral-600 text-xs font-semibold tracking-[0.08em] uppercase">
              Unavailable
            </span>
          ) : currentQty === 0 ? (
            <button
              type="button"
              onClick={() => onAdd(item, activeVariant)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#06352C] text-[#F0D58C] hover:bg-[#0B4D40] border border-[#C89F45]/40 text-xs font-semibold tracking-[0.1em] uppercase shadow-sm active:scale-[0.97] transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{theme.content.addToCartBtn}</span>
            </button>
          ) : (
            <div className="inline-flex items-center rounded-full bg-[#06352C] text-[#F0D58C] border border-[#D4AF5A]/60 overflow-hidden shadow-sm">
              <button
                type="button"
                onClick={() => onUpdateQty(item.id, activeVariant?.id, -1)}
                className="px-3 py-1.5 hover:bg-[#0B4D40] transition-colors cursor-pointer"
                aria-label={`Decrease quantity of ${item.name}`}
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-2.5 text-xs font-bold tabular-nums text-[#F8F2E4]">
                {currentQty}
              </span>
              <button
                type="button"
                onClick={() => onUpdateQty(item.id, activeVariant?.id, 1)}
                className="px-3 py-1.5 hover:bg-[#0B4D40] transition-colors cursor-pointer"
                aria-label={`Increase quantity of ${item.name}`}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
