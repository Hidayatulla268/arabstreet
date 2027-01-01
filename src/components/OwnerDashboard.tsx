import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Database,
  Download,
  Eye,
  LayoutDashboard,
  Lock,
  Palette,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { CATEGORIES, type CategoryId, type DietaryType, type PriceVariant } from '../data/menu';
import { getDishImage } from '../data/dishImages';
import { THEME_PRESETS } from '../data/defaults';
import { useStore } from '../context/StoreContext';
import type {
  BillingStyleId,
  ButtonShapeId,
  FontPairingId,
  ManagedMenuItem,
  OrderStatus,
  PaymentStatus,
  StoreOrder,
  SurfaceStyleId,
} from '../types/store';
import { ArabStreetCrest, DietaryBadge } from './Ornaments';
import { InvoiceReceipt } from './InvoiceReceipt';
import { DishPhotoPicker } from './DishPhotoPicker';
import { CustomersTab, DatabaseTab, ReservationsTab } from './OwnerDataTabs';
import { AnalyticsPanel } from './AnalyticsPanel';
import { OwnerCustomizeTab } from './OwnerCustomizeTab';
import {
  clearPinLockout,
  escapeCsvCell,
  getPinLockoutRemainingMs,
  recordFailedPinAttempt,
  sha256Hex,
  timingSafeEqualText,
} from '../lib/security';
import { printInvoice } from '../utils/printBill';

type OwnerTab =
  | 'overview'
  | 'analytics'
  | 'orders'
  | 'customers'
  | 'reservations'
  | 'menu'
  | 'billing'
  | 'cms'
  | 'style'
  | 'database';

interface OwnerDashboardProps {
  open: boolean;
  onClose: () => void;
}

