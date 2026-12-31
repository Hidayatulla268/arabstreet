import React, { useMemo, useState } from 'react';
import {
  Award,
  Flame,
  RotateCcw,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  type CategoryId,
  type MenuItem,
  type PriceVariant,
} from '../data/menu';
import { useStore } from '../context/StoreContext';
import { MenuItemCard } from './MenuItemCard';
import { DiamondFlourish } from './Ornaments';
import { ScrollReveal } from './ScrollReveal';

interface MenuSectionProps {
  activeCategory: CategoryId | 'all';
  onCategoryChange: (cat: CategoryId | 'all') => void;
  highlightedItemId: string | null;
  getQuantity: (itemId: string, variantId?: string) => number;
  onAdd: (item: MenuItem, variant?: PriceVariant) => void;
  onUpdateQty: (itemId: string, variantId: string | undefined, delta: number) => void;
}

type DietFilter = 'all' | 'veg' | 'non-veg';
type TagFilter = 'none' | 'chef-special' | 'bestseller' | 'spicy' | 'shareable';
type SortOption = 'featured' | 'price-low' | 'price-high' | 'name';

const getMinPrice = (item: MenuItem): number => {
  if (item.variants && item.variants.length > 0) {
    return Math.min(...item.variants.map((v) => v.price));
  }
  return item.price ?? 0;
};

