import React, { useState } from 'react';
import {
  ArrowRight,
  Bike,
  Check,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Store,
  Tag,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { QUICK_ADD_EXTRA_IDS, type MenuItem } from '../data/menu';
import { useStore } from '../context/StoreContext';
import type { CartItem, OrderMode, SpiceLevel } from '../types/order';
import { DietaryBadge } from './Ornaments';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  orderMode: OrderMode;
  onOrderModeChange: (mode: OrderMode) => void;
  spiceLevel: SpiceLevel;
  onSpiceLevelChange: (level: SpiceLevel) => void;
  notes: string;
  onNotesChange: (notes: string) => void;
  appliedPromo: string | null;
  onApplyPromo: (code: string | null) => void;
  onUpdateQty: (itemId: string, variantId: string | undefined, delta: number) => void;
  onAddExtra: (item: MenuItem) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
  onProceedCheckout: () => void;
  pricing: {
    subtotal: number;
    discount: number;
    serviceCharge: number;
    deliveryFee: number;
    packagingFee: number;
    gst: number;
    total: number;
  };
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  items,
  orderMode,
  onOrderModeChange,
  spiceLevel,
  onSpiceLevelChange,
  notes,
  onNotesChange,
  appliedPromo,
  onApplyPromo,
  onUpdateQty,
  onAddExtra,
  onRemoveItem,
  onClearCart,
  onProceedCheckout,
  pricing,
}) => {
  const { menuItems, billing, theme, formatPrice } = useStore();
  const [promoInput, setPromoInput] = useState('');
  const [promoMsg, setPromoMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!open) return null;

  const extraIds = theme.quickAddExtraIds?.length ? theme.quickAddExtraIds : QUICK_ADD_EXTRA_IDS;
  const extras = extraIds.map((id) =>
    menuItems.find((m) => m.id === id && m.inStock !== false)
  ).filter((x): x is MenuItem => Boolean(x));

  const activePromos = billing.promoCodes.filter((p) => p.enabled);

  const freeDeliveryRemaining = Math.max(
    0,
    billing.freeDeliveryThreshold - pricing.subtotal
  );

  const handleApplyPromo = (codeRaw?: string) => {
    const code = (codeRaw ?? promoInput).trim().toUpperCase();
    const rule = activePromos.find((p) => p.code === code);
    if (!rule) {
      setPromoMsg({
        type: 'err',
        text: activePromos.length
          ? `Try ${activePromos.map((p) => p.code).join(' or ')}`
          : 'No active promo codes right now.',
      });
      return;
    }
    if (pricing.subtotal < rule.minOrder) {
      setPromoMsg({
        type: 'err',
        text: `Add ${formatPrice(rule.minOrder - pricing.subtotal)} more to unlock ${code}`,
      });
      return;
    }
    onApplyPromo(code);
    setPromoInput(code);
    setPromoMsg({ type: 'ok', text: `${code} applied!` });
  };

  const buildWhatsAppLink = () => {
    const lines = [
      `*${theme.restaurantName} — ${theme.restaurantSubtitle}*`,
      `Mode: ${orderMode.toUpperCase()} | Spice: ${spiceLevel}`,
      '',
      '*Order Items:*',
      ...items.map(
        (i) =>
          `• ${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ''} × ${i.quantity} = ${formatPrice(
            i.price * i.quantity
          )}`
      ),
      '',
      `Subtotal: ${formatPrice(pricing.subtotal)}`,
      pricing.discount > 0 ? `Discount (${appliedPromo}): -${formatPrice(pricing.discount)}` : '',
      pricing.serviceCharge > 0
        ? `Service Charge (${billing.serviceChargeRate}%): ${formatPrice(pricing.serviceCharge)}`
        : '',
      pricing.gst > 0 ? `GST (${billing.gstRate}%): ${formatPrice(pricing.gst)}` : '',
      pricing.deliveryFee > 0 ? `Delivery: ${formatPrice(pricing.deliveryFee)}` : '',
      pricing.packagingFee > 0 ? `Packaging: ${formatPrice(pricing.packagingFee)}` : '',
      `*Total: ${formatPrice(pricing.total)}*`,
      notes ? `Notes: ${notes}` : '',
    ].filter(Boolean);

    return `https://wa.me/${theme.whatsappNumber}?text=${encodeURIComponent(
      lines.join('\n')
    )}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-[#02120E]/75 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Panel - Liquid Glass */}
      <aside
        className="relative z-10 w-full max-w-md text-[#F8F2E4] h-full shadow-[-20px_0_60px_rgba(0,0,0,0.6)] border-l border-[#D4AF5A]/40 flex flex-col liquid-glass animate-drawer-in"
        style={{ backgroundColor: `${theme.bgPrimary}CC` }}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#D4AF5A]/25 bg-[#031E19] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#D4AF5A]/15 border border-[#D4AF5A]/45 flex items-center justify-center text-[#F0D58C]">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-lg text-[#F0D58C] tracking-wider uppercase">
                Your Royal Order
              </h3>
              <p className="text-[11px] text-[#C8BEAA]">
                {items.reduce((s, i) => s + i.quantity, 0)} items selected
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                onClick={onClearCart}
                className="text-[11px] text-[#C8BEAA] hover:text-[#F0D58C] underline underline-offset-4 mr-1 cursor-pointer"
              >
                Clear
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-full border border-[#D4AF5A]/30 text-[#F0D58C] hover:bg-[#D4AF5A]/15 cursor-pointer"
              aria-label="Close order bag"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Order Mode Switch */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#031E19] border border-[#D4AF5A]/20">
            {([
              { id: 'delivery', label: 'Delivery', icon: Bike },
              { id: 'dine-in', label: 'Dine-In', icon: UtensilsCrossed },
              { id: 'pickup', label: 'Pickup', icon: Store },
            ] as const).map((m) => {
              const Icon = m.icon;
              const active = orderMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onOrderModeChange(m.id)}
                  className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 py-2.5 rounded-xl text-[11px] font-semibold tracking-wide transition-all cursor-pointer ${
                    active
                      ? 'bg-[#D4AF5A] text-[#031E19] shadow-sm'
                      : 'text-[#C8BEAA] hover:text-[#F8F2E4]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          {items.length === 0 ? (
            <div className="text-center py-16 px-4">
              <div className="w-16 h-16 mx-auto mb-5 rounded-full border border-[#D4AF5A]/35 bg-[#073D33] flex items-center justify-center text-[#F0D58C]/70">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <h4 className="font-display text-xl text-[#F8F2E4] mb-2">
                Your royal platter is empty
              </h4>
              <p className="text-sm text-[#C8BEAA] mb-6 leading-relaxed">
                Explore our signature Mandis, smoky Tandoor Kebabs, Dum Biryanis, and Special Thalis to begin your order.
              </p>
              <a
                href="#menu"
                onClick={onClose}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#D4AF5A] text-[#031E19] font-bold text-xs uppercase tracking-widest"
              >
                Browse Full Menu
              </a>
            </div>
          ) : (
            <>
              {/* Free Delivery Meter */}
              {orderMode === 'delivery' && (
                <div className="rounded-2xl p-3.5 bg-[#073D33]/70 border border-[#D4AF5A]/25">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="text-[#E9DFC8]">
                      {freeDeliveryRemaining > 0
                        ? `Add ${formatPrice(freeDeliveryRemaining)} more for complimentary delivery`
                        : 'Complimentary Royal Delivery unlocked!'}
                    </span>
                    <span className="font-semibold text-[#F0D58C] tabular-nums">
                      {Math.min(
                        100,
                        Math.round((pricing.subtotal / Math.max(1, billing.freeDeliveryThreshold)) * 100)
                      )}
                      %
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#031E19] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#C2973D] to-[#F0D58C] transition-all duration-500"
                      style={{
                        width: `${Math.min(
                          100,
                          (pricing.subtotal / Math.max(1, billing.freeDeliveryThreshold)) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Cart Items */}
              <div className="space-y-3">
                {items.map((item) => (
                  <div
                    key={item.key}
                    className="rounded-2xl p-4 bg-[#073D33]/55 border border-[#D4AF5A]/20 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="mt-1">
                        <DietaryBadge dietary={item.dietary} />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-medium text-sm text-[#F8F2E4] leading-snug">
                          {item.name}
                        </h4>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#C8BEAA] mt-0.5">
                          {item.variantLabel && (
                            <span className="text-[#F0D58C] font-medium">
                              {item.variantLabel}
                              {item.serves ? ` · ${item.serves}` : ''}
                            </span>
                          )}
                          <span className="tabular-nums">{formatPrice(item.price)} each</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.key)}
                          className="mt-2 inline-flex items-center gap-1 text-[10px] text-[#C8BEAA]/70 hover:text-[#F0D58C] cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Remove
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <div className="text-sm font-bold text-[#F0D58C] tabular-nums">
                        {formatPrice(item.price * item.quantity)}
                      </div>
                      <div className="inline-flex items-center rounded-full bg-[#031E19] border border-[#D4AF5A]/45 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.itemId, item.variantId, -1)}
                          className="px-2.5 py-1 text-[#F0D58C] hover:bg-[#0B4D40] cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-2 text-xs font-bold tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.itemId, item.variantId, 1)}
                          className="px-2.5 py-1 text-[#F0D58C] hover:bg-[#0B4D40] cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Quick Add Extras & Breads */}
              <div>
                <h5 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F0D58C] mb-3">
                  {theme.content.cartExtrasHeading}
                </h5>
                <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                  {extras.map((extra) => (
                    <button
                      key={extra.id}
                      type="button"
                      onClick={() => onAddExtra(extra)}
                      className="shrink-0 w-36 rounded-2xl p-3 bg-[#031E19]/80 border border-[#D4AF5A]/25 hover:border-[#F0D58C] text-left transition-all cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <DietaryBadge dietary={extra.dietary} />
                        <span className="text-[11px] font-bold text-[#F0D58C] tabular-nums">
                          {formatPrice(extra.price ?? 0)}
                        </span>
                      </div>
                      <div className="text-xs font-medium text-[#F8F2E4] truncate">
                        {extra.name}
                      </div>
                      <div className="text-[10px] text-[#D4AF5A] mt-1 inline-flex items-center gap-0.5 font-semibold">
                        <Plus className="w-2.5 h-2.5" /> Quick Add
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Spice Level & Kitchen Notes */}
              <div className="space-y-3">
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C8BEAA] block mb-2">
                    Spice Preference
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['Mild', 'Medium', 'Royal Spicy'] as SpiceLevel[]).map((level) => (
                      <button
                        key={level}
                        type="button"
                        onClick={() => onSpiceLevelChange(level)}
                        className={`py-2 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                          spiceLevel === level
                            ? 'bg-[#C89F45] text-[#031E19] border-[#F0D58C]'
                            : 'bg-[#031E19]/60 text-[#E9DFC8] border-[#D4AF5A]/25 hover:border-[#D4AF5A]'
                        }`}
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="kitchen-notes"
                    className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C8BEAA] block mb-1.5"
                  >
                    Chef / Delivery Instructions
                  </label>
                  <textarea
                    id="kitchen-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => onNotesChange(e.target.value)}
                    placeholder="Extra raita, less oil, no cashews, ring bell…"
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-[#031E19]/80 border border-[#D4AF5A]/25 text-xs text-[#F8F2E4] placeholder:text-[#C8BEAA]/50 focus:outline-none focus:border-[#F0D58C]"
                  />
                </div>
              </div>

              {/* Promo Code */}
              <div className="rounded-2xl p-4 bg-[#031E19]/75 border border-[#D4AF5A]/25 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F0D58C]">
                  <Tag className="w-3.5 h-3.5" />
                  <span>Royal Offers &amp; Promo Code</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    placeholder="Enter ROYAL10 or MAJLIS150"
                    className="flex-1 px-3.5 py-2 rounded-full bg-[#042A23] border border-[#D4AF5A]/30 text-xs text-[#F8F2E4] placeholder:text-[#C8BEAA]/50 focus:outline-none focus:border-[#F0D58C] uppercase"
                  />
                  <button
                    type="button"
                    onClick={() => handleApplyPromo()}
                    className="px-4 py-2 rounded-full bg-[#D4AF5A]/20 border border-[#D4AF5A]/50 text-[#F0D58C] text-xs font-semibold hover:bg-[#D4AF5A] hover:text-[#031E19] transition-all cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activePromos.map((p) => (
                    <button
                      key={p.code}
                      type="button"
                      onClick={() => handleApplyPromo(p.code)}
                      className={`text-[10px] px-2.5 py-1 rounded-full border transition-all cursor-pointer ${
                        appliedPromo === p.code
                          ? 'bg-[#1E824C]/25 border-[#1E824C] text-[#9BE7B8]'
                          : 'bg-[#042A23] border-[#D4AF5A]/25 text-[#C8BEAA] hover:border-[#F0D58C]'
                      }`}
                    >
                      {appliedPromo === p.code && <Check className="w-2.5 h-2.5 inline mr-1" />}
                      {p.code}: {p.label}
                    </button>
                  ))}
                </div>
                {promoMsg && (
                  <p
                    className={`text-[11px] ${
                      promoMsg.type === 'ok' ? 'text-[#9BE7B8]' : 'text-[#F6A58A]'
                    }`}
                  >
                    {promoMsg.text}
                  </p>
                )}
              </div>

              {/* Bill Breakdown */}
              <div className="rounded-2xl p-4 bg-[#031E19] border border-[#D4AF5A]/30 space-y-2 text-xs">
                <div className="flex justify-between text-[#E9DFC8]">
                  <span>Item Subtotal</span>
                  <span className="tabular-nums">{formatPrice(pricing.subtotal)}</span>
                </div>
                {pricing.discount > 0 && (
                  <div className="flex justify-between text-[#9BE7B8] font-medium">
                    <span>Promo Discount ({appliedPromo})</span>
                    <span className="tabular-nums">-{formatPrice(pricing.discount)}</span>
                  </div>
                )}
                {pricing.serviceCharge > 0 && (
                  <div className="flex justify-between text-[#C8BEAA]">
                    <span>Service Charge ({billing.serviceChargeRate}%)</span>
                    <span className="tabular-nums">{formatPrice(pricing.serviceCharge)}</span>
                  </div>
                )}
                {orderMode === 'delivery' && (
                  <div className="flex justify-between text-[#C8BEAA]">
                    <span>Delivery Fee</span>
                    <span className="tabular-nums">
                      {pricing.deliveryFee === 0 ? 'FREE' : formatPrice(pricing.deliveryFee)}
                    </span>
                  </div>
                )}
                {pricing.packagingFee > 0 && (
                  <div className="flex justify-between text-[#C8BEAA]">
                    <span>Royal Packaging</span>
                    <span className="tabular-nums">{formatPrice(pricing.packagingFee)}</span>
                  </div>
                )}
                {billing.gstEnabled && (
                  <div className="flex justify-between text-[#C8BEAA]">
                    <span>GST ({billing.gstRate}%)</span>
                    <span className="tabular-nums">{formatPrice(pricing.gst)}</span>
                  </div>
                )}
                <div className="pt-2.5 mt-1 border-t border-[#D4AF5A]/25 flex justify-between text-base font-bold text-[#F0D58C]">
                  <span>Grand Total</span>
                  <span className="tabular-nums">{formatPrice(pricing.total)}</span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Sticky Footer Actions */}
        {items.length > 0 && (
          <div className="p-5 border-t border-[#D4AF5A]/25 bg-[#031E19] space-y-2.5">
            <button
              type="button"
              onClick={onProceedCheckout}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-full bg-gradient-to-r from-[#C89F45] via-[#F0D58C] to-[#C89F45] text-[#031E19] font-bold text-xs tracking-[0.16em] uppercase shadow-[0_10px_28px_rgba(212,175,90,0.3)] hover:brightness-110 transition-all cursor-pointer"
            >
              <span>{theme.content.cartCheckoutBtn} · {formatPrice(pricing.total)}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <a
              href={buildWhatsAppLink()}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full border border-[#25D366]/45 text-[#9BE7B8] hover:bg-[#25D366]/10 text-xs font-semibold tracking-wider transition-all"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Order Summary on WhatsApp</span>
            </a>
          </div>
        )}
      </aside>
    </div>
  );
};