const STATUS_META: Record<OrderStatus, { label: string; badge: string }> = {
  new: { label: 'New', badge: 'bg-sky-500/20 text-sky-300 border-sky-400/40' },
  preparing: { label: 'Preparing', badge: 'bg-amber-500/20 text-amber-300 border-amber-400/40' },
  ready: { label: 'Ready', badge: 'bg-purple-500/20 text-purple-300 border-purple-400/40' },
  'out-for-delivery': { label: 'Out for Delivery', badge: 'bg-orange-500/20 text-orange-300 border-orange-400/40' },
  completed: { label: 'Completed', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40' },
  cancelled: { label: 'Cancelled', badge: 'bg-rose-500/20 text-rose-300 border-rose-400/40' },
};

export const OwnerDashboard: React.FC<OwnerDashboardProps> = ({ open, onClose }) => {
  const {
    menuItems,
    orders,
    customers,
    reservations,
    dbProvider,
    dbConfig,
    renderConfig,
    dbState,
    lastSyncedAt,
    latestIncomingOrder,
    dismissIncomingOrder,
    pullAllFromCloud,
    isOwnerAuthenticated,
    ownerEmail,
    loginOwnerSupabase,
    loginOwnerRender,
    logoutOwner,
    theme,
    billing,
    payments,
    formatPrice,
    addMenuItem,
    updateMenuItem,
    deleteMenuItem,
    toggleMenuStock,
    resetMenuToDefault,
    updateOrderStatus,
    updateOrderPaymentStatus,
    clearSampleOrders,
    updateTheme,
    applyThemePreset,
    updateBilling,
    updatePayments,
  } = useStore();

  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [pinError, setPinError] = useState('');

  const isCloudSupabase = dbProvider === 'supabase' && Boolean(dbConfig);
  const isCloudRender = dbProvider === 'render-api' && Boolean(renderConfig);
  const isCloudAuthRequired = isCloudSupabase || isCloudRender;
  const dashboardUnlocked = isCloudAuthRequired ? isOwnerAuthenticated : unlocked;
  const [activeTab, setActiveTab] = useState<OwnerTab>('overview');
  const [notice, setNotice] = useState<string | null>(null);

  // Orders filters & invoice preview
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [previewOrder, setPreviewOrder] = useState<StoreOrder | null>(null);

  // Menu manager state
  const [menuSearch, setMenuSearch] = useState('');
  const [menuCatFilter, setMenuCatFilter] = useState<CategoryId | 'all'>('all');
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState<CategoryId>('mandi');
  const [newDiet, setNewDiet] = useState<DietaryType>('non-veg');
  const [newDesc, setNewDesc] = useState('');
  const [newUseVariants, setNewUseVariants] = useState(false);
  const [newPrice, setNewPrice] = useState('349');
  const [vSingle, setVSingle] = useState('360');
  const [vCouple, setVCouple] = useState('599');
  const [vHalf, setVHalf] = useState('720');
  const [vFull, setVFull] = useState('999');
  const [newChef, setNewChef] = useState(false);
  const [newBest, setNewBest] = useState(false);
  const [newSpicy, setNewSpicy] = useState(false);
  const [newShareable, setNewShareable] = useState(false);
  const [newImage, setNewImage] = useState<string | undefined>(undefined);
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [editingPriceVal, setEditingPriceVal] = useState('');
  const [photoEditItem, setPhotoEditItem] = useState<ManagedMenuItem | null>(null);

  // Promo builder
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [promoLabelInput, setPromoLabelInput] = useState('');
  const [promoType, setPromoType] = useState<'percent' | 'flat'>('percent');
  const [promoValue, setPromoValue] = useState('15');
  const [promoMinOrder, setPromoMinOrder] = useState('1000');

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2600);
  };

  const stats = useMemo(() => {
    const valid = orders.filter((o) => o.status !== 'cancelled');
    const totalRevenue = valid.reduce((s, o) => s + o.total, 0);
    const paidOnline = valid
      .filter((o) => o.paymentStatus === 'paid')
      .reduce((s, o) => s + o.total, 0);
    const pendingPay = valid
      .filter((o) => o.paymentStatus === 'pending')
      .reduce((s, o) => s + o.total, 0);
    const activeKitchen = orders.filter((o) =>
      ['new', 'preparing', 'ready', 'out-for-delivery'].includes(o.status)
    ).length;
    const avgOrder = valid.length ? Math.round(totalRevenue / valid.length) : 0;

    const byMethod: Record<string, number> = {};
    for (const o of valid) {
      byMethod[o.paymentMethod] = (byMethod[o.paymentMethod] || 0) + o.total;
    }
    return { totalRevenue, paidOnline, pendingPay, activeKitchen, avgOrder, count: orders.length, byMethod };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'all') return orders;
    if (orderStatusFilter === 'paid' || orderStatusFilter === 'pending') {
      return orders.filter((o) => o.paymentStatus === orderStatusFilter);
    }
    return orders.filter((o) => o.status === orderStatusFilter);
  }, [orders, orderStatusFilter]);

  const filteredMenu = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (menuCatFilter !== 'all' && item.category !== menuCatFilter) return false;
      if (q && !`${item.name} ${item.description}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [menuItems, menuSearch, menuCatFilter]);

  if (!open) return null;

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const lockMs = getPinLockoutRemainingMs();
    if (lockMs > 0) {
      setPinError(`Too many failed attempts. Try again in ${Math.ceil(lockMs / 1000)}s.`);
      return;
    }

    if (isCloudSupabase) {
      if (!emailInput.trim() || !pinInput) {
        setPinError('Enter your owner email and password.');
        return;
      }
      setAuthBusy(true);
      setPinError('');
      try {
        const res = await loginOwnerSupabase(emailInput.trim(), pinInput);
        if (res.ok) {
          clearPinLockout();
          setPinInput('');
          setUnlocked(true);
        } else {
          recordFailedPinAttempt();
          setPinError(res.error || 'Invalid credentials.');
        }
      } finally {
        setAuthBusy(false);
      }
      return;
    }

    if (isCloudRender) {
      if (!pinInput) {
        setPinError('Enter your owner password.');
        return;
      }
      setAuthBusy(true);
      setPinError('');
      try {
        const res = await loginOwnerRender(pinInput);
        if (res.ok) {
          clearPinLockout();
          setPinInput('');
          setUnlocked(true);
        } else {
          recordFailedPinAttempt();
          setPinError(res.error || 'Invalid owner password.');
        }
      } finally {
        setAuthBusy(false);
      }
      return;
    }

    // Local offline mode only: hashed comparison + brute-force lockout
    const [givenHash, expectedHash] = await Promise.all([
      sha256Hex(`arab-street:${pinInput.trim()}`),
      sha256Hex(`arab-street:${theme.ownerPin}`),
    ]);
    if (timingSafeEqualText(givenHash, expectedHash)) {
      clearPinLockout();
      setUnlocked(true);
      setPinInput('');
      setPinError('');
    } else {
      const status = recordFailedPinAttempt();
      setPinError(
        status.locked
          ? `Too many incorrect attempts. Locked for ${Math.ceil(status.remainingMs / 1000)}s.`
          : `Incorrect PIN (${5 - status.attempts} attempts left).`
      );
    }
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      flash('Please enter a dish name.');
      return;
    }
    let variants: PriceVariant[] | undefined;
    let price: number | undefined;

    if (newUseVariants) {
      variants = [
        { id: 'single', label: 'Single', serves: 'Serves 1', price: Number(vSingle) || 350 },
        { id: 'couple', label: 'Couple', serves: 'Serves 2', price: Number(vCouple) || 580 },
        { id: 'half', label: 'Half', serves: 'Serves 3–4', price: Number(vHalf) || 699 },
        { id: 'full', label: 'Full', serves: 'Serves 5–6', price: Number(vFull) || 999 },
      ];
    } else {
      price = Math.max(1, Number(newPrice) || 299);
    }

    addMenuItem({
      name: newName.trim(),
      category: newCat,
      dietary: newDiet,
      description:
        newDesc.trim() || 'Freshly crafted house signature prepared to order with authentic spices.',
      price,
      variants,
      isChefSpecial: newChef,
      isBestseller: newBest,
      isSpicy: newSpicy,
      isShareable: newShareable || newUseVariants,
      inStock: true,
      image: newImage,
    });

    setNewName('');
    setNewDesc('');
    setNewImage(undefined);
    setNewChef(false);
    setNewBest(false);
    setNewSpicy(false);
    setNewShareable(false);
    flash(`Added "${newName.trim()}" live to the website menu!`);
  };

  const saveInlinePrice = (item: ManagedMenuItem) => {
    const num = Number(editingPriceVal);
    if (!isNaN(num) && num > 0) {
      updateMenuItem(item.id, { price: num });
      flash(`Updated price for ${item.name} to ${formatPrice(num)}`);
    }
    setEditingPriceId(null);
  };

  const handleAddPromo = (e: React.FormEvent) => {
    e.preventDefault();
    const code = promoCodeInput.trim().toUpperCase();
    if (!code) return;
    const val = Math.max(1, Number(promoValue) || 10);
    const minOrder = Math.max(0, Number(promoMinOrder) || 0);
    const rule = {
      code,
      label:
        promoLabelInput.trim() ||
        (promoType === 'percent'
          ? `${val}% off orders above ${formatPrice(minOrder)}`
          : `${formatPrice(val)} off orders above ${formatPrice(minOrder)}`),
      discountPercent: promoType === 'percent' ? val : undefined,
      flatDiscount: promoType === 'flat' ? val : undefined,
      minOrder,
      enabled: true,
    };
    updateBilling({
      promoCodes: [...billing.promoCodes.filter((p) => p.code !== code), rule],
    });
    setPromoCodeInput('');
    setPromoLabelInput('');
    flash(`Promo code ${code} is now live!`);
  };

  const exportPaymentsCSV = () => {
    const header = [
      'Order ID',
      'Time',
      'Customer',
      'Phone',
      'Mode',
      'Order Status',
      'Payment Method',
      'Payment Status',
      'Transaction Ref',
      'Subtotal',
      'Discount',
      'GST',
      'Total',
    ];
    const rows = orders.map((o) => [
      escapeCsvCell(o.orderId),
      escapeCsvCell(o.placedAt),
      escapeCsvCell(o.customerName),
      escapeCsvCell(o.customerPhone),
      escapeCsvCell(o.mode),
      escapeCsvCell(o.status),
      escapeCsvCell(o.paymentMethod),
      escapeCsvCell(o.paymentStatus),
      escapeCsvCell(o.transactionRef),
      o.subtotal,
      o.discount,
      o.gst,
      o.total,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `arab-street-orders-payments.csv`;
    a.click();
    URL.revokeObjectURL(url);
    flash('Exported CSV ledger.');
  };

  const samplePreviewOrder: StoreOrder = previewOrder ??
    orders[0] ?? {
      orderId: `${billing.invoicePrefix}-1024`,
      createdAtIso: new Date().toISOString(),
      placedAt: '08:15 PM',
      mode: 'delivery',
      status: 'preparing',
      paymentStatus: 'paid',
      paymentMethod: 'upi',
      transactionRef: 'UPI9928374650',
      customerName: 'Zara Khan',
      customerPhone: '+91 98490 00112',
      addressOrTable: 'Road No. 12, Royal Residency',
      spiceLevel: 'Medium',
      notes: '',
      items: [
        {
          key: 'demo-1',
          itemId: 'mandi-chicken-juicy',
          name: 'Chicken Juicy Mandi',
          dietary: 'non-veg',
          variantLabel: 'Half',
          price: 720,
          quantity: 1,
        },
        {
          key: 'demo-2',
          itemId: 'bread-garlic-naan',
          name: 'Garlic Naan',
          dietary: 'veg',
          price: 45,
          quantity: 3,
        },
      ],
      subtotal: 855,
      discount: 0,
      serviceCharge: billing.serviceChargeEnabled
        ? Math.round((855 * billing.serviceChargeRate) / 100)
        : 0,
      deliveryFee: 855 >= billing.freeDeliveryThreshold ? 0 : billing.deliveryFee,
      packagingFee: billing.packagingFee,
      gst: billing.gstEnabled ? Math.round((855 * billing.gstRate) / 100) : 0,
      total:
        855 +
        (billing.serviceChargeEnabled ? Math.round((855 * billing.serviceChargeRate) / 100) : 0) +
        (855 >= billing.freeDeliveryThreshold ? 0 : billing.deliveryFee) +
        billing.packagingFee +
        (billing.gstEnabled ? Math.round((855 * billing.gstRate) / 100) : 0),
      estimatedMinutes: 35,
    };

  if (!dashboardUnlocked) {
    return (
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#02100D]/90 backdrop-blur-lg">
        <div
          className="relative w-full max-w-md rounded-3xl p-8 border border-[#D4AF5A]/45 shadow-[0_30px_90px_rgba(0,0,0,0.8)] text-[#F8F2E4] text-center"
          style={{ backgroundColor: theme.bgPrimary }}
        >
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-2 rounded-full border border-white/20 text-[#F0D58C] hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <ArabStreetCrest className="w-12 h-12 mx-auto mb-3" />
          <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.25em] text-[#F0D58C] mb-1">
            <Lock className="w-3.5 h-3.5" />
            <span>
              {isCloudSupabase
                ? 'Protected · Supabase Auth'
                : isCloudRender
                  ? 'Protected · Encrypted API Session'
                  : 'Local Demo Mode'}
            </span>
          </div>
          <h2 className="font-display text-2xl uppercase tracking-wider mb-2">
            Owner Dashboard
          </h2>
          <p className="text-xs text-[#C8BEAA] mb-6">
            {isCloudSupabase
              ? 'Sign in with your authorized owner account to access encrypted orders, reservations & customer records.'
              : isCloudRender
                ? 'Enter your server-verified owner password to decrypt and manage live orders & customer data.'
                : 'Add dishes, customize colors, billing style & preview orders offline. Connect Supabase Auth for production security.'}
          </p>

          <form onSubmit={handleUnlock} className="space-y-3.5">
            {isCloudSupabase && (
              <input
                type="email"
                autoComplete="username"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="owner@arabstreetrestaurant.com"
                autoFocus
                className="w-full text-center text-sm px-4 py-3 rounded-2xl bg-black/35 border border-[#D4AF5A]/40 text-[#F8F2E4] focus:outline-none focus:border-[#F0D58C]"
              />
            )}
            <input
              type="password"
              autoComplete="current-password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder={
                isCloudSupabase
                  ? 'Owner password'
                  : isCloudRender
                    ? 'Server owner password'
                    : 'Enter local Owner PIN'
              }
              autoFocus={!isCloudSupabase}
              className={`w-full text-center ${
                isCloudAuthRequired ? 'text-sm' : 'tracking-[0.35em] text-lg font-mono'
              } px-4 py-3.5 rounded-2xl bg-black/35 border border-[#D4AF5A]/40 text-[#F8F2E4] focus:outline-none focus:border-[#F0D58C]`}
            />
            {pinError && <p className="text-xs text-rose-300">{pinError}</p>}
            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-3.5 rounded-full font-bold text-xs tracking-[0.18em] uppercase text-[#031E19] cursor-pointer disabled:opacity-60"
              style={{
                background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright}, ${theme.accent})`,
              }}
            >
              {authBusy ? 'Verifying…' : isCloudAuthRequired ? 'Sign In Securely' : 'Unlock Dashboard'}
            </button>
          </form>
          <p className="text-[11px] text-[#C8BEAA]/65 mt-5">
            {isCloudAuthRequired
              ? 'Customer PII is protected with TLS, strict access controls & zero public browser caching.'
              : 'Offline demo mode only — connect Supabase or Render API with auth before taking real customer orders.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-[#061814] text-[#F8F2E4] overflow-hidden">
      {/* Top Bar */}
      <header
        className="no-print shrink-0 px-4 sm:px-6 h-16 border-b border-white/12 flex items-center justify-between gap-4"
        style={{ backgroundColor: theme.bgDeep }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <ArabStreetCrest className="w-8 h-8 shrink-0" />
          <div className="min-w-0 leading-tight">
            <div className="font-display text-sm sm:text-base tracking-[0.14em] uppercase truncate" style={{ color: theme.accentBright }}>
              {theme.restaurantName} · Owner Console
            </div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-white/55 hidden sm:flex items-center gap-2">
              {dbState === 'connected' ? (
                <>
                  <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    LIVE
                  </span>
                  <span>Auto-syncing orders{lastSyncedAt ? ` · ${lastSyncedAt}` : ''}</span>
                </>
              ) : (
                <span>Local Persistent Storage · Connect Cloud DB for live sync</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {notice && (
            <span className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs">
              <Check className="w-3.5 h-3.5" />
              {notice}
            </span>
          )}
          {dbState === 'connected' && (
            <button
              onClick={async () => {
                const res = await pullAllFromCloud(undefined, true);
                flash(res.ok ? 'Synced live data!' : res.message);
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white/90 cursor-pointer"
              title="Refresh orders now"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync</span>
            </button>
          )}
          <button
            onClick={async () => {
              await logoutOwner();
              setUnlocked(false);
              flash('Locked & cleared session.');
            }}
            title={ownerEmail ? `Sign out (${ownerEmail})` : 'Lock dashboard'}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-xs font-semibold text-rose-200 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isCloudAuthRequired ? 'Sign Out' : 'Lock'}</span>
          </button>
          <button
            onClick={onClose}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#D4AF5A]/45 text-xs font-semibold uppercase tracking-wider hover:bg-white/10 transition-colors cursor-pointer"
            style={{ color: theme.accentBright }}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Back to Site</span>
          </button>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Sidebar / Mobile Tabs */}
        <nav
          className="no-print shrink-0 lg:w-64 border-b lg:border-b-0 lg:border-r border-white/10 p-3 flex lg:flex-col gap-1.5 overflow-x-auto no-scrollbar"
          style={{ backgroundColor: theme.bgDeep }}
        >
          {([
            { id: 'overview', label: 'Overview', icon: LayoutDashboard },
            { id: 'analytics', label: 'Analytics & Profit', icon: BarChart3 },
            { id: 'orders', label: `Orders & Pay (${orders.length})`, icon: ShoppingBag },
            { id: 'customers', label: `Customers (${customers.length})`, icon: Users },
            { id: 'reservations', label: `Reservations (${reservations.length})`, icon: Calendar },
            { id: 'menu', label: `Menu Items (${menuItems.length})`, icon: UtensilsCrossed },
            { id: 'billing', label: 'Billing Style & Taxes', icon: Receipt },
            { id: 'cms', label: 'Site CMS & Festivals', icon: Sparkles },
            { id: 'style', label: 'Website Style & Pay', icon: Palette },
            {
              id: 'database',
              label: dbState === 'connected' ? 'Database (Live)' : 'Database & Backup',
              icon: Database,
            },
          ] as const).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-wide transition-all text-left cursor-pointer ${
                  active
                    ? 'text-[#031E19] shadow-md'
                    : 'text-white/75 hover:bg-white/8 hover:text-white'
                }`}
                style={
                  active
                    ? {
                        background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright})`,
                      }
                    : undefined
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Content Pane */}
        <main
          className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8"
          style={{ backgroundColor: theme.bgPrimary }}
        >
          <div className="max-w-6xl mx-auto space-y-6">
            {latestIncomingOrder && (
              <div className="no-print rounded-2xl p-4 bg-emerald-500/20 border border-emerald-400/60 shadow-[0_0_28px_rgba(16,185,129,0.28)] flex flex-wrap items-center justify-between gap-3 animate-pulse">
                <div className="flex items-center gap-3 text-emerald-100">
                  <span className="w-9 h-9 rounded-full bg-emerald-400 text-[#031E19] flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4" />
                  </span>
                  <div className="text-xs sm:text-sm">
                    <div className="font-bold uppercase tracking-wider text-emerald-200">
                      New Live Order Received!
                    </div>
                    <div>
                      <span className="font-mono font-bold">{latestIncomingOrder.orderId}</span> ·{' '}
                      {latestIncomingOrder.customerName} ·{' '}
                      <span className="font-bold">{formatPrice(latestIncomingOrder.total)}</span>{' '}
                      ({latestIncomingOrder.mode})
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setActiveTab('orders');
                      setOrderStatusFilter('all');
                      dismissIncomingOrder();
                    }}
                    className="px-4 py-1.5 rounded-full bg-emerald-400 text-[#031E19] font-bold text-xs uppercase tracking-wider cursor-pointer"
                  >
                    View Order
                  </button>
                  <button
                    onClick={dismissIncomingOrder}
                    className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                    aria-label="Dismiss new order alert"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
            {dbState !== 'connected' && (
              <div className="no-print rounded-2xl p-3.5 bg-amber-500/15 border border-amber-400/45 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-100">
                <span>
                  <strong>Device-only mode:</strong> Changes (phone number, UPI ID, menu, prices, theme) are currently saved only in <strong>this browser</strong> — other phones won’t see them until you connect Supabase &amp; set <code>VITE_SUPABASE_URL</code> / <code>VITE_SUPABASE_ANON_KEY</code> on Render.
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('database')}
                  className="shrink-0 px-3.5 py-1.5 rounded-full bg-amber-300 text-[#1E1403] font-bold uppercase tracking-wider text-[10px] cursor-pointer hover:brightness-105"
                >
                  Connect Cloud DB
                </button>
              </div>
            )}
            {/* ==================== OVERVIEW TAB ==================== */}
            {activeTab === 'overview' && (
              <>
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h2 className="font-display text-2xl sm:text-3xl uppercase tracking-wide" style={{ color: theme.accentBright }}>
                      Restaurant Command Center
                    </h2>
                    <p className="text-xs text-white/65 mt-1">
                      Live orders, payment collections, kitchen status, menu &amp; brand styling.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setActiveTab('menu')}
                      className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Menu Item
                    </button>
                    <button
                      onClick={() => setActiveTab('style')}
                      className="px-4 py-2 rounded-full text-xs font-bold text-[#031E19] cursor-pointer inline-flex items-center gap-1.5"
                      style={{ backgroundColor: theme.accentBright }}
                    >
                      <Palette className="w-3.5 h-3.5" /> Change Theme
                    </button>
                  </div>
                </div>

                {/* KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { label: 'Total Revenue', val: formatPrice(stats.totalRevenue), sub: `${stats.count} total orders` },
                    { label: 'Paid Collections', val: formatPrice(stats.paidOnline), sub: 'Verified UPI / Card / Paid' },
                    { label: 'Pending Collection', val: formatPrice(stats.pendingPay), sub: 'Cash / Pay at Table' },
                    { label: 'Active Kitchen', val: String(stats.activeKitchen), sub: `Avg Order: ${formatPrice(stats.avgOrder)}` },
                  ].map((k) => (
                    <div
                      key={k.label}
                      className="rounded-2xl p-5 border border-white/12 bg-black/20"
                    >
                      <div className="text-[11px] uppercase tracking-widest text-white/60">
                        {k.label}
                      </div>
                      <div
                        className="font-display text-2xl sm:text-3xl mt-1.5 tabular-nums"
                        style={{ color: theme.accentBright }}
                      >
                        {k.val}
                      </div>
                      <div className="text-[11px] text-white/55 mt-1">{k.sub}</div>
                    </div>
                  ))}
                </div>

                {/* Revenue by Payment Method + Recent Orders */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5 rounded-2xl p-5 border border-white/12 bg-black/20 space-y-4">
                    <h3 className="font-display text-sm uppercase tracking-widest" style={{ color: theme.accentBright }}>
                      Payments by Method
                    </h3>
                    {Object.keys(stats.byMethod).length === 0 ? (
                      <p className="text-xs text-white/55">No completed payments yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {Object.entries(stats.byMethod).map(([method, amount]) => {
                          const pct = stats.totalRevenue
                            ? Math.round((amount / stats.totalRevenue) * 100)
                            : 0;
                          return (
                            <div key={method} className="space-y-1">
                              <div className="flex justify-between text-xs">
                                <span className="uppercase font-semibold">{method}</span>
                                <span className="tabular-nums text-white/85">
                                  {formatPrice(amount)} ({pct}%)
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${pct}%`,
                                    background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright})`,
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-7 rounded-2xl p-5 border border-white/12 bg-black/20 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-sm uppercase tracking-widest" style={{ color: theme.accentBright }}>
                        Recent Live Orders
                      </h3>
                      <button
                        onClick={() => setActiveTab('orders')}
                        className="text-xs underline underline-offset-4 text-white/70 hover:text-white cursor-pointer"
                      >
                        Manage All
                      </button>
                    </div>
                    <div className="space-y-2.5">
                      {orders.slice(0, 4).map((o) => (
                        <div
                          key={o.orderId}
                          className="rounded-xl p-3.5 bg-white/5 border border-white/10 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-mono font-bold" style={{ color: theme.accentBright }}>
                                {o.orderId}
                              </span>
                              <span className="text-white/85 truncate">{o.customerName}</span>
                              {o.isSample && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/10 text-white/60 uppercase">
                                  Demo
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-white/55 mt-0.5">
                              {o.mode} · {o.items.length} item(s) · {o.paymentMethod.toUpperCase()} ({o.paymentStatus})
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-bold text-sm tabular-nums">{formatPrice(o.total)}</div>
                            <span className={`inline-block text-[10px] px-2 py-0.5 rounded-full border mt-0.5 ${STATUS_META[o.status].badge}`}>
                              {STATUS_META[o.status].label}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* ==================== ANALYTICS & PROFIT TAB ==================== */}
            {activeTab === 'analytics' && <AnalyticsPanel flash={flash} />}

            {/* ==================== ORDERS & PAYMENTS TAB ==================== */}
            {activeTab === 'orders' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-2xl uppercase tracking-wide" style={{ color: theme.accentBright }}>
                      Orders &amp; Payments Ledger
                    </h2>
                    <p className="text-xs text-white/65 mt-1">
                      Track kitchen flow, mark payments received/refunded, view styled bills, and export CSV.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={exportPaymentsCSV}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 border border-white/15 hover:bg-white/15 text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Export CSV
                    </button>
                    {orders.some((o) => o.isSample) && (
                      <button
                        onClick={() => {
                          clearSampleOrders();
                          flash('Cleared demo sample orders.');
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-rose-400/40 text-rose-200 hover:bg-rose-500/15 text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Clear Demo Data
                      </button>
                    )}
                  </div>
                </div>

                {/* Filter chips */}
                <div className="flex flex-wrap gap-2">
                  {[
                    ['all', 'All Orders'],
                    ['new', 'New'],
                    ['preparing', 'Preparing'],
                    ['ready', 'Ready'],
                    ['completed', 'Completed'],
                    ['paid', 'Paid'],
                    ['pending', 'Payment Pending'],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => setOrderStatusFilter(id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                        orderStatusFilter === id
                          ? 'text-[#031E19] border-transparent'
                          : 'bg-black/20 text-white/75 border-white/15 hover:border-white/35'
                      }`}
                      style={
                        orderStatusFilter === id
                          ? { backgroundColor: theme.accentBright }
                          : undefined
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Orders List */}
                {filteredOrders.length === 0 ? (
                  <div className="rounded-2xl p-12 text-center border border-white/12 bg-black/20 text-sm text-white/60">
                    No orders match this filter yet.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredOrders.map((order) => (
                      <div
                        key={order.orderId}
                        className="rounded-2xl p-5 border border-white/12 bg-black/20 space-y-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold text-sm" style={{ color: theme.accentBright }}>
                                {order.orderId}
                              </span>
                              <span className={`text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${STATUS_META[order.status].badge}`}>
                                {STATUS_META[order.status].label}
                              </span>
                              <span className="text-[11px] uppercase px-2 py-0.5 rounded bg-white/10 text-white/80">
                                {order.mode}
                              </span>
                              {order.isSample && (
                                <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-200 border border-amber-400/30">
                                  Sample Order
                                </span>
                              )}
                            </div>
                            <div className="text-sm font-semibold text-white mt-1.5">
                              {order.customerName}{' '}
                              <span className="text-white/60 font-normal text-xs">
                                · {order.customerPhone} · {order.placedAt}
                              </span>
                            </div>
                            <div className="text-xs text-white/65 mt-0.5">
                              {order.addressOrTable} · Spice: {order.spiceLevel}
                              {order.notes ? ` · Note: "${order.notes}"` : ''}
                            </div>
                          </div>

                          <div className="text-right">
                            <div className="font-display text-xl tabular-nums" style={{ color: theme.accentBright }}>
                              {formatPrice(order.total)}
                            </div>
                            <div className="text-[11px] text-white/65 flex items-center justify-end gap-1 mt-0.5">
                              <CreditCard className="w-3 h-3" />
                              <span className="uppercase">{order.paymentMethod}</span>
                              {order.transactionRef && (
                                <span className="font-mono text-white/45">({order.transactionRef})</span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Items inline */}
                        <div className="flex flex-wrap gap-2">
                          {order.items.length > 0 ? (
                            order.items.map((it, idx) => (
                              <span
                                key={it.key || `${order.orderId}-item-${idx}`}
                                className="text-xs px-3 py-1 rounded-full bg-white/6 border border-white/10 text-white/85"
                              >
                                {it.quantity}× {it.name}
                                {it.variantLabel ? ` (${it.variantLabel})` : ''}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-amber-200/80 italic">
                              No item details attached to this order.
                            </span>
                          )}
                        </div>

                        {/* Action Controls */}
                        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="text-[10px] uppercase tracking-widest text-white/50">
                              Order
                            </label>
                            <select
                              value={order.status}
                              onChange={(e) => {
                                updateOrderStatus(order.orderId, e.target.value as OrderStatus);
                                flash(`Updated ${order.orderId} → ${e.target.value}`);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-black/40 border border-white/20 text-xs text-white cursor-pointer"
                            >
                              {Object.entries(STATUS_META).map(([k, v]) => (
                                <option key={k} value={k}>
                                  {v.label}
                                </option>
                              ))}
                            </select>

                            <label className="text-[10px] uppercase tracking-widest text-white/50 ml-2">
                              Payment
                            </label>
                            <select
                              value={order.paymentStatus}
                              onChange={(e) => {
                                updateOrderPaymentStatus(
                                  order.orderId,
                                  e.target.value as PaymentStatus
                                );
                                flash(`Payment marked ${e.target.value}`);
                              }}
                              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                                order.paymentStatus === 'paid'
                                  ? 'bg-emerald-950/60 border-emerald-400/50 text-emerald-300'
                                  : order.paymentStatus === 'refunded'
                                  ? 'bg-rose-950/60 border-rose-400/50 text-rose-300'
                                  : 'bg-amber-950/60 border-amber-400/50 text-amber-300'
                              }`}
                            >
                              <option value="paid">Paid</option>
                              <option value="pending">Pending</option>
                              <option value="refunded">Refunded</option>
                            </select>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {order.status !== 'completed' && order.status !== 'cancelled' && (
                              <button
                                onClick={() => {
                                  updateOrderStatus(order.orderId, 'completed');
                                  updateOrderPaymentStatus(order.orderId, 'paid');
                                  flash(`Order ${order.orderId} marked Completed & Paid!`);
                                }}
                                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 text-emerald-200 text-xs font-bold cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                              </button>
                            )}
                            <button
                              onClick={() => setPreviewOrder(order)}
                              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-white/20 hover:bg-white/10 text-xs font-semibold cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" /> View / Print Bill
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* ==================== CUSTOMERS CRM TAB ==================== */}
            {activeTab === 'customers' && <CustomersTab flash={flash} />}

            {/* ==================== RESERVATIONS TAB ==================== */}
            {activeTab === 'reservations' && <ReservationsTab flash={flash} />}

            {/* ==================== SITE CMS & FESTIVALS TAB ==================== */}
            {activeTab === 'cms' && <OwnerCustomizeTab flash={flash} />}

            {/* ==================== CLOUD DATABASE & BACKUP TAB ==================== */}
            {activeTab === 'database' && <DatabaseTab flash={flash} />}

            {/* ==================== MENU MANAGER TAB ==================== */}
            {activeTab === 'menu' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-2xl uppercase tracking-wide" style={{ color: theme.accentBright }}>
                      Menu Item Manager
                    </h2>
                    <p className="text-xs text-white/65 mt-1">
                      Add new dishes, edit prices, mark Sold Out, or remove items — live on the storefront instantly.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      if (window.confirm('Reset all menu items back to the original 198 PDF menu dishes?')) {
                        resetMenuToDefault();
                        flash('Menu restored to original 198 dishes.');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/20 text-xs text-white/75 hover:bg-white/10 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Restore Original PDF Menu
                  </button>
                </div>

                {/* Add New Dish Form */}
                <form
                  onSubmit={handleAddItem}
                  className="rounded-3xl p-6 border border-[#D4AF5A]/40 bg-black/25 space-y-4"
                >
                  <div className="flex items-center gap-2 text-sm font-display uppercase tracking-wider" style={{ color: theme.accentBright }}>
                    <Plus className="w-4 h-4" />
                    <span>Add New Dish to Menu</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Dish Name (e.g. Royal Saffron Lamb Mandi) *"
                      className="px-4 py-2.5 rounded-xl bg-black/40 border border-white/20 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#F0D58C]"
                    />
                    <select
                      value={newCat}
                      onChange={(e) => setNewCat(e.target.value as CategoryId)}
                      className="px-4 py-2.5 rounded-xl bg-black/40 border border-white/20 text-sm text-white cursor-pointer"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      {(['veg', 'non-veg'] as DietaryType[]).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setNewDiet(d)}
                          className={`flex-1 py-2.5 rounded-xl border text-xs font-semibold uppercase tracking-wider cursor-pointer ${
                            newDiet === d
                              ? d === 'veg'
                                ? 'bg-emerald-700/50 border-emerald-400 text-emerald-100'
                                : 'bg-rose-800/50 border-rose-400 text-rose-100'
                              : 'bg-black/30 border-white/15 text-white/65'
                          }`}
                        >
                          {d === 'veg' ? 'Pure Veg' : 'Non-Veg'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder="Short appetizing description…"
                    className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/20 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#F0D58C]"
                  />

                  <div className="rounded-2xl p-4 bg-white/5 border border-white/12 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-widest text-[#F0D58C]">
                      Real Food Photo (Camera / Upload / URL)
                    </div>
                    <DishPhotoPicker
                      value={newImage}
                      fallbackPreview={getDishImage({
                        id: 'preview',
                        name: newName || 'Dish',
                        category: newCat,
                        dietary: newDiet,
                        description: '',
                      })}
                      onChange={setNewImage}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <label className="inline-flex items-center gap-2 text-xs text-white/85 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newUseVariants}
                        onChange={(e) => setNewUseVariants(e.target.checked)}
                        className="accent-[#D4AF5A]"
                      />
                      Use Multi-Portion Pricing (Single / Couple / Half / Full)
                    </label>
                  </div>

                  {newUseVariants ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        ['Single', vSingle, setVSingle],
                        ['Couple', vCouple, setVCouple],
                        ['Half', vHalf, setVHalf],
                        ['Full', vFull, setVFull],
                      ].map(([lbl, val, setter]) => (
                        <div key={lbl as string}>
                          <label className="text-[10px] uppercase tracking-widest text-white/55 block mb-1">
                            {lbl as string} ({billing.currencySymbol})
                          </label>
                          <input
                            type="number"
                            value={val as string}
                            onChange={(e) => (setter as React.Dispatch<React.SetStateAction<string>>)(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/20 text-sm tabular-nums"
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="w-44">
                      <label className="text-[10px] uppercase tracking-widest text-white/55 block mb-1">
                        Price ({billing.currencySymbol})
                      </label>
                      <input
                        type="number"
                        value={newPrice}
                        onChange={(e) => setNewPrice(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl bg-black/40 border border-white/20 text-sm tabular-nums"
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                    <div className="flex flex-wrap gap-3 text-xs">
                      {[
                        ['Chef Special', newChef, setNewChef],
                        ['Bestseller', newBest, setNewBest],
                        ['Spicy', newSpicy, setNewSpicy],
                        ['Shareable', newShareable, setNewShareable],
                      ].map(([label, checked, setter]) => (
                        <label key={label as string} className="inline-flex items-center gap-1.5 text-white/80 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked as boolean}
                            onChange={(e) => (setter as React.Dispatch<React.SetStateAction<boolean>>)(e.target.checked)}
                            className="accent-[#D4AF5A]"
                          />
                          {label as string}
                        </label>
                      ))}
                    </div>

                    <button
                      type="submit"
                      className="px-6 py-2.5 rounded-full font-bold text-xs uppercase tracking-widest text-[#031E19] cursor-pointer"
                      style={{
                        background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright})`,
                      }}
                    >
                      + Publish Dish Live
                    </button>
                  </div>
                </form>

                {/* Existing Items Browser */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={menuSearch}
                      onChange={(e) => setMenuSearch(e.target.value)}
                      placeholder="Filter dishes to edit price, stock, or delete…"
                      className="w-full pl-10 pr-4 py-2.5 rounded-full bg-black/30 border border-white/15 text-xs text-white focus:outline-none focus:border-[#F0D58C]"
                    />
                  </div>
                  <select
                    value={menuCatFilter}
                    onChange={(e) => setMenuCatFilter(e.target.value as CategoryId | 'all')}
                    className="px-4 py-2.5 rounded-full bg-black/30 border border-white/15 text-xs text-white cursor-pointer"
                  >
                    <option value="all">All Categories ({menuItems.length})</option>
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="rounded-2xl border border-white/12 overflow-hidden bg-black/20">
                  <div className="max-h-[460px] overflow-y-auto divide-y divide-white/8">
                    {filteredMenu.map((item) => {
                      const inStock = item.inStock !== false;
                      return (
                        <div
                          key={item.id}
                          className="p-3.5 sm:px-5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 hover:bg-white/[0.03]"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <button
                              type="button"
                              onClick={() => setPhotoEditItem(item)}
                              className="relative w-14 h-10 rounded-lg overflow-hidden border border-white/20 hover:border-[#F0D58C] shrink-0 group cursor-pointer"
                              title="Take or upload real food photo"
                            >
                              <img
                                src={getDishImage(item)}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                <Camera className="w-3.5 h-3.5 text-[#F0D58C]" />
                              </span>
                            </button>
                            <DietaryBadge dietary={item.dietary} />
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-white truncate flex items-center gap-2">
                                <span>{item.name}</span>
                                {item.isCustom && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-400/30 uppercase">
                                    New
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-white/50 capitalize">
                                {item.category.replace(/-/g, ' ')}
                                {item.variants
                                  ? ` · ${item.variants.map((v) => `${v.label} ${formatPrice(v.price)}`).join(' / ')}`
                                  : ''}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            {!item.variants &&
                              (editingPriceId === item.id ? (
                                <div className="flex items-center gap-1">
                                  <input
                                    type="number"
                                    value={editingPriceVal}
                                    onChange={(e) => setEditingPriceVal(e.target.value)}
                                    className="w-20 px-2 py-1 rounded bg-black/50 border border-[#D4AF5A] text-xs tabular-nums"
                                    autoFocus
                                  />
                                  <button
                                    onClick={() => saveInlinePrice(item)}
                                    className="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                                  >
                                    Save
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={() => {
                                    setEditingPriceId(item.id);
                                    setEditingPriceVal(String(item.price ?? 0));
                                  }}
                                  className="text-xs font-bold tabular-nums px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 cursor-pointer"
                                  style={{ color: theme.accentBright }}
                                  title="Click to edit price"
                                >
                                  {formatPrice(item.price ?? 0)}
                                </button>
                              ))}

                            <button
                              type="button"
                              onClick={() => setPhotoEditItem(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/8 hover:bg-white/15 border border-white/15 text-[10px] font-semibold text-[#F0D58C] cursor-pointer"
                              title="Take or replace photo"
                            >
                              <Camera className="w-3 h-3" />
                              <span className="hidden sm:inline">Photo</span>
                            </button>

                            <button
                              onClick={() => {
                                toggleMenuStock(item.id);
                                flash(
                                  inStock
                                    ? `${item.name} marked Sold Out`
                                    : `${item.name} is back In Stock`
                                );
                              }}
                              className={`px-3 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider border cursor-pointer ${
                                inStock
                                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                                  : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                              }`}
                            >
                              {inStock ? 'In Stock' : 'Sold Out'}
                            </button>

                            <button
                              onClick={() => {
                                deleteMenuItem(item.id);
                                flash(`Deleted ${item.name}`);
                              }}
                              className="p-1.5 rounded-lg text-white/45 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                              title="Delete dish"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* ==================== BILLING STYLE & TAXES TAB ==================== */}
            {activeTab === 'billing' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-7 space-y-5">
                  <div>
                    <h2 className="font-display text-2xl uppercase tracking-wide" style={{ color: theme.accentBright }}>
                      Billing Style &amp; Tax Settings
                    </h2>
                    <p className="text-xs text-white/65 mt-1">
                      Applies instantaneously to customer checkout receipts and printable owner bills.
                    </p>
                  </div>

                  {/* Style Selector Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {([
                      { id: 'royal-emerald', name: 'Royal Luxury', desc: 'Dark theme canvas & gold border' },
                      { id: 'ivory-classic', name: 'Ivory Classic', desc: 'Warm parchment print style' },
                      { id: 'thermal-pos', name: 'Thermal 80mm', desc: 'Compact crisp POS printer look' },
                    ] as { id: BillingStyleId; name: string; desc: string }[]).map((s) => {
                      const active = billing.style === s.id;
                      return (
                        <button
                          key={s.id}
                          onClick={() => {
                            updateBilling({ style: s.id });
                            flash(`Billing style switched to ${s.name}`);
                          }}
                          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                            active
                              ? 'bg-white/12 border-[#F0D58C] ring-1 ring-[#F0D58C]/60'
                              : 'bg-black/20 border-white/12 hover:border-white/30'
                          }`}
                        >
                          <div className="font-display text-sm text-white">{s.name}</div>
                          <div className="text-[11px] text-white/60 mt-1">{s.desc}</div>
                          {active && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider mt-2 text-emerald-300">
                              <CheckCircle2 className="w-3 h-3" /> Active
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Tax & Fee Controls */}
                  <div className="rounded-2xl p-5 border border-white/12 bg-black/20 space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 text-xs">
                      <div>
                        <label className="text-white/60 block mb-1">Currency Symbol</label>
                        <input
                          value={billing.currencySymbol}
                          onChange={(e) => updateBilling({ currencySymbol: e.target.value || '₹' })}
                          className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15"
                        />
                      </div>
                      <div>
                        <label className="text-white/60 block mb-1">Invoice Prefix</label>
                        <input
                          value={billing.invoicePrefix}
                          onChange={(e) => updateBilling({ invoicePrefix: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 font-mono"
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-1">
                        <label className="text-white/60 block mb-1">GSTIN Number</label>
                        <input
                          value={billing.gstin}
                          onChange={(e) => updateBilling({ gstin: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2 border-t border-white/10">
                      <div className="flex items-center justify-between gap-2 bg-white/5 p-3 rounded-xl">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={billing.gstEnabled}
                            onChange={(e) => updateBilling({ gstEnabled: e.target.checked })}
                            className="accent-[#D4AF5A]"
                          />
                          <span>Enable GST (%)</span>
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={28}
                          value={billing.gstRate}
                          onChange={(e) => updateBilling({ gstRate: Number(e.target.value) })}
                          className="w-16 px-2 py-1 rounded bg-black/50 border border-white/20 text-right tabular-nums"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 bg-white/5 p-3 rounded-xl">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={billing.serviceChargeEnabled}
                            onChange={(e) =>
                              updateBilling({ serviceChargeEnabled: e.target.checked })
                            }
                            className="accent-[#D4AF5A]"
                          />
                          <span>Service Charge (%)</span>
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={20}
                          value={billing.serviceChargeRate}
                          onChange={(e) =>
                            updateBilling({ serviceChargeRate: Number(e.target.value) })
                          }
                          className="w-16 px-2 py-1 rounded bg-black/50 border border-white/20 text-right tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 text-xs">
                      <div>
                        <label className="text-white/60 block mb-1">Delivery Fee</label>
                        <input
                          type="number"
                          value={billing.deliveryFee}
                          onChange={(e) => updateBilling({ deliveryFee: Number(e.target.value) })}
                          className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="text-white/60 block mb-1">Free Delivery ≥</label>
                        <input
                          type="number"
                          value={billing.freeDeliveryThreshold}
                          onChange={(e) =>
                            updateBilling({ freeDeliveryThreshold: Number(e.target.value) })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="text-white/60 block mb-1">Packaging Fee</label>
                        <input
                          type="number"
                          value={billing.packagingFee}
                          onChange={(e) => updateBilling({ packagingFee: Number(e.target.value) })}
                          className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="text-xs">
                      <label className="text-white/60 block mb-1">Receipt Footer Thank-You Note</label>
                      <input
                        value={billing.footerNote}
                        onChange={(e) => updateBilling({ footerNote: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15"
                      />
                    </div>
                  </div>

                  {/* Promo Codes */}
                  <div className="rounded-2xl p-5 border border-white/12 bg-black/20 space-y-3">
                    <h3 className="font-display text-sm uppercase tracking-wider" style={{ color: theme.accentBright }}>
                      Active Promo Codes
                    </h3>
                    <div className="space-y-2">
                      {billing.promoCodes.map((p) => (
                        <div
                          key={p.code}
                          className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs"
                        >
                          <div>
                            <span className="font-mono font-bold text-[#F0D58C]">{p.code}</span>
                            <span className="text-white/70 ml-2">{p.label}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateBilling({
                                  promoCodes: billing.promoCodes.map((x) =>
                                    x.code === p.code ? { ...x, enabled: !x.enabled } : x
                                  ),
                                })
                              }
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer ${
                                p.enabled
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-white/10 text-white/50'
                              }`}
                            >
                              {p.enabled ? 'ON' : 'OFF'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateBilling({
                                  promoCodes: billing.promoCodes.filter((x) => x.code !== p.code),
                                })
                              }
                              className="text-white/40 hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <form onSubmit={handleAddPromo} className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2">
                      <input
                        value={promoCodeInput}
                        onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                        placeholder="CODE"
                        className="px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-xs uppercase font-mono"
                      />
                      <select
                        value={promoType}
                        onChange={(e) => setPromoType(e.target.value as 'percent' | 'flat')}
                        className="px-2 py-2 rounded-lg bg-black/40 border border-white/15 text-xs cursor-pointer"
                      >
                        <option value="percent">% Off</option>
                        <option value="flat">Flat {billing.currencySymbol}</option>
                      </select>
                      <input
                        type="number"
                        value={promoValue}
                        onChange={(e) => setPromoValue(e.target.value)}
                        placeholder="Value"
                        className="px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-xs tabular-nums"
                      />
                      <input
                        type="number"
                        value={promoMinOrder}
                        onChange={(e) => setPromoMinOrder(e.target.value)}
                        placeholder="Min Order"
                        className="px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-xs tabular-nums"
                      />
                      <button
                        type="submit"
                        className="col-span-2 sm:col-span-1 py-2 rounded-lg text-[#031E19] text-xs font-bold cursor-pointer"
                        style={{ backgroundColor: theme.accentBright }}
                      >
                        Add Code
                      </button>
                    </form>
                  </div>
                </div>

                {/* Live Receipt Preview */}
                <div className="xl:col-span-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm uppercase tracking-widest" style={{ color: theme.accentBright }}>
                      Live Bill Preview
                    </h3>
                    <button
                      onClick={() => printInvoice(samplePreviewOrder, billing, theme)}
                      className="inline-flex items-center gap-1.5 text-xs text-white/75 hover:text-white cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> Test Print
                    </button>
                  </div>
                  <InvoiceReceipt
                    order={samplePreviewOrder}
                    billing={billing}
                    theme={theme}
                  />
                </div>
              </div>
            )}

            {/* ==================== WEBSITE STYLE & PAYMENT GATEWAY TAB ==================== */}
            {activeTab === 'style' && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-2xl uppercase tracking-wide" style={{ color: theme.accentBright }}>
                    Website Style &amp; Payment Options
                  </h2>
                  <p className="text-xs text-white/65 mt-1">
                    Switch color themes, typography, announcement banner, contact info, UPI ID, and enabled payment gateways live.
                  </p>
                </div>

                {/* Luxury Theme Presets */}
                <div className="rounded-2xl p-5 border border-white/12 bg-black/20 space-y-4">
                  <h3 className="font-display text-sm uppercase tracking-widest" style={{ color: theme.accentBright }}>
                    One-Click Luxury Palettes
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {THEME_PRESETS.map((preset) => {
                      const active = theme.presetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          onClick={() => {
                            applyThemePreset(preset.id);
                            flash(`Applied theme: ${preset.name}`);
                          }}
                          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                            active
                              ? 'border-[#F0D58C] bg-white/10 ring-1 ring-[#F0D58C]/60'
                              : 'border-white/12 bg-black/25 hover:border-white/30'
                          }`}
                        >
                          <div className="flex gap-1.5 mb-3">
                            {preset.swatches.map((hex) => (
                              <span
                                key={hex}
                                className="w-7 h-7 rounded-full border border-white/25 shadow-sm"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                          <div className="font-display text-sm text-white">{preset.name}</div>
                          <p className="text-[11px] text-white/60 mt-1">{preset.description}</p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Fine-Tune Colors */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-white/10 text-xs">
                    {([
                      ['bgPrimary', 'Primary Background'],
                      ['accent', 'Primary Accent'],
                      ['accentBright', 'Highlight Gold'],
                      ['surfaceLight', 'Menu Card Paper'],
                    ] as const).map(([key, label]) => (
                      <label key={key} className="flex items-center gap-2.5 bg-white/5 p-2.5 rounded-xl cursor-pointer">
                        <input
                          type="color"
                          value={theme[key]}
                          onChange={(e) => updateTheme({ [key]: e.target.value })}
                          className="w-8 h-8 rounded cursor-pointer bg-transparent border-0"
                        />
                        <span className="truncate">{label}</span>
                      </label>
                    ))}
                  </div>

                  {/* OriginOS 7-Inspired Surface Finish Selector (Glassy / Soft / Solid) */}
                  <div className="pt-3 border-t border-white/10 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <label className="text-white/80 font-semibold uppercase tracking-widest">
                        Website Surface Effect (OriginOS Style)
                      </label>
                      <span className="text-[10px] text-[#F0D58C] uppercase font-mono">
                        Active: {theme.surfaceStyle || 'glassy'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {([
                        {
                          id: 'glassy' as SurfaceStyleId,
                          title: 'Glassy (Liquid Glass)',
                          desc: 'Translucent frosted blur, specular edge light & floating depth.',
                        },
                        {
                          id: 'soft' as SurfaceStyleId,
                          title: 'Soft (Plush Matte)',
                          desc: 'Warm pillowy shadows, gentle velvety curves & relaxed contrast.',
                        },
                        {
                          id: 'solid' as SurfaceStyleId,
                          title: 'Solid (Crisp Classic)',
                          desc: 'Bold opaque surfaces, sharp royal borders & instant readability.',
                        },
                      ]).map((surf) => {
                        const active = (theme.surfaceStyle || 'glassy') === surf.id;
                        return (
                          <button
                            key={surf.id}
                            type="button"
                            onClick={() => {
                              updateTheme({ surfaceStyle: surf.id });
                              flash(`Switched website style to ${surf.title}!`);
                            }}
                            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                              active
                                ? 'border-[#F0D58C] bg-white/12 ring-1 ring-[#F0D58C]/60'
                                : 'border-white/15 bg-black/25 hover:border-white/35'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="font-display text-sm text-white">{surf.title}</span>
                              {active && <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />}
                            </div>
                            <p className="text-[11px] text-white/60 leading-snug">{surf.desc}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Typography & Button Shape */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-white/10 text-xs">
                    <div>
                      <label className="text-white/60 block mb-2">Typography Pairing</label>
                      <div className="flex flex-wrap gap-2">
                        {([
                          ['cinzel-cormorant', 'Cinzel + Cormorant'],
                          ['playfair-lora', 'Playfair + Lora'],
                          ['royal-modern', 'Bodoni Moda'],
                        ] as [FontPairingId, string][]).map(([id, lbl]) => (
                          <button
                            key={id}
                            onClick={() => updateTheme({ fontPairing: id })}
                            className={`px-3.5 py-1.5 rounded-full border cursor-pointer ${
                              theme.fontPairing === id
                                ? 'bg-white text-black font-bold border-white'
                                : 'border-white/20 text-white/80'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="text-white/60 block mb-2">Button Corner Style</label>
                      <div className="flex flex-wrap gap-2">
                        {([
                          ['pill', 'Luxury Pill'],
                          ['rounded', 'Soft Rounded'],
                          ['sharp', 'Royal Crisp'],
                        ] as [ButtonShapeId, string][]).map(([id, lbl]) => (
                          <button
                            key={id}
                            onClick={() => {
                              updateTheme({ buttonShape: id });
                              flash(`Button shape set to ${lbl}!`);
                            }}
                            className={`px-3.5 py-2 border cursor-pointer transition-all btn-shape-${id} ${
                              theme.buttonShape === id
                                ? 'bg-white text-black font-bold border-white'
                                : 'border-white/20 text-white/80 hover:border-white/45'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Payment Gateway Settings */}
                <div className="rounded-2xl p-5 border border-white/12 bg-black/20 space-y-4">
                  <div className="flex items-center gap-2 font-display text-sm uppercase tracking-widest" style={{ color: theme.accentBright }}>
                    <CreditCard className="w-4 h-4" />
                    <span>Website Payment Options &amp; UPI QR Config</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="text-white/60 block mb-1">UPI ID (Powers Live Scannable QR)</label>
                      <input
                        value={payments.upiId}
                        onChange={(e) => updatePayments({ upiId: e.target.value })}
                        placeholder="yourrestaurant@upi"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/20 font-mono text-white"
                      />
                    </div>
                    <div>
                      <label className="text-white/60 block mb-1">UPI Merchant Display Name</label>
                      <input
                        value={payments.upiMerchantName}
                        onChange={(e) => updatePayments({ upiMerchantName: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/20 text-white"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2.5 text-xs">
                    {([
                      ['upiEnabled', 'Direct UPI / QR (GPay, PhonePe, Paytm — 0% Fee)'],
                      ['razorpayEnabled', 'Razorpay (Auto-Verify Webhook)'],
                      ['cardEnabled', 'Credit / Debit Card'],
                      ['netbankingEnabled', 'Net Banking'],
                      ['codEnabled', 'Cash on Delivery / Counter'],
                      ['tablePayEnabled', 'Pay at Table (Dine-In)'],
                    ] as const).map(([key, label]) => (
                      <label
                        key={key}
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border cursor-pointer ${
                          payments[key]
                            ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-100'
                            : 'bg-black/30 border-white/15 text-white/55'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(payments[key])}
                          onChange={(e) => updatePayments({ [key]: e.target.checked })}
                          className="accent-[#D4AF5A]"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>

                  {payments.razorpayEnabled && (
                    <div className="rounded-xl p-4 bg-black/30 border border-[#D4AF5A]/30 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#F0D58C]">Razorpay Configuration</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-200 border border-emerald-400/30">
                          ON
                        </span>
                      </div>
                      <div>
                        <label className="text-white/60 block mb-1">
                          Public Key ID only (starts with <span className="font-mono">rzp_test_</span> or <span className="font-mono">rzp_live_</span>)
                        </label>
                        <input
                          value={payments.razorpayKeyId || ''}
                          onChange={(e) => updatePayments({ razorpayKeyId: e.target.value.trim() })}
                          placeholder="rzp_test_xxxxxxxxxxxxxx"
                          className="w-full px-3.5 py-2 rounded-xl bg-black/40 border border-white/20 font-mono text-white"
                        />
                      </div>
                      <p className="text-[11px] text-white/55">
                        Never paste your Razorpay Key Secret or Webhook Secret here. Store secrets only in Supabase Edge Function Secrets (<span className="font-mono">RAZORPAY_WEBHOOK_SECRET</span>).
                      </p>
                    </div>
                  )}

                  <div className="rounded-xl p-3.5 bg-white/5 border border-white/10 text-[11px] text-white/75 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-semibold text-white">Billing &amp; Verification Mode:</span>{' '}
                      Bill/invoice is always generated immediately as{' '}
                      <span className="font-mono text-amber-300 font-semibold">PENDING</span> until
                      confirmed by the owner (for Direct UPI / Cash) or the Razorpay webhook.
                    </div>
                    <select
                      value={payments.gatewayMode}
                      onChange={(e) =>
                        updatePayments({
                          gatewayMode: e.target.value as 'manual-verify' | 'demo-instant',
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-black/40 border border-white/20 text-xs text-white"
                    >
                      <option value="manual-verify">Bill First · Verify Manually / Webhook (Recommended)</option>
                      <option value="demo-instant">Demo Preview (Local Only)</option>
                    </select>
                  </div>
                </div>

                {/* Branding, Announcement Banner & PIN */}
                <div className="rounded-2xl p-5 border border-white/12 bg-black/20 space-y-4 text-xs">
                  <h3 className="font-display text-sm uppercase tracking-widest" style={{ color: theme.accentBright }}>
                    Restaurant Identity, Banner &amp; Security PIN
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-white/60 block mb-1">Restaurant Name</label>
                      <input
                        value={theme.restaurantName}
                        onChange={(e) => updateTheme({ restaurantName: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/20"
                      />
                    </div>
                    <div>
                      <label className="text-white/60 block mb-1">Subtitle</label>
                      <input
                        value={theme.restaurantSubtitle}
                        onChange={(e) => updateTheme({ restaurantSubtitle: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/20"
                      />
                    </div>
                    <div>
                      <label className="text-white/60 block mb-1">
                        {isCloudAuthRequired ? 'Owner Auth Status' : 'Local Demo PIN'}
                      </label>
                      {isCloudAuthRequired ? (
                        <div className="w-full px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-400/30 text-emerald-200 text-[11px]">
                          Managed securely by {isCloudSupabase ? 'Supabase Auth' : 'server OWNER_PASSWORD_HASH'} (never stored in public settings).
                        </div>
                      ) : (
                        <input
                          type="password"
                          value={theme.ownerPin}
                          onChange={(e) => updateTheme({ ownerPin: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/20 font-mono"
                        />
                      )}
                    </div>
                    <div>
                      <label className="text-white/60 block mb-1">Phone Number</label>
                      <input
                        value={theme.phoneDisplay}
                        onChange={(e) => updateTheme({ phoneDisplay: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/20"
                      />
                    </div>
                    <div>
                      <label className="text-white/60 block mb-1">WhatsApp Number (with country code)</label>
                      <input
                        value={theme.whatsappNumber}
                        onChange={(e) => updateTheme({ whatsappNumber: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/20 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-white/60 block mb-1">Opening Hours</label>
                      <input
                        value={theme.hours}
                        onChange={(e) => updateTheme({ hours: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/20"
                      />
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={theme.showAnnouncement}
                        onChange={(e) => updateTheme({ showAnnouncement: e.target.checked })}
                        className="accent-[#D4AF5A]"
                      />
                      <span>Show Top Offer Announcement Ribbon on Website</span>
                    </label>
                    <input
                      value={theme.announcementText}
                      onChange={(e) => updateTheme({ announcementText: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/20"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Dish Photo Camera / Upload Modal */}
      {photoEditItem && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div
            className="w-full max-w-md rounded-3xl p-6 border border-[#D4AF5A]/50 shadow-2xl space-y-4"
            style={{ backgroundColor: theme.bgPrimary }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[10px] uppercase tracking-[0.22em] text-[#F0D58C]">
                  Real Food Photography
                </div>
                <h4 className="font-display text-lg text-white leading-snug mt-0.5">
                  {photoEditItem.name}
                </h4>
              </div>
              <button
                onClick={() => setPhotoEditItem(null)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <DishPhotoPicker
              value={photoEditItem.image}
              fallbackPreview={getDishImage({ ...photoEditItem, image: undefined })}
              onChange={(img) => {
                updateMenuItem(photoEditItem.id, { image: img });
                setPhotoEditItem({ ...photoEditItem, image: img });
                flash(
                  img
                    ? `Updated photo for ${photoEditItem.name}!`
                    : `Reset photo for ${photoEditItem.name} to default.`
                );
              }}
            />

            <p className="text-[11px] text-white/60 leading-relaxed">
              On mobile, tapping <strong>Take Real Photo</strong> opens your camera directly so you can photograph freshly plated dishes and publish them live immediately.
            </p>

            <button
              onClick={() => setPhotoEditItem(null)}
              className="w-full py-2.5 rounded-full font-bold text-xs uppercase tracking-widest text-[#031E19] cursor-pointer"
              style={{
                background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright})`,
              }}
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Invoice Print Preview Modal */}
      {previewOrder && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto space-y-3">
            <div className="no-print flex items-center justify-between text-white">
              <div className="flex items-center gap-2 text-xs">
                <Clock className="w-3.5 h-3.5 text-[#F0D58C]" />
                <span>Invoice Style: <strong className="uppercase">{billing.style}</strong></span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => printInvoice(previewOrder, billing, theme)}
                  className="px-4 py-1.5 rounded-full bg-[#D4AF5A] text-[#031E19] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Print Bill
                </button>
                <button
                  onClick={() => printInvoice(previewOrder, billing, theme, 'thermal-pos')}
                  className="px-3.5 py-1.5 rounded-full border border-[#D4AF5A]/50 text-[#F0D58C] hover:bg-white/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> 80mm POS
                </button>
                <button
                  onClick={() => setPreviewOrder(null)}
                  className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <InvoiceReceipt order={previewOrder} billing={billing} theme={theme} />
          </div>
        </div>
      )}
    </div>
  );
};