export const MenuSection: React.FC<MenuSectionProps> = ({
  activeCategory,
  onCategoryChange,
  highlightedItemId,
  getQuantity,
  onAdd,
  onUpdateQty,
}) => {
  const { menuItems: MENU_ITEMS, theme } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [dietFilter, setDietFilter] = useState<DietFilter>('all');
  const [tagFilter, setTagFilter] = useState<TagFilter>('none');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: MENU_ITEMS.length };
    for (const item of MENU_ITEMS) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, []);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = MENU_ITEMS.filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) return false;
      if (dietFilter !== 'all' && item.dietary !== dietFilter) return false;
      if (tagFilter === 'chef-special' && !item.isChefSpecial) return false;
      if (tagFilter === 'bestseller' && !item.isBestseller) return false;
      if (tagFilter === 'spicy' && !item.isSpicy) return false;
      if (tagFilter === 'shareable' && !item.isShareable) return false;
      if (q) {
        const hay = `${item.name} ${item.description} ${item.subCategory || ''} ${item.category}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    if (sortBy === 'price-low') {
      return [...list].sort((a, b) => getMinPrice(a) - getMinPrice(b));
    }
    if (sortBy === 'price-high') {
      return [...list].sort((a, b) => getMinPrice(b) - getMinPrice(a));
    }
    if (sortBy === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [activeCategory, dietFilter, tagFilter, searchQuery, sortBy]);

  const groupedByCategory = useMemo(() => {
    const groups: { meta: (typeof CATEGORIES)[number]; items: MenuItem[] }[] = [];
    for (const meta of CATEGORIES) {
      const items = filteredItems.filter((item) => item.category === meta.id);
      if (items.length > 0) {
        groups.push({ meta, items });
      }
    }
    return groups;
  }, [filteredItems]);

  const hasFilters =
    searchQuery.trim() !== '' || dietFilter !== 'all' || tagFilter !== 'none' || activeCategory !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setDietFilter('all');
    setTagFilter('none');
    setSortBy('featured');
    onCategoryChange('all');
  };

  return (
    <section
      id="menu"
      className="relative arabesque-light"
      style={{ backgroundColor: theme.surfaceLight, color: theme.surfaceText }}
    >
      <div className="royal-tile-border" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-24">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 text-[#9E7B2C] text-xs font-semibold tracking-[0.26em] uppercase mb-3">
            <Sparkles className="w-4 h-4" />
            <span>Complete Printed Menu · Online Ordering</span>
          </div>
          <h2 className="font-display text-3xl sm:text-5xl text-[#06352C] tracking-[0.06em] uppercase">
            The Royal Menu
          </h2>
          <DiamondFlourish dark className="my-5 max-w-xs mx-auto" />
          <p className="font-editorial italic text-xl text-[#4D4232]">
            Every single dish from all 12 pages of Arab Street’s house menu — freshly prepared to order. Choose your portion, spice level, and add extras straight from the table.
          </p>
        </div>

        {/* Controls Bar - Liquid Glass */}
        <div className="rounded-3xl liquid-glass-light border border-[#DFD2B5]/80 p-4 sm:p-5 mb-6 space-y-4">
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#8C7A5B] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any dish — Mutton Juicy Mandi, Apollo Fish, Paneer Tikka, Butter Naan…"
                className="w-full pl-11 pr-10 py-3 rounded-full bg-[#F8F2E4] border border-[#D8C9A8] text-sm text-[#06352C] placeholder:text-[#8C7A5B] focus:outline-none focus:border-[#06352C] focus:ring-2 focus:ring-[#D4AF5A]/30 transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#7A6A4E] hover:bg-[#E8DCC3] cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Sort */}
            <div className="flex items-center gap-2 shrink-0">
              <label htmlFor="menu-sort" className="text-[11px] font-semibold uppercase tracking-widest text-[#7A6B52] hidden sm:inline">
                Sort
              </label>
              <select
                id="menu-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="px-4 py-3 rounded-full bg-[#F8F2E4] border border-[#D8C9A8] text-xs font-semibold text-[#06352C] focus:outline-none focus:border-[#06352C] cursor-pointer"
              >
                <option value="featured">Featured Order</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
                <option value="name">Alphabetical (A–Z)</option>
              </select>
            </div>
          </div>

          {/* Diet & Tag Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              {([
                { id: 'all', label: 'All Dishes' },
                { id: 'veg', label: 'Pure Veg', dot: '#1E824C' },
                { id: 'non-veg', label: 'Non-Veg', dot: '#B23041' },
              ] as const).map((d) => {
                const active = dietFilter === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDietFilter(d.id)}
                    className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold transition-all border cursor-pointer ${
                      active
                        ? 'bg-[#06352C] text-[#F0D58C] border-[#06352C]'
                        : 'bg-[#F8F2E4] text-[#4E4231] border-[#D8C9A8] hover:border-[#06352C]/50'
                    }`}
                  >
                    {'dot' in d && (
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: d.dot }}
                      />
                    )}
                    <span>{d.label}</span>
                  </button>
                );
              })}

              <span className="h-4 w-[1px] bg-[#DFD2B5] mx-1 hidden sm:inline-block" />

              {([
                { id: 'chef-special', label: 'Chef Special', icon: Award },
                { id: 'bestseller', label: 'Bestsellers', icon: Sparkles },
                { id: 'spicy', label: 'Spicy', icon: Flame },
                { id: 'shareable', label: 'Family Share', icon: Users },
              ] as const).map((t) => {
                const Icon = t.icon;
                const active = tagFilter === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTagFilter(active ? 'none' : t.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all border cursor-pointer ${
                      active
                        ? 'bg-[#C89F45] text-[#031E19] border-[#B28832] font-semibold'
                        : 'bg-white text-[#5B4D3A] border-[#E3D6BC] hover:border-[#C2973D]'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3 text-xs text-[#6B5D46]">
              <span className="font-semibold text-[#06352C] tabular-nums">
                {filteredItems.length} {filteredItems.length === 1 ? 'dish' : 'dishes'}
              </span>
              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 text-[#9E7B2C] hover:text-[#06352C] font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Floating Liquid Glass Category Dock — sits cleanly below fixed navbar + ribbon */}
        <div
          className="sticky z-30 mb-10 pointer-events-none"
          style={{ top: 'calc(var(--header-offset, 112px) + 10px)' }}
        >
          <div className="pointer-events-auto rounded-2xl sm:rounded-full px-2.5 sm:px-3 py-2.5 liquid-glass-light floating-dock border border-[#C89F45]/45 shadow-[0_18px_42px_rgba(6,53,44,0.18)]">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => onCategoryChange('all')}
                className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold tracking-wide transition-all duration-300 border cursor-pointer hover:-translate-y-0.5 ${
                  activeCategory === 'all'
                    ? 'bg-[#06352C] text-[#F0D58C] border-[#D4AF5A]/60 shadow-[0_6px_18px_rgba(6,53,44,0.28)]'
                    : 'bg-white/80 text-[#06352C] border-[#D8C9A8] hover:border-[#C2973D] hover:bg-white'
                }`}
              >
                All ({categoryCounts.all})
              </button>
              {CATEGORIES.map((cat) => {
                const active = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onCategoryChange(cat.id)}
                    className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold tracking-wide transition-all duration-300 border cursor-pointer hover:-translate-y-0.5 ${
                      active
                        ? 'bg-[#06352C] text-[#F0D58C] border-[#D4AF5A]/60 shadow-[0_6px_18px_rgba(6,53,44,0.28)]'
                        : 'bg-white/80 text-[#06352C] border-[#D8C9A8] hover:border-[#C2973D] hover:bg-white'
                    }`}
                  >
                    {cat.shortName}{' '}
                    <span className={active ? 'text-[#D4AF5A]' : 'text-[#8C7A5B]'}>
                      ({categoryCounts[cat.id] || 0})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Menu Category Groups */}
        {groupedByCategory.length === 0 ? (
          <div className="text-center py-20 rounded-3xl bg-[#FFFDF8] border border-[#DFD2B5]">
            <p className="font-display text-2xl text-[#06352C] mb-2">No matching dishes found</p>
            <p className="text-sm text-[#6B5D46] mb-6">
              Try clearing your search or switching dietary filters to browse all 198 dishes.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-6 py-3 rounded-full bg-[#06352C] text-[#F0D58C] text-xs font-semibold uppercase tracking-widest cursor-pointer"
            >
              Show Complete Menu
            </button>
          </div>
        ) : (
          <div className="space-y-16">
            {groupedByCategory.map(({ meta, items }) => {
              // Group into subcategories if items have subCategory (like Soups, Biryani, Chinese, Mandi)
              const subCats = Array.from(new Set(items.map((i) => i.subCategory || '')));
              const showSubHeaders = subCats.length > 1 || (subCats.length === 1 && subCats[0] !== '');

              return (
                <div key={meta.id} id={`cat-${meta.id}`} className="scroll-mt-48">
                  {/* Category Header Banner with photography */}
                  <ScrollReveal>
                  <div className="relative rounded-3xl overflow-hidden mb-8 border border-[#C89F45]/45 shadow-[0_18px_44px_rgba(6,53,44,0.18)] bg-[#06352C]">
                    <div className="absolute inset-0">
                      <img
                        src={meta.bannerImage}
                        alt={meta.name}
                        className="w-full h-full object-cover opacity-38"
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-[#031E19]/95 via-[#06352C]/85 to-[#06352C]/60" />
                    </div>
                    <div className="relative z-10 px-6 sm:px-10 py-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                      <div>
                        <span className="inline-block text-[10px] font-semibold tracking-[0.26em] uppercase text-[#F0D58C] mb-2">
                          Menu Page {meta.pdfPage} · {items.length} Selection{items.length === 1 ? '' : 's'}
                        </span>
                        <h3 className="font-display text-2xl sm:text-4xl text-[#F8F2E4] tracking-[0.05em] uppercase">
                          {meta.name}
                        </h3>
                        <p className="font-editorial italic text-lg text-[#E9DFC8]/90 mt-1 max-w-2xl">
                          {meta.subtitle}
                        </p>
                      </div>
                      {(meta.id === 'mandi' || meta.id === 'special-thalis') && (
                        <div className="inline-flex items-center gap-2 self-start sm:self-end px-4 py-2 rounded-full bg-[#D4AF5A]/20 border border-[#F0D58C]/45 text-[#F0D58C] text-[11px] font-semibold tracking-wider uppercase shrink-0">
                          <Users className="w-3.5 h-3.5" />
                          <span>Choose Portion on Any Card</span>
                        </div>
                      )}
                    </div>
                  </div>
                  </ScrollReveal>

                  {/* Dish Cards */}
                  {showSubHeaders ? (
                    <div className="space-y-9">
                      {subCats.map((sub) => {
                        const subItems = items.filter((i) => (i.subCategory || '') === sub);
                        return (
                          <div key={sub || 'default'}>
                            {sub && (
                              <div className="flex items-center gap-4 mb-5">
                                <h4 className="font-display text-lg sm:text-xl text-[#06352C] tracking-[0.08em] uppercase shrink-0">
                                  {sub}
                                </h4>
                                <div className="h-[1px] flex-1 bg-gradient-to-r from-[#C89F45] to-transparent" />
                                <span className="text-xs font-medium text-[#7A6B52] shrink-0">
                                  {subItems.length} items
                                </span>
                              </div>
                            )}
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                              {subItems.map((item) => (
                                <MenuItemCard
                                  key={item.id}
                                  item={item}
                                  highlighted={highlightedItemId === item.id}
                                  getQuantity={getQuantity}
                                  onAdd={onAdd}
                                  onUpdateQty={onUpdateQty}
                                />
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {items.map((item) => (
                        <MenuItemCard
                          key={item.id}
                          item={item}
                          highlighted={highlightedItemId === item.id}
                          getQuantity={getQuantity}
                          onAdd={onAdd}
                          onUpdateQty={onUpdateQty}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="royal-tile-border" />
    </section>
  );
};
