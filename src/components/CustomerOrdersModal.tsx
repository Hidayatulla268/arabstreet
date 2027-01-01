import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, LogOut, Mail, Printer, RefreshCw, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  dbGetCustomerOrders,
  dbSendCustomerOtp,
  dbVerifyCustomerOtp,
  getSupabaseClient,
} from '../lib/supabase';
import type { StoreOrder } from '../types/store';
import { ArabStreetCrest } from './Ornaments';
import { printInvoice } from '../utils/printBill';

interface CustomerOrdersModalProps {
  open: boolean;
  onClose: () => void;
}

export const CustomerOrdersModal: React.FC<CustomerOrdersModalProps> = ({ open, onClose }) => {
  const { dbProvider, dbConfig, theme, billing, formatPrice } = useStore();
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const [emailInput, setEmailInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const isSupabase = dbProvider === 'supabase' && Boolean(dbConfig);

  const loadOrders = useCallback(async () => {
    if (!isSupabase) return;
    const client = getSupabaseClient(dbConfig);
    if (!client) return;
    setLoading(true);
    setErr(null);
    try {
      const res = await dbGetCustomerOrders(client);
      setSignedInEmail(res.email);
      setOrders(res.orders);
      if (res.error) setErr(res.error);
    } finally {
      setLoading(false);
    }
  }, [isSupabase, dbConfig]);

  useEffect(() => {
    if (open && isSupabase) {
      void loadOrders();
    }
  }, [open, isSupabase, loadOrders]);

  if (!open) return null;

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = getSupabaseClient(dbConfig);
    if (!client) return;
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await dbSendCustomerOtp(client, emailInput);
      if (!res.ok) {
        setErr(res.error || 'Could not send login code.');
      } else {
        setOtpSent(true);
        setMsg(`We sent a login link / verification code to ${emailInput.trim().toLowerCase()}. Check your inbox (and spam).`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = getSupabaseClient(dbConfig);
    if (!client) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await dbVerifyCustomerOtp(client, emailInput, otpInput);
      if (!res.ok) {
        setErr(res.error || 'Invalid or expired code.');
      } else {
        setOtpInput('');
        setOtpSent(false);
        setMsg(null);
        await loadOrders();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    const client = getSupabaseClient(dbConfig);
    if (client) await client.auth.signOut();
    setSignedInEmail(null);
    setOrders([]);
    setOtpSent(false);
    setMsg(null);
    setErr(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[#02120E]/82 backdrop-blur-md" onClick={onClose} />

      <div
        className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl liquid-glass border border-[#D4AF5A]/50 shadow-[0_30px_90px_rgba(0,0,0,0.75)] text-[#F8F2E4] p-6 sm:p-8 space-y-5"
        style={{ backgroundColor: `${theme.bgPrimary}EB` }}
      >
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full border border-white/25 text-[#F0D58C] hover:bg-white/10 cursor-pointer"
          aria-label="Close my orders"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="text-center space-y-1.5">
          <ArabStreetCrest className="w-10 h-10 mx-auto" />
          <div className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.25em] text-[#F0D58C]">
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Optional Guest Account</span>
          </div>
          <h3 className="font-display text-2xl uppercase tracking-wide" style={{ color: theme.accentBright }}>
            My Past Orders
          </h3>
        </div>

        {!isSupabase ? (
          <p className="text-center text-xs text-white/70 py-6">
            Past order history by email is available when connected to Supabase Auth.
          </p>
        ) : !signedInEmail ? (
          <div className="max-w-sm mx-auto space-y-4">
            <p className="text-xs text-center text-white/75 leading-relaxed">
              Sign in with <strong className="text-white">only your email address</strong> — no password needed! Use the same email you entered when ordering to view your past bills and live payment status.
            </p>

            {!otpSent ? (
              <form onSubmit={handleSendOtp} className="space-y-3">
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#F0D58C]/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-black/35 border border-white/20 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#F0D58C]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3 rounded-full text-[#031E19] font-bold text-xs uppercase tracking-[0.15em] cursor-pointer disabled:opacity-60"
                  style={{
                    background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright})`,
                  }}
                >
                  {busy ? 'Sending…' : 'Send Email Login Code / Link'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-3">
                <input
                  type="text"
                  inputMode="numeric"
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.trim())}
                  placeholder="Enter 6-digit code from email"
                  className="w-full text-center tracking-[0.3em] font-mono text-base px-4 py-3 rounded-xl bg-black/35 border border-[#D4AF5A]/50 text-white placeholder:tracking-normal placeholder:text-xs"
                />
                <button
                  type="submit"
                  disabled={busy || otpInput.length < 6}
                  className="w-full py-3 rounded-full text-[#031E19] font-bold text-xs uppercase tracking-[0.15em] cursor-pointer disabled:opacity-60"
                  style={{
                    background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright})`,
                  }}
                >
                  {busy ? 'Verifying…' : 'Verify & View My Orders'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOtpSent(false);
                    setOtpInput('');
                    setMsg(null);
                  }}
                  className="w-full text-[11px] text-white/60 hover:text-white underline cursor-pointer"
                >
                  Use a different email
                </button>
              </form>
            )}

            {msg && (
              <p className="text-xs text-emerald-200 bg-emerald-500/15 border border-emerald-400/35 px-3.5 py-2.5 rounded-xl text-center">
                {msg}
              </p>
            )}
            {err && (
              <p className="text-xs text-rose-200 bg-rose-500/15 border border-rose-400/35 px-3.5 py-2.5 rounded-xl text-center">
                {err}
              </p>
            )}
            <p className="text-[11px] text-center text-white/50">
              Email login is completely optional — you can always order as a guest.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-black/30 border border-white/12 text-xs">
              <div className="truncate">
                <span className="text-white/55">Signed in as </span>
                <span className="font-semibold text-[#F0D58C]">{signedInEmail}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void loadOrders()}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-white/20 text-white/80 hover:bg-white/10 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} /> Refresh
                </button>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-rose-400/35 text-rose-200 hover:bg-rose-500/15 cursor-pointer"
                >
                  <LogOut className="w-3 h-3" /> Sign Out
                </button>
              </div>
            </div>

            {err && (
              <p className="text-xs text-rose-200 bg-rose-500/15 border border-rose-400/35 px-3.5 py-2.5 rounded-xl">
                {err}
              </p>
            )}

            {loading ? (
              <div className="py-10 text-center text-xs text-white/60">Loading your orders…</div>
            ) : orders.length === 0 ? (
              <div className="py-10 text-center text-xs text-white/60">
                No past orders found for <strong className="text-white">{signedInEmail}</strong> yet.
              </div>
            ) : (
              <div className="space-y-3">
                {orders.map((order) => {
                  const isPaid = order.paymentStatus === 'paid';
                  return (
                    <div
                      key={order.orderId}
                      className="rounded-2xl p-4 bg-black/25 border border-white/12 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-sm" style={{ color: theme.accentBright }}>
                              {order.orderId}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                                isPaid
                                  ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                                  : 'bg-amber-500/20 text-amber-200 border-amber-400/40'
                              }`}
                            >
                              {isPaid ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                              {isPaid ? 'Paid · Confirmed' : 'Payment Pending'}
                            </span>
                          </div>
                          <div className="text-[11px] text-white/60 mt-1">
                            {new Date(order.createdAtIso).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}{' '}
                            · {order.placedAt} · {order.mode.toUpperCase()} · {order.paymentMethod.toUpperCase()}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-display text-lg tabular-nums" style={{ color: theme.accentBright }}>
                            {formatPrice(order.total)}
                          </div>
                          <button
                            type="button"
                            onClick={() => printInvoice(order, billing, theme)}
                            className="inline-flex items-center gap-1 text-[10px] text-[#F0D58C] hover:underline mt-0.5 cursor-pointer"
                          >
                            <Printer className="w-3 h-3" /> Print Bill
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {order.items.map((it, idx) => (
                          <span
                            key={it.key || `${order.orderId}-${idx}`}
                            className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/8 border border-white/10 text-white/85"
                          >
                            {it.quantity}× {it.name}
                            {it.variantLabel ? ` (${it.variantLabel})` : ''}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
