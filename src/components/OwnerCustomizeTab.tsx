import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  LayoutGrid,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  Type,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { FESTIVAL_PRESETS } from '../data/festivals';
import { getCelebrationYear } from './FestivalOverlay';
import type { CardRadiusId, CardStyleId, SeatingSpaceItem, WebsiteContentConfig } from '../types/store';

type SubSection = 'festivals' | 'texts' | 'cards' | 'tables' | 'extras';

export const OwnerCustomizeTab: React.FC<{ flash: (msg: string) => void }> = ({ flash }) => {
  const { theme, menuItems, formatPrice, updateTheme, addMenuItem } = useStore();
  const [section, setSection] = useState<SubSection>('festivals');

  // Table/Space form
  const [spaceName, setSpaceName] = useState('');
  const [spaceCap, setSpaceCap] = useState('4–8 Guests');
  const [spaceBadge, setSpaceBadge] = useState('VIP');
  const [spaceDesc, setSpaceDesc] = useState('');
  const [newTimeSlot, setNewTimeSlot] = useState('');
  const [newOccasion, setNewOccasion] = useState('');

  // Quick-add Extra creator
  const [extraName, setExtraName] = useState('');
  const [extraPrice, setExtraPrice] = useState('40');
  const [extraDiet, setExtraDiet] = useState<'veg' | 'non-veg'>('veg');
  const [pickExtraId, setPickExtraId] = useState('');

  const content = theme.content;
  const updateContent = (patch: Partial<WebsiteContentConfig>) => {
    updateTheme({ content: { ...content, ...patch } });
  };

  const handleApplyFestival = (id: string) => {
    const preset = FESTIVAL_PRESETS.find((f) => f.id === id);
    if (!preset) return;
    const year = getCelebrationYear();
    const greeting =
      preset.id === 'new-year'
        ? `Happy New Year ${year} — Celebrate With Royal Feasts!`
        : preset.greeting;
    const announcement =
      preset.id === 'new-year'
        ? `🎆 Happy New Year ${year}! Pre-order Grand Family Mandi & Thali Platters · Use ROYAL10 for 10% OFF`
        : preset.announcement;
    updateTheme({
      festival: preset.id,
      ...preset.colors,
      festivalGreeting: greeting,
      festivalEffects: true,
      announcementText: announcement,
      showAnnouncement: true,
    });
    flash(
      preset.id === 'new-year'
        ? `Happy New Year ${year} banner, fireworks & 3D stickers are now LIVE!`
        : `Applied ${preset.name} festival animations, banner & 3D stickers!`
    );
  };

  const handleAddSpace = (e: React.FormEvent) => {
    e.preventDefault();
    if (!spaceName.trim()) return;
    const item: SeatingSpaceItem = {
      id: `space-${Date.now()}`,
      name: spaceName.trim(),
      capacity: spaceCap.trim() || '2–6 Guests',
      badge: spaceBadge.trim() || 'Dining',
      description: spaceDesc.trim() || 'Curated family seating inside Arab Street.',
    };
    updateTheme({ seatingSpaces: [...(theme.seatingSpaces || []), item] });
    setSpaceName('');
    setSpaceDesc('');
    flash(`Added dining space "${item.name}"!`);
  };

  const handleDeleteSpace = (id: string) => {
    updateTheme({ seatingSpaces: (theme.seatingSpaces || []).filter((s) => s.id !== id) });
    flash('Removed dining space.');
  };

  const handleAddSlot = () => {
    const val = newTimeSlot.trim();
    if (!val) return;
    if ((theme.reservationTimeSlots || []).includes(val)) return;
    updateTheme({ reservationTimeSlots: [...(theme.reservationTimeSlots || []), val] });
    setNewTimeSlot('');
    flash(`Added time slot "${val}"`);
  };

  const handleAddOccasion = () => {
    const val = newOccasion.trim();
    if (!val) return;
    if ((theme.reservationOccasions || []).includes(val)) return;
    updateTheme({ reservationOccasions: [...(theme.reservationOccasions || []), val] });
    setNewOccasion('');
    flash(`Added occasion "${val}"`);
  };

  const currentExtras = (theme.quickAddExtraIds || [])
    .map((id) => menuItems.find((m) => m.id === id))
    .filter((m): m is NonNullable<typeof m> => Boolean(m));

  const handleAddExtraFromMenu = () => {
    if (!pickExtraId) return;
    if ((theme.quickAddExtraIds || []).includes(pickExtraId)) return;
    updateTheme({ quickAddExtraIds: [...(theme.quickAddExtraIds || []), pickExtraId] });
    setPickExtraId('');
    flash('Added item to Cart Quick-Add Extras!');
  };

  const handleCreateQuickExtra = (e: React.FormEvent) => {
    e.preventDefault();
    if (!extraName.trim()) return;
    const created = addMenuItem({
      name: extraName.trim(),
      category: 'extras',
      dietary: extraDiet,
      price: Math.max(1, Number(extraPrice) || 30),
      description: 'Fresh add-on side prepared to order.',
      inStock: true,
    });
    updateTheme({ quickAddExtraIds: [...(theme.quickAddExtraIds || []), created.id] });
    setExtraName('');
    flash(`Created "${created.name}" & added to Cart Extras!`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl uppercase tracking-wide" style={{ color: theme.accentBright }}>
          Site CMS, Festivals &amp; Full Customization
        </h2>
        <p className="text-xs text-white/65 mt-1">
          Edit every text, button, dialogue box, card style, table &amp; timing, Cart Quick-Add extras (onions, mayo, sauces), and launch instant Festival Themes!
        </p>
      </div>

      {/* Sub-Navigation Pills */}
      <div className="flex flex-wrap gap-2">
        {([
          { id: 'festivals', label: 'Festivals & Seasons', icon: Sparkles },
          { id: 'texts', label: 'Texts, Buttons & Dialogues', icon: Type },
          { id: 'cards', label: 'Card Style & Design', icon: LayoutGrid },
          { id: 'tables', label: 'Tables & Timings', icon: Calendar },
          { id: 'extras', label: 'Cart Extras (Mayo/Onions)', icon: ShoppingBag },
        ] as const).map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                active
                  ? 'text-[#031E19] border-transparent shadow-md'
                  : 'bg-black/25 text-white/80 border-white/15 hover:border-white/35'
              }`}
              style={active ? { backgroundColor: theme.accentBright } : undefined}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================== 1. FESTIVALS & SEASONS ==================== */}
      {section === 'festivals' && (
        <div className="space-y-4">
          <div className="rounded-2xl p-4 bg-black/25 border border-white/12 flex flex-wrap items-center justify-between gap-3 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={theme.festivalEffects !== false}
                onChange={(e) => updateTheme({ festivalEffects: e.target.checked })}
                className="accent-[#D4AF5A]"
              />
              <span>Enable ambient falling Festival Effects (crescents, snowflakes, gold sparkles, Holi colors)</span>
            </label>
            <span className="text-[11px] font-mono text-[#F0D58C] uppercase">
              Active: {theme.festival || 'none'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FESTIVAL_PRESETS.map((fest) => {
              const active = (theme.festival || 'none') === fest.id;
              return (
                <button
                  key={fest.id}
                  type="button"
                  onClick={() => handleApplyFestival(fest.id)}
                  className={`p-5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                    active
                      ? 'border-[#F0D58C] bg-white/12 ring-2 ring-[#F0D58C]/50'
                      : 'border-white/15 bg-black/25 hover:border-white/40'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="text-2xl">{fest.emoji}</span>
                      <div className="flex gap-1">
                        {fest.swatches.map((hex) => (
                          <span
                            key={hex}
                            className="w-5 h-5 rounded-full border border-white/25"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base text-white">{fest.name}</span>
                      {active && <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-white/65 mt-1 leading-relaxed">{fest.tagline}</p>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-white/10 text-[10px] text-[#F0D58C] truncate">
                    {fest.greeting || 'Standard classic palace look'}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl p-4 bg-black/25 border border-white/12 text-xs space-y-2">
            <label className="text-white/70 font-semibold block">
              Custom Festival Greeting Badge (shown above Hero headline)
            </label>
            <input
              value={theme.festivalGreeting || ''}
              onChange={(e) => updateTheme({ festivalGreeting: e.target.value })}
              placeholder="e.g., Eid Mubarak! Special Mutton Mandi Pre-Orders Open"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/20 text-white"
            />
          </div>
        </div>
      )}

      {/* ==================== 2. TEXTS, BUTTONS & DIALOGUES ==================== */}
      {section === 'texts' && (
        <div className="rounded-2xl p-5 bg-black/25 border border-white/12 space-y-5 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {([
              ['heroEyebrow', 'Hero Welcome Line'],
              ['heroPrimaryBtn', 'Hero Primary Button Text'],
              ['heroSecondaryBtn', 'Hero Secondary Button Text'],
              ['navBookBtn', 'Navbar Book Button Text'],
              ['addToCartBtn', 'Dish Card Add Button Text'],
              ['cartExtrasHeading', 'Cart Extras Section Title'],
              ['cartCheckoutBtn', 'Cart Checkout Button Text'],
              ['checkoutConfirmBtn', 'Checkout Confirm Button Text'],
              ['checkoutDoneTitle', 'Order Completed Dialogue Title'],
              ['checkoutDoneBtn', 'Order Completed Button Text'],
              ['signatureEyebrow', 'Signature Section Eyebrow'],
              ['signatureTitle', 'Signature Section Heading'],
              ['menuEyebrow', 'Menu Section Eyebrow'],
              ['menuTitle', 'Menu Section Heading'],
              ['reservationTitle', 'Reservation Modal Title'],
              ['reservationDoneTitle', 'Reservation Confirmed Title'],
            ] as [keyof WebsiteContentConfig, string][]).map(([key, label]) => (
              <div key={key}>
                <label className="text-white/65 block mb-1">{label}</label>
                <input
                  value={content[key]}
                  onChange={(e) => updateContent({ [key]: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-black/40 border border-white/20 text-white"
                />
              </div>
            ))}
          </div>

          <div className="space-y-3 pt-2 border-t border-white/10">
            <div>
              <label className="text-white/65 block mb-1">Hero Main Description</label>
              <textarea
                rows={2}
                value={content.heroDescription}
                onChange={(e) => updateContent({ heroDescription: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-black/40 border border-white/20 text-white"
              />
            </div>
            <div>
              <label className="text-white/65 block mb-1">Menu Section Subtitle</label>
              <textarea
                rows={2}
                value={content.menuSubtitle}
                onChange={(e) => updateContent({ menuSubtitle: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-black/40 border border-white/20 text-white"
              />
            </div>
            <div>
              <label className="text-white/65 block mb-1">Ambiance Quote</label>
              <input
                value={content.ambianceQuote}
                onChange={(e) => updateContent({ ambianceQuote: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-black/40 border border-white/20 text-white"
              />
            </div>
          </div>
          <p className="text-[11px] text-emerald-300">
            All text changes save automatically and appear live across your website!
          </p>
        </div>
      )}

      {/* ==================== 3. CARD STYLE & DESIGN ==================== */}
      {section === 'cards' && (
        <div className="space-y-5 text-xs">
          <div className="rounded-2xl p-5 bg-black/25 border border-white/12 space-y-3">
            <h3 className="font-display text-sm uppercase tracking-wider" style={{ color: theme.accentBright }}>
              Menu &amp; Showcase Card Style
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {([
                { id: 'elevated' as CardStyleId, name: 'Elevated Luxury', desc: 'Crisp cream paper, soft lift & gold hover.' },
                { id: 'glass' as CardStyleId, name: 'Frosted Glass', desc: 'Translucent blur card with glossy edge light.' },
                { id: 'flat' as CardStyleId, name: 'Minimal Editorial', desc: 'Clean flat lines with subtle border.' },
                { id: 'royal-frame' as CardStyleId, name: 'Royal Gold Frame', desc: 'Double brass border ornate palace feel.' },
              ]).map((c) => {
                const active = (theme.cardStyle || 'elevated') === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      updateTheme({ cardStyle: c.id });
                      flash(`Card style set to ${c.name}!`);
                    }}
                    className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                      active ? 'border-[#F0D58C] bg-white/12 ring-1 ring-[#F0D58C]' : 'border-white/15 bg-black/25'
                    }`}
                  >
                    <div className="font-display text-sm text-white">{c.name}</div>
                    <p className="text-[11px] text-white/60 mt-1">{c.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl p-5 bg-black/25 border border-white/12 space-y-3">
            <h3 className="font-display text-sm uppercase tracking-wider" style={{ color: theme.accentBright }}>
              Card Corner Radius
            </h3>
            <div className="flex flex-wrap gap-3">
              {([
                { id: 'sharp' as CardRadiusId, label: 'Sharp Royal (8px)', rad: '8px' },
                { id: 'balanced' as CardRadiusId, label: 'Balanced (16px)', rad: '16px' },
                { id: 'plush' as CardRadiusId, label: 'Plush Rounded (26px)', rad: '26px' },
              ]).map((r) => {
                const active = (theme.cardRadius || 'balanced') === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      updateTheme({ cardRadius: r.id });
                      flash(`Card corners set to ${r.label}`);
                    }}
                    style={{ borderRadius: r.rad }}
                    className={`px-5 py-3 border text-xs font-semibold cursor-pointer transition-all ${
                      active ? 'bg-white text-black border-white' : 'bg-black/30 text-white/80 border-white/20'
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 4. TABLES, TIMINGS & OCCASIONS ==================== */}
      {section === 'tables' && (
        <div className="space-y-5 text-xs">
          {/* Dining Spaces / Tables */}
          <div className="rounded-2xl p-5 bg-black/25 border border-white/12 space-y-4">
            <h3 className="font-display text-sm uppercase tracking-wider" style={{ color: theme.accentBright }}>
              Dining Spaces &amp; Private Tables ({(theme.seatingSpaces || []).length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(theme.seatingSpaces || []).map((s) => (
                <div key={s.id} className="p-3.5 rounded-xl bg-white/5 border border-white/10 flex justify-between gap-3">
                  <div>
                    <div className="font-display text-sm text-white">
                      {s.name}{' '}
                      <span className="text-[10px] font-sans px-2 py-0.5 rounded bg-[#D4AF5A]/20 text-[#F0D58C] ml-1">
                        {s.badge}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#F0D58C]">{s.capacity}</div>
                    <div className="text-[11px] text-white/60 mt-0.5">{s.description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteSpace(s.id)}
                    className="text-white/40 hover:text-rose-300 shrink-0 cursor-pointer"
                    title="Delete table space"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddSpace} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-3 border-t border-white/10">
              <input
                value={spaceName}
                onChange={(e) => setSpaceName(e.target.value)}
                placeholder="New Table/Space Name *"
                className="px-3 py-2 rounded-lg bg-black/40 border border-white/20 text-white"
              />
              <input
                value={spaceCap}
                onChange={(e) => setSpaceCap(e.target.value)}
                placeholder="Capacity (e.g. 4–10 Guests)"
                className="px-3 py-2 rounded-lg bg-black/40 border border-white/20 text-white"
              />
              <input
                value={spaceBadge}
                onChange={(e) => setSpaceBadge(e.target.value)}
                placeholder="Badge (e.g. Rooftop VIP)"
                className="px-3 py-2 rounded-lg bg-black/40 border border-white/20 text-white"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 py-2 rounded-lg font-bold text-[#031E19] cursor-pointer"
                style={{ backgroundColor: theme.accentBright }}
              >
                <Plus className="w-3.5 h-3.5" /> Add Space
              </button>
              <input
                value={spaceDesc}
                onChange={(e) => setSpaceDesc(e.target.value)}
                placeholder="Short description of this table or majlis…"
                className="sm:col-span-4 px-3 py-2 rounded-lg bg-black/40 border border-white/20 text-white"
              />
            </form>
          </div>

          {/* Time Slots & Max Guests */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl p-5 bg-black/25 border border-white/12 space-y-3">
              <div className="flex items-center gap-2 font-display text-sm uppercase tracking-wider" style={{ color: theme.accentBright }}>
                <Clock className="w-4 h-4" /> Reservation Time Slots
              </div>
              <div className="flex flex-wrap gap-2">
                {(theme.reservationTimeSlots || []).map((slot) => (
                  <span
                    key={slot}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/8 border border-white/15"
                  >
                    {slot}
                    <button
                      type="button"
                      onClick={() =>
                        updateTheme({
                          reservationTimeSlots: (theme.reservationTimeSlots || []).filter((x) => x !== slot),
                        })
                      }
                      className="text-white/50 hover:text-rose-300 cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={newTimeSlot}
                  onChange={(e) => setNewTimeSlot(e.target.value)}
                  placeholder="e.g. 11:00 PM or 4:30 AM Suhoor"
                  className="flex-1 px-3 py-2 rounded-lg bg-black/40 border border-white/20 text-white"
                />
                <button
                  type="button"
                  onClick={handleAddSlot}
                  className="px-4 py-2 rounded-lg font-bold text-[#031E19] cursor-pointer"
                  style={{ backgroundColor: theme.accentBright }}
                >
                  Add
                </button>
              </div>
            </div>

            <div className="rounded-2xl p-5 bg-black/25 border border-white/12 space-y-3">
              <div className="font-display text-sm uppercase tracking-wider" style={{ color: theme.accentBright }}>
                Occasions &amp; Max Party Size
              </div>
              <div className="flex flex-wrap gap-2">
                {(theme.reservationOccasions || []).map((occ) => (
                  <span
                    key={occ}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/8 border border-white/15"
                  >
                    {occ}
                    <button
                      type="button"
                      onClick={() =>
                        updateTheme({
                          reservationOccasions: (theme.reservationOccasions || []).filter((x) => x !== occ),
                        })
                      }
                      className="text-white/50 hover:text-rose-300 cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={newOccasion}
                  onChange={(e) => setNewOccasion(e.target.value)}
                  placeholder="e.g. Iftar Party / New Year Eve"
                  className="flex-1 px-3 py-2 rounded-lg bg-black/40 border border-white/20 text-white"
                />
                <button
                  type="button"
                  onClick={handleAddOccasion}
                  className="px-4 py-2 rounded-lg font-bold text-[#031E19] cursor-pointer"
                  style={{ backgroundColor: theme.accentBright }}
                >
                  Add
                </button>
              </div>
              <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                <span>Max Guests per Reservation:</span>
                <input
                  type="number"
                  min={4}
                  max={100}
                  value={theme.maxGuests || 16}
                  onChange={(e) => updateTheme({ maxGuests: Math.max(4, Number(e.target.value) || 16) })}
                  className="w-20 px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/20 text-right font-mono"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 5. CART QUICK-ADD EXTRAS ==================== */}
      {section === 'extras' && (
        <div className="space-y-5 text-xs">
          <div className="rounded-2xl p-5 bg-black/25 border border-white/12 space-y-4">
            <h3 className="font-display text-sm uppercase tracking-wider" style={{ color: theme.accentBright }}>
              Current Cart Quick-Add Extras ({currentExtras.length})
            </h3>
            <p className="text-white/60">
              These items appear inside the customer's Order Bag as one-tap add-ons (like extra onions, mayonnaise, nuts, naan, etc.).
            </p>
            <div className="flex flex-wrap gap-2.5">
              {currentExtras.map((ex) => (
                <div
                  key={ex.id}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/8 border border-[#D4AF5A]/35"
                >
                  <span className="font-semibold text-white">{ex.name}</span>
                  <span className="text-[#F0D58C] tabular-nums">{formatPrice(ex.price ?? 0)}</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateTheme({
                        quickAddExtraIds: (theme.quickAddExtraIds || []).filter((id) => id !== ex.id),
                      })
                    }
                    className="text-white/45 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-white/10 flex flex-wrap gap-2">
              <select
                value={pickExtraId}
                onChange={(e) => setPickExtraId(e.target.value)}
                className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-black/40 border border-white/20 text-white cursor-pointer"
              >
                <option value="">Choose any existing menu item to show in Cart Extras…</option>
                {menuItems.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({formatPrice(m.price ?? m.variants?.[0]?.price ?? 0)})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddExtraFromMenu}
                className="px-5 py-2 rounded-lg font-bold text-[#031E19] cursor-pointer"
                style={{ backgroundColor: theme.accentBright }}
              >
                + Add to Strip
              </button>
            </div>
          </div>

          <form onSubmit={handleCreateQuickExtra} className="rounded-2xl p-5 bg-black/25 border border-white/12 space-y-3">
            <h3 className="font-display text-sm uppercase tracking-wider" style={{ color: theme.accentBright }}>
              Create Brand-New Extra (e.g. Spicy Onion Salad, Garlic Mayo)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                value={extraName}
                onChange={(e) => setExtraName(e.target.value)}
                placeholder="Extra Name (e.g. Extra Mint Chutney)"
                className="sm:col-span-2 px-3 py-2 rounded-lg bg-black/40 border border-white/20 text-white"
              />
              <input
                type="number"
                value={extraPrice}
                onChange={(e) => setExtraPrice(e.target.value)}
                placeholder="Price"
                className="px-3 py-2 rounded-lg bg-black/40 border border-white/20 text-white tabular-nums"
              />
              <select
                value={extraDiet}
                onChange={(e) => setExtraDiet(e.target.value as 'veg' | 'non-veg')}
                className="px-3 py-2 rounded-lg bg-black/40 border border-white/20 text-white cursor-pointer"
              >
                <option value="veg">Pure Veg</option>
                <option value="non-veg">Non-Veg</option>
              </select>
            </div>
            <button
              type="submit"
              className="px-6 py-2 rounded-lg font-bold text-[#031E19] cursor-pointer"
              style={{ backgroundColor: theme.accentBright }}
            >
              Create &amp; Show in Cart Extras
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
