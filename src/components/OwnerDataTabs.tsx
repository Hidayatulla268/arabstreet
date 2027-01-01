import React, { useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  Database,
  Download,
  Phone,
  RefreshCw,
  Search,
  Star,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { escapeCsvCell } from '../lib/security';
import { useStore } from '../context/StoreContext';
import type { ReservationStatus } from '../types/store';

interface TabSharedProps {
  flash: (msg: string) => void;
}

const RES_STATUS_STYLE: Record<ReservationStatus, string> = {
  confirmed: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
  seated: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
  completed: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
  cancelled: 'bg-rose-500/20 text-rose-300 border-rose-400/40',
};

export const CustomersTab: React.FC<TabSharedProps> = ({ flash }) => {
  const {
    customers,
    orders,
    reservations,
    billing,
    theme,
    formatPrice,
    updateCustomerNote,
    clearSampleCustomers,
  } = useStore();
  const [search, setSearch] = useState('');
  const [selectedDate, setSelectedDate] = useState<string>(''); // '' = All Dates
  const [expandedPhone, setExpandedPhone] = useState<string | null>(null);
  const [editingNotePhone, setEditingNotePhone] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const todayIso = new Date().toISOString().split('T')[0];
  const yesterdayIso = new Date(Date.now() - 86400000).toISOString().split('T')[0];

  const orderDateKey = (iso: string) => {
    try {
      const d = new Date(iso);
      if (!isNaN(d.getTime())) return d.toISOString().split('T')[0];
    } catch {
      /* ignore */
    }
    return '';
  };

  // Orders & reservations on the currently selected date (or all if empty)
  const ordersForDate = useMemo(() => {
    if (!selectedDate) return orders;
    return orders.filter((o) => orderDateKey(o.createdAtIso) === selectedDate);
  }, [orders, selectedDate]);

  const dateSummary = useMemo(() => {
    const valid = ordersForDate.filter((o) => o.status !== 'cancelled');
    const revenue = valid.reduce((s, o) => s + Number(o.total || 0), 0);
    const paid = valid
      .filter((o) => o.paymentStatus === 'paid')
      .reduce((s, o) => s + Number(o.total || 0), 0);
    const pending = valid
      .filter((o) => o.paymentStatus !== 'paid')
      .reduce((s, o) => s + Number(o.total || 0), 0);
    const foodCostPct = Number(billing.foodCostPercent ?? 36);
    const overhead = Number(billing.dailyFixedExpense ?? 2500);
    const estCost = Math.round((revenue * foodCostPct) / 100) + (selectedDate && valid.length > 0 ? overhead : 0);
    const netProfit = revenue - estCost;
    return { count: valid.length, revenue, paid, pending, estCost, netProfit };
  }, [ordersForDate, billing, selectedDate]);

  // Always derive & merge customers from orders + reservations so no past customer is ever missing
  const mergedCustomers = useMemo(() => {
    const norm = (raw: string) => {
      const digits = raw.replace(/\D/g, '');
      return digits.length >= 8 ? digits.slice(-10) : raw.replace(/\s+/g, '').toLowerCase();
    };
    const map = new Map(customers.map((c) => [norm(c.phone), { ...c }]));

    for (const o of orders) {
      if (o.isSample || !o.customerPhone) continue;
      const key = norm(o.customerPhone);
      const guestOrders = orders.filter(
        (x) => !x.isSample && x.status !== 'cancelled' && norm(x.customerPhone) === key
      );
      const totalSpent = guestOrders.reduce((s, x) => s + Number(x.total || 0), 0);
      const existing = map.get(key);
      if (existing) {
        existing.totalOrders = Math.max(existing.totalOrders, guestOrders.length);
        existing.totalSpent = Math.max(existing.totalSpent, totalSpent);
        if (o.createdAtIso > existing.lastSeenAt) {
          existing.lastSeenAt = o.createdAtIso;
          existing.name = o.customerName || existing.name;
          existing.lastAddress = o.addressOrTable || existing.lastAddress;
        }
        existing.isSample = false;
      } else {
        map.set(key, {
          id: `cust-live-${key}`,
          phone: o.customerPhone,
          name: o.customerName,
          email: '',
          lastAddress: o.addressOrTable || '',
          totalOrders: guestOrders.length,
          totalSpent,
          totalReservations: 0,
          notes: '',
          lastSeenAt: o.createdAtIso,
          createdAt: o.createdAtIso,
        });
      }
    }

    for (const r of reservations) {
      if (r.isSample || !r.phone) continue;
      const key = norm(r.phone);
      const count = reservations.filter(
        (x) => !x.isSample && x.status !== 'cancelled' && norm(x.phone) === key
      ).length;
      const existing = map.get(key);
      if (existing) {
        existing.totalReservations = Math.max(existing.totalReservations, count);
        existing.isSample = false;
      } else {
        map.set(key, {
          id: `cust-res-${key}`,
          phone: r.phone,
          name: r.name,
          email: '',
          lastAddress: '',
          totalOrders: 0,
          totalSpent: 0,
          totalReservations: count,
          notes: '',
          lastSeenAt: r.createdAtIso,
          createdAt: r.createdAtIso,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) =>
      (b.lastSeenAt || '').localeCompare(a.lastSeenAt || '')
    );
  }, [customers, orders, reservations]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const norm = (raw: string) => {
      const digits = raw.replace(/\D/g, '');
      return digits.length >= 8 ? digits.slice(-10) : raw.replace(/\s+/g, '').toLowerCase();
    };
    const datePhones = selectedDate
      ? new Set([
          ...ordersForDate.map((o) => norm(o.customerPhone)),
          ...reservations
            .filter((r) => r.date === selectedDate || orderDateKey(r.createdAtIso) === selectedDate)
            .map((r) => norm(r.phone)),
        ])
      : null;
    return mergedCustomers.filter((c) => {
      if (datePhones && !datePhones.has(norm(c.phone))) return false;
      if (!q) return true;
      return `${c.name} ${c.phone} ${c.lastAddress} ${c.notes}`.toLowerCase().includes(q);
    });
  }, [mergedCustomers, search, selectedDate, ordersForDate, reservations]);

  const totalLifetime = useMemo(
    () => mergedCustomers.reduce((s, c) => s + c.totalSpent, 0),
    [mergedCustomers]
  );
  const vipCount = useMemo(
    () => mergedCustomers.filter((c) => c.totalOrders >= 3 || c.totalSpent >= 2500).length,
    [mergedCustomers]
  );

  const exportCsv = () => {
    const header = [
      'Name',
      'Phone',
      'Last Address / Table',
      'Total Orders',
      'Total Spent',
      'Total Reservations',
      'Notes',
      'Last Seen',
    ];
    const rows = mergedCustomers.map((c) => [
      escapeCsvCell(c.name),
      escapeCsvCell(c.phone),
      escapeCsvCell(c.lastAddress),
      c.totalOrders,
      c.totalSpent,
      c.totalReservations,
      escapeCsvCell(c.notes || ''),
      escapeCsvCell(c.lastSeenAt),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'arab-street-customers.csv';
    a.click();
    URL.revokeObjectURL(url);
    flash('Exported customer directory CSV.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl uppercase tracking-wide" style={{ color: theme.accentBright }}>
            Customer Directory (CRM)
          </h2>
          <p className="text-xs text-white/65 mt-1">
            Automatically saves every guest from orders &amp; table reservations with lifetime spend and history.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 border border-white/15 hover:bg-white/15 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export Customers CSV
          </button>
          {customers.some((c) => c.isSample) && (
            <button
              onClick={() => {
                clearSampleCustomers();
                flash('Cleared demo sample customers & reservations.');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-rose-400/40 text-rose-200 hover:bg-rose-500/15 text-xs font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear Demo Data
            </button>
          )}
        </div>
      </div>

      {/* CRM Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'Total Customers', value: String(mergedCustomers.length), sub: 'Saved profiles (auto-synced)' },
          { label: 'VIP / Repeat Guests', value: String(vipCount), sub: '3+ orders or ≥ ₹2,500' },
          { label: 'Lifetime Customer Value', value: formatPrice(totalLifetime), sub: 'Combined spend' },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl p-4 border border-white/12 bg-black/20">
            <div className="text-[11px] uppercase tracking-widest text-white/60">{k.label}</div>
            <div className="font-display text-2xl mt-1 tabular-nums" style={{ color: theme.accentBright }}>
              {k.value}
            </div>
            <div className="text-[11px] text-white/50">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Search & Date Filter Bar */}
      <div className="rounded-2xl p-4 border border-white/12 bg-black/25 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-[#F0D58C] mr-1">
            Filter by Date:
          </span>
          {[
            { val: '', label: 'All Dates' },
            { val: todayIso, label: 'Today' },
            { val: yesterdayIso, label: 'Yesterday' },
          ].map((btn) => (
            <button
              key={btn.label}
              type="button"
              onClick={() => setSelectedDate(btn.val)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                selectedDate === btn.val
                  ? 'text-[#031E19] border-transparent'
                  : 'bg-black/30 text-white/75 border-white/15 hover:border-white/35'
              }`}
              style={
                selectedDate === btn.val ? { backgroundColor: theme.accentBright } : undefined
              }
            >
              {btn.label}
            </button>
          ))}
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3.5 py-1.5 rounded-full bg-black/40 border border-[#D4AF5A]/45 text-xs text-white cursor-pointer"
          />
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-white/45 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer by name, phone number, address, or preference note…"
            className="w-full pl-11 pr-4 py-2.5 rounded-full bg-black/30 border border-white/15 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#F0D58C]"
          />
        </div>
      </div>

      {/* Selected Date Revenue & Profit Breakdown Strip */}
      {selectedDate && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: `Orders (${selectedDate})`, val: String(dateSummary.count) },
            { label: 'Date Revenue', val: formatPrice(dateSummary.revenue) },
            { label: 'Paid / Pending', val: `${formatPrice(dateSummary.paid)} / ${formatPrice(dateSummary.pending)}` },
            {
              label: 'Est. Day Net Profit',
              val: `${dateSummary.netProfit < 0 ? '-' : ''}${formatPrice(Math.abs(dateSummary.netProfit))}`,
            },
          ].map((item) => (
            <div key={item.label} className="rounded-xl p-3.5 bg-white/6 border border-[#D4AF5A]/30">
              <div className="text-[10px] uppercase tracking-wider text-white/60">{item.label}</div>
              <div className="font-display text-lg tabular-nums mt-0.5" style={{ color: theme.accentBright }}>
                {item.val}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Customer Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl p-12 text-center border border-white/12 bg-black/20 text-sm text-white/60">
          No customers saved yet. Orders and table reservations will appear here automatically.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((c) => {
            const isVip = c.totalOrders >= 3 || c.totalSpent >= 2500;
            const guestOrders = ordersForDate.filter(
              (o) =>
                o.customerPhone.replace(/\D/g, '').slice(-10) ===
                c.phone.replace(/\D/g, '').slice(-10)
            );
            const isExpanded = expandedPhone === c.phone || Boolean(selectedDate);
            const editing = editingNotePhone === c.phone;

            return (
              <div
                key={c.id}
                className="rounded-2xl p-5 border border-white/12 bg-black/20 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-base text-white">{c.name}</span>
                      {isVip && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#D4AF5A]/20 border border-[#F0D58C]/50 text-[#F0D58C] text-[9px] font-bold uppercase">
                          <Star className="w-2.5 h-2.5" /> VIP
                        </span>
                      )}
                      {c.isSample && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/10 text-white/55 uppercase">
                          Demo
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-white/70 flex items-center gap-1.5 mt-1">
                      <Phone className="w-3 h-3 text-[#F0D58C]" />
                      <span className="font-mono">{c.phone}</span>
                    </div>
                    {c.lastAddress && (
                      <div className="text-[11px] text-white/55 mt-0.5 truncate">
                        Last: {c.lastAddress}
                      </div>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-display text-lg tabular-nums" style={{ color: theme.accentBright }}>
                      {formatPrice(c.totalSpent)}
                    </div>
                    <div className="text-[10px] text-white/60">
                      {c.totalOrders} order{c.totalOrders === 1 ? '' : 's'} · {c.totalReservations} booking{c.totalReservations === 1 ? '' : 's'}
                    </div>
                  </div>
                </div>

                {/* Expandable Full Order Details (items, qty, amount, payment, address) */}
                {guestOrders.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="uppercase tracking-wider text-white/55 font-semibold">
                        {selectedDate ? `Orders on ${selectedDate}` : 'Past Orders'} ({guestOrders.length})
                      </span>
                      {!selectedDate && (
                        <button
                          type="button"
                          onClick={() => setExpandedPhone(isExpanded ? null : c.phone)}
                          className="text-[#F0D58C] hover:underline cursor-pointer"
                        >
                          {isExpanded ? 'Hide Details' : 'View Order Details'}
                        </button>
                      )}
                    </div>
                    {isExpanded ? (
                      <div className="space-y-2">
                        {guestOrders.map((o) => (
                          <div
                            key={o.orderId}
                            className="rounded-xl p-3 bg-black/35 border border-white/10 text-[11px] space-y-1.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono font-bold text-[#F0D58C]">
                                {o.orderId} · {o.placedAt}
                              </span>
                              <span className="uppercase text-[10px] px-2 py-0.5 rounded bg-white/10 text-white/85">
                                {o.mode} · {o.paymentMethod} ({o.paymentStatus})
                              </span>
                            </div>
                            <div className="text-white/80 space-y-0.5">
                              {o.items.map((it) => (
                                <div key={it.key} className="flex justify-between gap-2">
                                  <span>
                                    {it.quantity}× {it.name}
                                    {it.variantLabel ? ` (${it.variantLabel})` : ''}
                                  </span>
                                  <span className="tabular-nums font-semibold">
                                    {formatPrice(it.price * it.quantity)}
                                  </span>
                                </div>
                              ))}
                            </div>
                            <div className="flex justify-between pt-1 border-t border-white/10 text-xs font-bold text-[#F0D58C]">
                              <span className="text-[10px] font-normal text-white/60 truncate pr-2">
                                {o.addressOrTable}
                              </span>
                              <span className="tabular-nums shrink-0">{formatPrice(o.total)}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {guestOrders.slice(0, 3).map((o) => (
                          <span
                            key={o.orderId}
                            className="text-[10px] px-2.5 py-0.5 rounded-full bg-white/6 border border-white/10 text-white/75 font-mono"
                          >
                            {o.orderId} · {formatPrice(o.total)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Customer preference note */}
                <div className="pt-2 border-t border-white/10">
                  {editing ? (
                    <div className="flex gap-2">
                      <input
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Add guest preference (e.g. spicy, corner booth)…"
                        className="flex-1 px-3 py-1.5 rounded-lg bg-black/40 border border-[#D4AF5A] text-xs text-white"
                        autoFocus
                      />
                      <button
                        onClick={() => {
                          updateCustomerNote(c.phone, noteDraft.trim());
                          setEditingNotePhone(null);
                          flash(`Saved note for ${c.name}.`);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#D4AF5A] text-[#031E19] text-xs font-bold cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-white/60 italic truncate">
                        {c.notes || 'No guest notes yet.'}
                      </span>
                      <button
                        onClick={() => {
                          setEditingNotePhone(c.phone);
                          setNoteDraft(c.notes || '');
                        }}
                        className="text-[11px] text-[#F0D58C] hover:underline shrink-0 cursor-pointer"
                      >
                        {c.notes ? 'Edit Note' : '+ Add Note'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const ReservationsTab: React.FC<TabSharedProps> = ({ flash }) => {
  const { reservations, theme, updateReservationStatus } = useStore();
  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl uppercase tracking-wide" style={{ color: theme.accentBright }}>
          Table &amp; Majlis Reservations
        </h2>
        <p className="text-xs text-white/65 mt-1">
          Every booking submitted through Reserve a Table is stored here and linked to the Customer CRM.
        </p>
      </div>

      {reservations.length === 0 ? (
        <div className="rounded-2xl p-12 text-center border border-white/12 bg-black/20 text-sm text-white/60">
          No reservations recorded yet.
        </div>
      ) : (
        <div className="space-y-3">
          {reservations.map((r) => (
            <div
              key={r.refId}
              className="rounded-2xl p-5 border border-white/12 bg-black/20 flex flex-wrap items-start justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-sm" style={{ color: theme.accentBright }}>
                    {r.refId}
                  </span>
                  <span className={`text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${RES_STATUS_STYLE[r.status]}`}>
                    {r.status}
                  </span>
                  {r.isSample && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/10 text-white/55 uppercase">
                      Demo
                    </span>
                  )}
                </div>
                <div className="text-sm font-semibold text-white">
                  {r.name} <span className="text-xs text-white/60 font-mono">· {r.phone}</span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-white/75">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#F0D58C]" /> {r.date} at {r.timeSlot}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-[#F0D58C]" /> {r.guests} Guests
                  </span>
                  <span className="text-[#F0D58C]">{r.spaceName}</span>
                  <span>· {r.occasion}</span>
                </div>
                {r.requests && (
                  <div className="text-xs text-white/60 italic">Request: "{r.requests}"</div>
                )}
              </div>

              <select
                value={r.status}
                onChange={(e) => {
                  updateReservationStatus(r.refId, e.target.value as ReservationStatus);
                  flash(`Reservation ${r.refId} marked ${e.target.value}`);
                }}
                className="px-3 py-2 rounded-xl bg-black/40 border border-white/20 text-xs text-white cursor-pointer"
              >
                <option value="confirmed">Confirmed</option>
                <option value="seated">Seated</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const DatabaseTab: React.FC<TabSharedProps> = ({ flash }) => {
  const {
    theme,
    dbProvider,
    dbState,
    dbError,
    dbConfig,
    renderConfig,
    dbUsingEnv,
    lastSyncedAt,
    connectDatabase,
    connectRenderDatabase,
    switchDbProvider,
    disconnectDatabase,
    pullAllFromCloud,
    pushAllLocalToCloud,
    exportFullBackupJson,
    importFullBackupJson,
  } = useStore();

  const [urlInput, setUrlInput] = useState(dbConfig?.supabaseUrl || '');
  const [keyInput, setKeyInput] = useState(dbConfig?.supabaseAnonKey || '');
  const [renderUrlInput, setRenderUrlInput] = useState(renderConfig?.apiBaseUrl || '');
  const [renderKeyInput, setRenderKeyInput] = useState(renderConfig?.apiKey || '');
  const [busy, setBusy] = useState(false);
  const [statusText, setStatusText] = useState('');
  const restoreRef = useRef<HTMLInputElement>(null);

  const activeProviderLabel =
    dbProvider === 'render-api' ? 'Render PostgreSQL API' : 'Supabase PostgreSQL';

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim() || !keyInput.trim()) {
      setStatusText('Enter both Supabase Project URL and Publishable / Anon Key.');
      return;
    }
    setBusy(true);
    setStatusText('Testing Supabase PostgreSQL connection…');
    const res = await connectDatabase({ supabaseUrl: urlInput, supabaseAnonKey: keyInput });
    setBusy(false);
    if (res.ok) {
      setStatusText('Connected to Supabase PostgreSQL! All data now syncs live.');
      flash('Supabase PostgreSQL connected!');
    } else {
      setStatusText(`Connection error: ${res.error}`);
    }
  };

  const handleConnectRender = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renderUrlInput.trim()) {
      setStatusText('Enter your Render API URL (e.g. https://arab-street-api.onrender.com).');
      return;
    }
    setBusy(true);
    setStatusText('Testing Render PostgreSQL API connection…');
    const res = await connectRenderDatabase({
      apiBaseUrl: renderUrlInput,
      apiKey: renderKeyInput.trim() || undefined,
    });
    setBusy(false);
    if (res.ok) {
      setStatusText('Switched to Render PostgreSQL! Click "Sync Local Data to Cloud" to copy your data.');
      flash('Render PostgreSQL connected!');
    } else {
      setStatusText(`Render API error: ${res.error}`);
    }
  };

  const handleDownloadBackup = () => {
    const json = exportFullBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `arab-street-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash('Full JSON backup downloaded.');
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importFullBackupJson(text);
    setStatusText(res.message);
    flash(res.message);
    e.target.value = '';
  };

  const copyEnvSnippet = () => {
    const snippet =
      dbProvider === 'render-api'
        ? `VITE_DB_PROVIDER=render-api\nVITE_API_BASE_URL=${renderUrlInput || 'https://arab-street-api.onrender.com'}\n${renderKeyInput ? `VITE_API_KEY=${renderKeyInput}` : '# VITE_API_KEY=optional'}`
        : `VITE_DB_PROVIDER=supabase\nVITE_SUPABASE_URL=${urlInput || 'https://nahxjnqtgpeyfvugqkkd.supabase.co'}\nVITE_SUPABASE_ANON_KEY=${keyInput || 'YOUR_SUPABASE_PUBLISHABLE_KEY'}`;
    navigator.clipboard?.writeText(snippet).catch(() => {});
    flash('Copied Render environment variables!');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl uppercase tracking-wide" style={{ color: theme.accentBright }}>
          Database Provider &amp; Backups
        </h2>
        <p className="text-xs text-white/65 mt-1">
          Use <strong>Supabase PostgreSQL</strong> today (free &amp; zero sleep) or switch seamlessly to <strong>Render Managed PostgreSQL</strong> anytime — both share the exact same 5-table schema!
        </p>
      </div>

      {/* Provider Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {([
          {
            id: 'supabase' as const,
            title: 'Supabase PostgreSQL',
            badge: 'Active Recommended',
            desc: 'Direct cloud Postgres with zero backend sleep on Render Static Site.',
          },
          {
            id: 'render-api' as const,
            title: 'Render Managed PostgreSQL',
            badge: 'Future-Ready Switch',
            desc: 'Uses the included server/ Express API + Render DATABASE_URL.',
          },
        ]).map((opt) => {
          const active = dbProvider === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                switchDbProvider(opt.id);
                setStatusText('');
                flash(`Database provider set to ${opt.title}`);
              }}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                active
                  ? 'bg-white/12 border-[#F0D58C] ring-1 ring-[#F0D58C]/60'
                  : 'bg-black/20 border-white/12 hover:border-white/30'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm text-white">{opt.title}</span>
                <span
                  className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    active ? 'bg-[#D4AF5A] text-[#031E19]' : 'bg-white/10 text-white/65'
                  }`}
                >
                  {active ? 'Selected' : opt.badge}
                </span>
              </div>
              <p className="text-[11px] text-white/60 mt-1.5">{opt.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Live Status Card */}
      <div
        className={`rounded-2xl p-5 border flex flex-wrap items-center justify-between gap-4 ${
          dbState === 'connected'
            ? 'bg-emerald-950/40 border-emerald-400/50'
            : dbState === 'error'
            ? 'bg-rose-950/40 border-rose-400/50'
            : 'bg-black/25 border-white/15'
        }`}
      >
        <div className="flex items-center gap-3.5">
          {dbState === 'connected' ? (
            <Cloud className="w-7 h-7 text-emerald-300" />
          ) : (
            <CloudOff className="w-7 h-7 text-[#F0D58C]" />
          )}
          <div>
            <div className="font-display text-base text-white">
              {dbState === 'connected'
                ? `Connected to ${activeProviderLabel}`
                : dbState === 'connecting'
                ? `Connecting to ${activeProviderLabel}…`
                : dbState === 'error'
                ? `${activeProviderLabel} Connection Error`
                : 'Local Persistent Storage Mode'}
            </div>
            <div className="text-xs text-white/65">
              {dbState === 'connected'
                ? `Live cross-device sync active${lastSyncedAt ? ` · Last synced ${lastSyncedAt}` : ''}${dbUsingEnv ? ' (via Render Env Vars)' : ''}`
                : dbError || `Configure ${activeProviderLabel} below to enable permanent cloud sync.`}
            </div>
          </div>
        </div>

        {dbState === 'connected' && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={async () => {
                setBusy(true);
                const r = await pullAllFromCloud();
                setBusy(false);
                setStatusText(r.message);
                flash(r.message);
              }}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 border border-white/20 text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} /> Pull Latest
            </button>
            <button
              onClick={async () => {
                setBusy(true);
                const r = await pushAllLocalToCloud();
                setBusy(false);
                setStatusText(r.message);
                flash(r.message);
              }}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[#031E19] text-xs font-bold cursor-pointer"
              style={{ backgroundColor: theme.accentBright }}
            >
              <Upload className="w-3.5 h-3.5" /> Sync Local Data to Cloud
            </button>
          </div>
        )}
      </div>

      {/* Active Provider Connection Form */}
      {dbProvider === 'supabase' ? (
        <form
          onSubmit={handleConnect}
          className="rounded-2xl p-5 border border-white/12 bg-black/20 space-y-4 text-xs"
        >
          <div className="flex items-center gap-2 font-display text-sm uppercase tracking-wider" style={{ color: theme.accentBright }}>
            <Database className="w-4 h-4" />
            <span>Supabase PostgreSQL Connection</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="text-white/60 block mb-1">Project URL</label>
              <input
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://xxxxx.supabase.co"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/20 font-mono text-white"
              />
            </div>
            <div>
              <label className="text-white/60 block mb-1">Publishable / Anon Public Key</label>
              <input
                type="password"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="sb_publishable_... or eyJ..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/20 font-mono text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full text-[#031E19] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
              style={{
                background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright})`,
              }}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {busy ? 'Testing…' : 'Test & Connect Supabase'}
            </button>

            <button
              type="button"
              onClick={copyEnvSnippet}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-white/20 text-white/80 hover:bg-white/10 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> Copy Render Env Vars
            </button>

            {dbConfig && !dbUsingEnv && (
              <button
                type="button"
                onClick={() => {
                  disconnectDatabase();
                  setStatusText('Disconnected from Supabase.');
                }}
                className="px-4 py-2.5 rounded-full border border-rose-400/35 text-rose-200 hover:bg-rose-500/15 cursor-pointer"
              >
                Disconnect
              </button>
            )}
          </div>
        </form>
      ) : (
        <form
          onSubmit={handleConnectRender}
          className="rounded-2xl p-5 border border-white/12 bg-black/20 space-y-4 text-xs"
        >
          <div className="flex items-center gap-2 font-display text-sm uppercase tracking-wider" style={{ color: theme.accentBright }}>
            <Database className="w-4 h-4" />
            <span>Render Managed PostgreSQL API Connection</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="text-white/60 block mb-1">Render API Service URL</label>
              <input
                value={renderUrlInput}
                onChange={(e) => setRenderUrlInput(e.target.value)}
                placeholder="https://arab-street-api.onrender.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/20 font-mono text-white"
              />
            </div>
            <div>
              <label className="text-white/60 block mb-1">Optional API Key (matches server API_KEY)</label>
              <input
                type="password"
                value={renderKeyInput}
                onChange={(e) => setRenderKeyInput(e.target.value)}
                placeholder="Leave blank if API_KEY is unset"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/20 font-mono text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full text-[#031E19] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
              style={{
                background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright})`,
              }}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {busy ? 'Testing…' : 'Test & Switch to Render DB'}
            </button>

            <button
              type="button"
              onClick={copyEnvSnippet}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-white/20 text-white/80 hover:bg-white/10 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> Copy Render Env Vars
            </button>

            {renderConfig && !dbUsingEnv && (
              <button
                type="button"
                onClick={() => {
                  disconnectDatabase();
                  setStatusText('Disconnected from Render API.');
                }}
                className="px-4 py-2.5 rounded-full border border-rose-400/35 text-rose-200 hover:bg-rose-500/15 cursor-pointer"
              >
                Disconnect
              </button>
            )}
          </div>

          <div className="rounded-xl p-4 bg-black/35 border border-white/10 text-[11px] text-white/70 space-y-1 leading-relaxed">
            <div className="font-semibold text-white">How to Migrate from Supabase to Render PostgreSQL Later:</div>
            <ol className="list-decimal list-inside space-y-1">
              <li>Download a snapshot below (<strong>Download JSON</strong>) while connected to Supabase.</li>
              <li>Uncomment the <code>arab-street-api</code> + <code>arab-street-db</code> block inside <code>render.yaml</code> and apply in Render. The API auto-creates all 5 tables from <code>server/schema.sql</code>.</li>
              <li>Set <code>VITE_DB_PROVIDER=render-api</code> and <code>VITE_API_BASE_URL</code> in your Render Static Site (or enter the URL above), then click <strong>Sync Local Data to Cloud</strong>.</li>
            </ol>
          </div>
        </form>
      )}

      {statusText && (
        <p className="text-xs px-3.5 py-2 rounded-xl bg-white/8 border border-white/15 text-[#F0D58C]">
          {statusText}
        </p>
      )}

      {/* Full JSON Backup / Restore */}
      <div className="rounded-2xl p-5 border border-white/12 bg-black/20 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-sm uppercase tracking-wider" style={{ color: theme.accentBright }}>
            Full Offline Backup &amp; Zero-Loss Migration
          </h3>
          <p className="text-xs text-white/60 mt-0.5">
            Download one JSON file with all orders, customers, reservations, menu items &amp; settings — restore it anytime on Supabase or Render PostgreSQL.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 border border-white/20 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Download JSON
          </button>
          <input
            ref={restoreRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={handleRestoreFile}
          />
          <button
            onClick={() => restoreRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D4AF5A]/45 text-[#F0D58C] hover:bg-white/10 text-xs font-semibold cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" /> Restore JSON
          </button>
        </div>
      </div>
    </div>
  );
};
