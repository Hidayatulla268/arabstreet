import React from 'react';
import { CheckCircle2, Clock } from 'lucide-react';
import type { BillingSettings, BillingStyleId, StoreOrder, ThemeSettings } from '../types/store';
import { ArabStreetCrest } from './Ornaments';

interface InvoiceReceiptProps {
  order: StoreOrder;
  billing: BillingSettings;
  theme: ThemeSettings;
  overrideStyle?: BillingStyleId;
}

export const InvoiceReceipt: React.FC<InvoiceReceiptProps> = ({
  order,
  billing,
  theme,
  overrideStyle,
}) => {
  const style = overrideStyle ?? billing.style;
  const sym = billing.currencySymbol;
  const fmt = (n: number) => `${sym}${Math.round(n).toLocaleString('en-IN')}`;

  if (style === 'thermal-pos') {
    return (
      <div className="bg-white text-neutral-900 font-mono text-xs p-5 rounded-xl border border-dashed border-neutral-400 max-w-sm mx-auto shadow-md leading-relaxed">
        <div className="text-center border-b border-dashed border-neutral-400 pb-3 mb-3">
          <div className="font-bold text-base tracking-wider uppercase">{theme.restaurantName}</div>
          <div className="text-[10px] uppercase">{theme.restaurantSubtitle}</div>
          <div className="text-[10px] text-neutral-600 mt-1">{theme.phoneDisplay}</div>
          {billing.gstEnabled && billing.gstin && (
            <div className="text-[10px] text-neutral-600">GSTIN: {billing.gstin}</div>
          )}
        </div>

        <div className="space-y-0.5 text-[11px] border-b border-dashed border-neutral-400 pb-2.5 mb-2.5">
          <div className="flex justify-between">
            <span>BILL: {order.orderId}</span>
            <span>{order.placedAt}</span>
          </div>
          <div className="flex justify-between">
            <span>MODE: {order.mode.toUpperCase()}</span>
            <span>SPICE: {order.spiceLevel.toUpperCase()}</span>
          </div>
          <div>CUST: {order.customerName} ({order.customerPhone})</div>
          <div>DEST: {order.addressOrTable}</div>
        </div>

        <div className="border-b border-dashed border-neutral-400 pb-2.5 mb-2.5 space-y-1.5">
          <div className="flex justify-between font-bold text-[10px] uppercase">
            <span>Item × Qty</span>
            <span>Amt</span>
          </div>
          {order.items.map((it) => (
            <div key={it.key} className="flex justify-between gap-2 text-[11px]">
              <span className="truncate">
                {it.name}
                {it.variantLabel ? ` (${it.variantLabel})` : ''} ×{it.quantity}
              </span>
              <span className="shrink-0 tabular-nums">{fmt(it.price * it.quantity)}</span>
            </div>
          ))}
        </div>

        <div className="space-y-1 text-[11px] border-b border-dashed border-neutral-400 pb-2.5 mb-2.5">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span className="tabular-nums">{fmt(order.subtotal)}</span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between">
              <span>Discount {order.promoCode ? `(${order.promoCode})` : ''}</span>
              <span className="tabular-nums">-{fmt(order.discount)}</span>
            </div>
          )}
          {order.serviceCharge > 0 && (
            <div className="flex justify-between">
              <span>Service Charge ({billing.serviceChargeRate}%)</span>
              <span className="tabular-nums">{fmt(order.serviceCharge)}</span>
            </div>
          )}
          {order.deliveryFee > 0 && (
            <div className="flex justify-between">
              <span>Delivery</span>
              <span className="tabular-nums">{fmt(order.deliveryFee)}</span>
            </div>
          )}
          {order.packagingFee > 0 && (
            <div className="flex justify-between">
              <span>Packaging</span>
              <span className="tabular-nums">{fmt(order.packagingFee)}</span>
            </div>
          )}
          {order.gst > 0 && (
            <div className="flex justify-between">
              <span>GST ({billing.gstRate}%)</span>
              <span className="tabular-nums">{fmt(order.gst)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-sm pt-1 border-t border-neutral-300">
            <span>TOTAL</span>
            <span className="tabular-nums">{fmt(order.total)}</span>
          </div>
        </div>

        <div className="text-center text-[10px] space-y-1">
          <div className="font-bold">
            PAY: {order.paymentMethod.toUpperCase()} · {order.paymentStatus.toUpperCase()}
          </div>
          {order.transactionRef && <div className="text-neutral-500">REF: {order.transactionRef}</div>}
          <div className="pt-1 text-neutral-600">{billing.footerNote}</div>
        </div>
      </div>
    );
  }

  const isRoyal = style === 'royal-emerald';

  return (
    <div
      className={`rounded-2xl p-5 sm:p-6 border-2 shadow-xl space-y-4 ${
        isRoyal
          ? 'text-[#F8F2E4] border-[#D4AF5A]/60'
          : 'bg-[#F8F2E4] text-[#06352C] border-[#C89F45]'
      }`}
      style={
        isRoyal
          ? {
              background: `linear-gradient(160deg, ${theme.bgMid} 0%, ${theme.bgDeep} 100%)`,
              borderColor: theme.accent,
            }
          : {
              backgroundColor: theme.surfaceLight,
              color: theme.surfaceText,
              borderColor: theme.accent,
            }
      }
    >
      {/* Header */}
      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b ${
          isRoyal ? 'border-white/15' : 'border-black/15'
        }`}
      >
        <div className="flex items-center gap-3">
          <ArabStreetCrest className="w-9 h-9 shrink-0" />
          <div>
            <div
              className="font-display text-lg uppercase tracking-[0.14em]"
              style={isRoyal ? { color: theme.accentBright } : undefined}
            >
              {theme.restaurantName}
            </div>
            <div className={`text-[10px] uppercase tracking-[0.22em] ${isRoyal ? 'text-white/70' : 'opacity-70'}`}>
              {theme.restaurantSubtitle}
              {billing.gstEnabled && billing.gstin ? ` · GSTIN ${billing.gstin}` : ''}
            </div>
          </div>
        </div>

        <div className="sm:text-right">
          <div className="font-mono font-bold text-sm" style={isRoyal ? { color: theme.accentBright } : undefined}>
            {order.orderId}
          </div>
          <div className={`text-[11px] uppercase tracking-wider ${isRoyal ? 'text-white/70' : 'opacity-70'}`}>
            {order.mode} · {order.placedAt}
          </div>
        </div>
      </div>

      {/* Customer & Payment Status Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div>
          <div className={`text-[10px] uppercase tracking-widest ${isRoyal ? 'text-white/55' : 'opacity-60'}`}>
            Guest Details
          </div>
          <div className="font-semibold mt-0.5">{order.customerName}</div>
          <div className="opacity-80">{order.customerPhone}</div>
          <div className="opacity-75 text-[11px] mt-0.5">{order.addressOrTable}</div>
        </div>
        <div className="sm:text-right">
          <div className={`text-[10px] uppercase tracking-widest ${isRoyal ? 'text-white/55' : 'opacity-60'}`}>
            Payment Status
          </div>
          <div className="inline-flex items-center gap-1.5 mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-600/20 text-emerald-500 border border-emerald-500/40">
            {order.paymentStatus === 'paid' ? (
              <CheckCircle2 className="w-3 h-3" />
            ) : (
              <Clock className="w-3 h-3 text-amber-400" />
            )}
            <span className={order.paymentStatus === 'paid' ? '' : 'text-amber-500'}>
              {order.paymentMethod.toUpperCase()} · {order.paymentStatus}
            </span>
          </div>
          {order.transactionRef && (
            <div className={`text-[10px] font-mono mt-1 ${isRoyal ? 'text-white/60' : 'opacity-65'}`}>
              Ref: {order.transactionRef}
            </div>
          )}
        </div>
      </div>

      {/* Items Table */}
      <div
        className={`rounded-xl overflow-hidden border ${
          isRoyal ? 'border-white/15 bg-black/20' : 'border-black/10 bg-white/60'
        }`}
      >
        <div
          className={`grid grid-cols-12 px-3.5 py-2 text-[10px] font-semibold uppercase tracking-widest ${
            isRoyal ? 'bg-white/5 text-white/70' : 'bg-black/5 opacity-70'
          }`}
        >
          <span className="col-span-7">Dish</span>
          <span className="col-span-2 text-center">Qty</span>
          <span className="col-span-3 text-right">Amount</span>
        </div>
        <div className="divide-y divide-current/10 max-h-48 overflow-y-auto">
          {order.items.map((it) => (
            <div key={it.key} className="grid grid-cols-12 px-3.5 py-2 text-xs items-center">
              <span className="col-span-7 pr-2">
                {it.name}
                {it.variantLabel && (
                  <span className="opacity-70 text-[11px]"> ({it.variantLabel})</span>
                )}
              </span>
              <span className="col-span-2 text-center tabular-nums">{it.quantity}</span>
              <span className="col-span-3 text-right font-semibold tabular-nums">
                {fmt(it.price * it.quantity)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Totals */}
      <div className="space-y-1.5 text-xs">
        <div className="flex justify-between opacity-85">
          <span>Subtotal</span>
          <span className="tabular-nums">{fmt(order.subtotal)}</span>
        </div>
        {order.discount > 0 && (
          <div className="flex justify-between text-emerald-400 font-medium">
            <span>Promo Discount {order.promoCode ? `(${order.promoCode})` : ''}</span>
            <span className="tabular-nums">-{fmt(order.discount)}</span>
          </div>
        )}
        {order.serviceCharge > 0 && (
          <div className="flex justify-between opacity-80">
            <span>Service Charge ({billing.serviceChargeRate}%)</span>
            <span className="tabular-nums">{fmt(order.serviceCharge)}</span>
          </div>
        )}
        {order.deliveryFee > 0 && (
          <div className="flex justify-between opacity-80">
            <span>Delivery Fee</span>
            <span className="tabular-nums">{fmt(order.deliveryFee)}</span>
          </div>
        )}
        {order.packagingFee > 0 && (
          <div className="flex justify-between opacity-80">
            <span>Royal Packaging</span>
            <span className="tabular-nums">{fmt(order.packagingFee)}</span>
          </div>
        )}
        {order.gst > 0 && (
          <div className="flex justify-between opacity-80">
            <span>GST ({billing.gstRate}%)</span>
            <span className="tabular-nums">{fmt(order.gst)}</span>
          </div>
        )}
        <div
          className={`flex justify-between pt-2.5 mt-2 border-t text-base font-bold ${
            isRoyal ? 'border-white/20' : 'border-black/15'
          }`}
          style={isRoyal ? { color: theme.accentBright } : undefined}
        >
          <span>Grand Total</span>
          <span className="tabular-nums">{fmt(order.total)}</span>
        </div>
      </div>

      {/* Footer Note */}
      <div
        className={`pt-3 border-t text-center text-[11px] font-editorial italic ${
          isRoyal ? 'border-white/15 text-white/75' : 'border-black/10 opacity-75'
        }`}
      >
        {billing.footerNote}
      </div>
    </div>
  );
};
