import React, { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Building2,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Copy,
  CreditCard,
  Flame,
  Lock,
  PackageCheck,
  Printer,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  dbCheckPublicOrderStatus,
  dbCreateRazorpayOrder,
  getSupabaseClient,
} from '../lib/supabase';
import { printInvoice } from '../utils/printBill';
import type { CartItem, OrderMode, SpiceLevel } from '../types/order';
import type { PaymentMethod, PaymentStatus, StoreOrder } from '../types/store';
import { ArabStreetCrest } from './Ornaments';
import { InvoiceReceipt } from './InvoiceReceipt';

interface CheckoutModalProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  orderMode: OrderMode;
  spiceLevel: SpiceLevel;
  notes: string;
  promoCode: string | null;
  pricing: {
    subtotal: number;
    discount: number;
    serviceCharge: number;
    deliveryFee: number;
    packagingFee: number;
    gst: number;
    total: number;
  };
  onPlaceOrder: (order: StoreOrder) => void;
  activeOrder: StoreOrder | null;
  onStartNewOrder: () => void;
}

const BANKS = ['HDFC Bank', 'ICICI Bank', 'State Bank of India', 'Axis Bank', 'Kotak Mahindra'];

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  open,
  onClose,
  items,
  orderMode,
  spiceLevel,
  notes,
  promoCode,
  pricing,
  onPlaceOrder,
  activeOrder,
  onStartNewOrder,
}) => {
  const { billing, payments, theme, formatPrice, dbProvider, dbConfig, renderConfig } = useStore();
  const hasCloudBackend =
    (dbProvider === 'supabase' && Boolean(dbConfig)) ||
    (dbProvider === 'render-api' && Boolean(renderConfig));

  const availableMethods: { id: PaymentMethod; label: string; sub: string; icon: typeof Smartphone }[] = [];
  if (payments.upiEnabled) {
    availableMethods.push({ id: 'upi', label: 'UPI / QR Pay', sub: 'GPay, PhonePe, Paytm', icon: Smartphone });
  }
  if (payments.razorpayEnabled) {
    availableMethods.push({ id: 'razorpay', label: 'Razorpay', sub: 'UPI, Cards, NetBanking', icon: CreditCard });
  }
  if (payments.cardEnabled) {
    availableMethods.push({ id: 'card', label: 'Card', sub: 'Credit / Debit Card', icon: CreditCard });
  }
  if (payments.netbankingEnabled) {
    availableMethods.push({ id: 'netbanking', label: 'Net Banking', sub: 'All Indian Banks', icon: Building2 });
  }
  if (payments.codEnabled) {
    availableMethods.push({ id: 'cod', label: 'Cash', sub: 'On Delivery / Counter', icon: Wallet });
  }
  if (payments.tablePayEnabled && orderMode === 'dine-in') {
    availableMethods.push({ id: 'table', label: 'Pay at Table', sub: 'After Dining', icon: PackageCheck });
  }

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [addressOrTable, setAddressOrTable] = useState('');
  const [liveStatus, setLiveStatus] = useState<{
    status?: StoreOrder['status'];
    paymentStatus?: PaymentStatus;
    transactionRef?: string;
  } | null>(null);
  const [rzpStatusMsg, setRzpStatusMsg] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    availableMethods[0]?.id ?? 'upi'
  );
  const [upiRef, setUpiRef] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [cardNumber, setCardNumber] = useState('');
  const [cardName, setCardName] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [selectedBank, setSelectedBank] = useState(BANKS[0]);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [progressStep, setProgressStep] = useState(0);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!availableMethods.some((m) => m.id === paymentMethod) && availableMethods[0]) {
      setPaymentMethod(availableMethods[0].id);
    }
  }, [orderMode, payments]);

  // Pre-fill customer's email if they signed in via optional Email OTP ("My Orders")
  useEffect(() => {
    if (!open || email || dbProvider !== 'supabase' || !dbConfig) return;
    const client = getSupabaseClient(dbConfig);
    if (!client) return;
    client.auth.getSession().then(({ data }) => {
      const userEmail = data.session?.user?.email;
      if (userEmail) setEmail(userEmail);
    }).catch(() => {});
  }, [open, email, dbProvider, dbConfig]);

  useEffect(() => {
    if (!activeOrder) {
      setLiveStatus(null);
      setRzpStatusMsg(null);
      return;
    }
    // Scroll confirmation modal cleanly to top so mobile users immediately see status!
    modalRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    setProgressStep(0);
    const t1 = window.setTimeout(() => setProgressStep(1), 2200);
    const t2 = window.setTimeout(() => setProgressStep(2), 5200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [activeOrder]);

  // Poll safe public order status RPC every 4s while payment is pending
  // so customer's screen flips to "Order Confirmed · Payment Verified" the instant
  // Razorpay webhook OR the Owner marks the order Paid!
  useEffect(() => {
    if (!activeOrder || dbProvider !== 'supabase' || !dbConfig) return;
    const currentPayStatus = liveStatus?.paymentStatus ?? activeOrder.paymentStatus;
    if (currentPayStatus === 'paid' || currentPayStatus === 'refunded') return;
    const client = getSupabaseClient(dbConfig);
    if (!client) return;

    let cancelled = false;
    const checkNow = async () => {
      const res = await dbCheckPublicOrderStatus(
        client,
        activeOrder.orderId,
        activeOrder.customerPhone
      );
      if (!cancelled && res) {
        setLiveStatus(res);
      }
    };
    const intervalId = window.setInterval(() => {
      void checkNow();
    }, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [activeOrder, liveStatus?.paymentStatus, dbProvider, dbConfig]);

  const displayedOrder: StoreOrder | null = activeOrder
    ? {
        ...activeOrder,
        status: liveStatus?.status ?? activeOrder.status,
        paymentStatus: liveStatus?.paymentStatus ?? activeOrder.paymentStatus,
        transactionRef: liveStatus?.transactionRef || activeOrder.transactionRef,
      }
    : null;

  const launchRazorpayCheckout = async (order: StoreOrder) => {
    if (dbProvider !== 'supabase' || !dbConfig) return;
    const client = getSupabaseClient(dbConfig);
    if (!client) return;
    setRzpStatusMsg('Opening secure Razorpay checkout…');
    const created = await dbCreateRazorpayOrder(client, order.orderId, order.customerPhone);
    if (!created.ok || !created.keyId || !created.razorpayOrderId) {
      setRzpStatusMsg(
        'Bill generated as Pending. Razorpay live keys are not yet configured on the server — you can also pay via UPI or at the counter.'
      );
      return;
    }

    // Load Razorpay Checkout script once
    const loaded = await new Promise<boolean>((resolve) => {
      if ((window as unknown as { Razorpay?: unknown }).Razorpay) return resolve(true);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
    if (!loaded) {
      setRzpStatusMsg('Could not load Razorpay popup. Check internet connection or pay via Direct UPI.');
      return;
    }

    const RazorpayCtor = (window as unknown as {
      Razorpay: new (opts: Record<string, unknown>) => { open: () => void };
    }).Razorpay;

    const rzp = new RazorpayCtor({
      key: created.keyId,
      amount: created.amount,
      currency: created.currency || 'INR',
      name: created.name || theme.restaurantName,
      description: created.description || `Order ${order.orderId}`,
      order_id: created.razorpayOrderId,
      prefill: created.prefill,
      notes: { order_id: order.orderId },
      theme: { color: theme.accent || '#D4AF5A' },
      handler: (response: { razorpay_payment_id?: string }) => {
        setRzpStatusMsg('Payment received! Verifying with Razorpay…');
        if (response?.razorpay_payment_id) {
          setLiveStatus((prev) => ({
            ...prev,
            transactionRef: response.razorpay_payment_id,
          }));
        }
        window.setTimeout(async () => {
          const check = await dbCheckPublicOrderStatus(client, order.orderId, order.customerPhone);
          if (check) setLiveStatus(check);
        }, 1800);
      },
      modal: {
        ondismiss: () => {
          setRzpStatusMsg('Payment not completed yet. Your bill remains saved as PENDING.');
        },
      },
    });
    rzp.open();
  };

  if (!open) return null;

  const upiUri = `upi://pay?pa=${encodeURIComponent(payments.upiId)}&pn=${encodeURIComponent(
    payments.upiMerchantName
  )}&am=${pricing.total}&cu=INR&tn=${encodeURIComponent(`${theme.restaurantName} Order`)}`;

  const copyUpi = () => {
    navigator.clipboard?.writeText(payments.upiId).catch(() => {});
    setCopiedUpi(true);
    window.setTimeout(() => setCopiedUpi(false), 2000);
  };

  const handleCardNumberChange = (v: string) => {
    const digits = v.replace(/\D/g, '').slice(0, 16);
    setCardNumber(digits.replace(/(\d{4})(?=\d)/g, '$1 '));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || phone.trim().length < 8) {
      setError('Please enter your full name and a valid mobile number.');
      return;
    }
    if (orderMode === 'delivery' && addressOrTable.trim().length < 6) {
      setError('Please enter your complete delivery address.');
      return;
    }
    if (paymentMethod === 'card' && (cardNumber.replace(/\s/g, '').length < 12 || cardCvv.length < 3)) {
      setError('Please enter valid card details (or choose UPI / Cash).');
      return;
    }
    setError('');
    setProcessing(true);

    window.setTimeout(() => {
      const rand = Math.floor(1000 + Math.random() * 9000);
      const uniqueOrderCode = `${String(Date.now()).slice(-4)}${Math.floor(10 + Math.random() * 90)}`;
      // CRITICAL: In cloud mode (Supabase / Render API), NEVER mark an online order 'paid'
      // before confirmation — even if legacy demo-instant is saved in site_settings!
      // Only verified Razorpay webhook OR Owner clicking "Mark Paid" flips status to 'paid'.
      const paymentStatus: PaymentStatus = hasCloudBackend
        ? 'pending'
        : payments.gatewayMode === 'demo-instant' && paymentMethod !== 'cod' && paymentMethod !== 'table'
        ? 'paid'
        : 'pending';
      const transactionRef =
        paymentMethod === 'upi'
          ? upiRef.trim() || `UPI-PEND-${rand}`
          : paymentMethod === 'razorpay'
          ? `RZP-PEND-${rand}`
          : paymentMethod === 'card'
          ? `CARD${cardNumber.replace(/\s/g, '').slice(-4)}${rand}`
          : paymentMethod === 'netbanking'
          ? `NB-${selectedBank.slice(0, 4).toUpperCase()}-${rand}`
          : `${paymentMethod.toUpperCase()}-${rand}`;

      const order: StoreOrder = {
        orderId: `${billing.invoicePrefix}-${uniqueOrderCode}`,
        createdAtIso: new Date().toISOString(),
        placedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        mode: orderMode,
        status: 'new',
        paymentStatus,
        paymentMethod,
        transactionRef,
        customerName: name.trim(),
        customerPhone: phone.trim(),
        customerEmail: email.trim(),
        addressOrTable:
          addressOrTable.trim() ||
          (orderMode === 'pickup' ? 'Self-Pickup at Reception Desk' : 'Assigned at Host Desk'),
        spiceLevel,
        notes,
        items: [...items],
        subtotal: pricing.subtotal,
        discount: pricing.discount,
        promoCode,
        serviceCharge: pricing.serviceCharge,
        deliveryFee: pricing.deliveryFee,
        packagingFee: pricing.packagingFee,
        gst: pricing.gst,
        total: pricing.total,
        estimatedMinutes: orderMode === 'delivery' ? 40 : orderMode === 'pickup' ? 25 : 22,
      };
      setProcessing(false);
      onPlaceOrder(order);
      if (paymentMethod === 'razorpay') {
        void launchRazorpayCheckout(order);
      }
    }, paymentMethod === 'cod' || paymentMethod === 'table' ? 120 : 350);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-[#02120E]/82 backdrop-blur-md"
        onClick={onClose}
      />

      <div
        ref={modalRef}
        className="relative z-10 w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl liquid-glass animate-modal-pop border border-[#D4AF5A]/50 shadow-[0_30px_90px_rgba(0,0,0,0.75)] text-[#F8F2E4]"
        style={{ backgroundColor: `${theme.bgPrimary}D9` }}
      >
        <button
          onClick={onClose}
          className="no-print absolute top-5 right-5 z-20 p-2 rounded-full border border-white/25 text-[#F0D58C] hover:bg-white/10 cursor-pointer"
          aria-label="Close checkout"
        >
          <X className="w-4 h-4" />
        </button>

        {displayedOrder ? (
          <div className="p-6 sm:p-9 space-y-6">
            <div className="text-center space-y-2">
              <ArabStreetCrest className="w-11 h-11 mx-auto" />
              {displayedOrder.paymentStatus === 'paid' ? (
                <>
                  <div className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-[11px] font-semibold uppercase tracking-widest">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Payment Verified · Order Confirmed
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl uppercase tracking-wide pt-1" style={{ color: theme.accentBright }}>
                    {theme.content.checkoutDoneTitle}
                  </h3>
                  <p className="text-xs text-white/75">
                    {displayedOrder.customerEmail
                      ? `Confirmation bill emailed to ${displayedOrder.customerEmail} · `
                      : ''}
                    Order ID{' '}
                    <span className="font-mono font-bold" style={{ color: theme.accentBright }}>
                      {displayedOrder.orderId}
                    </span>
                  </p>
                </>
              ) : (
                <>
                  <div className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-semibold uppercase tracking-widest">
                    <Clock className="w-3.5 h-3.5" />
                    {displayedOrder.paymentMethod === 'cod' || displayedOrder.paymentMethod === 'table'
                      ? 'Order Placed · Pay at Counter / Table'
                      : 'Order Placed · Payment Confirmation Pending'}
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl uppercase tracking-wide pt-1" style={{ color: theme.accentBright }}>
                    Payment Confirmation Pending
                  </h3>
                  <p className="text-xs text-white/75 leading-relaxed max-w-md mx-auto">
                    Order ID{' '}
                    <span className="font-mono font-bold" style={{ color: theme.accentBright }}>
                      {displayedOrder.orderId}
                    </span>{' '}
                    ·{' '}
                    {displayedOrder.customerEmail
                      ? `Confirmation update will be sent to ${displayedOrder.customerEmail} once payment is verified.`
                      : 'Add your email next time to receive instant confirmation updates and view past orders.'}{' '}
                    This screen also updates automatically once{' '}
                    {displayedOrder.paymentMethod === 'razorpay'
                      ? 'Razorpay verifies your payment.'
                      : 'the owner confirms your payment.'}
                  </p>
                  {rzpStatusMsg && (
                    <p className="text-[11px] text-[#F0D58C] bg-black/30 border border-[#D4AF5A]/35 px-3 py-2 rounded-xl inline-block mt-1">
                      {rzpStatusMsg}
                    </p>
                  )}
                  {displayedOrder.paymentMethod === 'razorpay' && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => void launchRazorpayCheckout(displayedOrder)}
                        className="px-6 py-2.5 rounded-full text-[#031E19] font-bold text-xs uppercase tracking-wider cursor-pointer shadow-lg"
                        style={{
                          background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright})`,
                        }}
                      >
                        Pay {formatPrice(displayedOrder.total)} via Razorpay
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Live Progress (shown as confirmed only when paid) */}
            <div className="no-print rounded-2xl p-4 bg-black/30 border border-white/12">
              <div className="flex items-center justify-between text-xs text-white/70 mb-3.5">
                <span className="uppercase tracking-widest font-semibold" style={{ color: theme.accentBright }}>
                  {displayedOrder.paymentStatus === 'paid' ? 'Kitchen Progress' : 'Order Status'}
                </span>
                <span className="inline-flex items-center gap-1 text-white">
                  <Clock className="w-3.5 h-3.5" style={{ color: theme.accentBright }} />~{displayedOrder.estimatedMinutes} mins
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  {
                    icon: displayedOrder.paymentStatus === 'paid' ? CheckCircle2 : Clock,
                    label:
                      displayedOrder.paymentStatus === 'paid'
                        ? 'Payment Confirmed'
                        : 'Awaiting Confirmation',
                    active: true,
                  },
                  {
                    icon: Flame,
                    label: 'On Charcoal Grill',
                    active: displayedOrder.paymentStatus === 'paid' && progressStep >= 1,
                  },
                  {
                    icon: ChefHat,
                    label: displayedOrder.mode === 'delivery' ? 'Royal Packing' : 'Plating Fresh',
                    active: displayedOrder.paymentStatus === 'paid' && progressStep >= 2,
                  },
                ].map((step) => {
                  const Icon = step.icon;
                  return (
                    <div
                      key={step.label}
                      className={`rounded-xl p-2.5 text-center border transition-all duration-500 ${
                        step.active
                          ? 'bg-white/12 border-[#D4AF5A]/60 text-[#F0D58C]'
                          : 'bg-black/20 border-white/10 text-white/40'
                      }`}
                    >
                      <Icon className="w-4 h-4 mx-auto mb-1" />
                      <div className="text-[10px] font-semibold leading-tight">{step.label}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Styled Invoice synced with Owner's Billing Style */}
            <InvoiceReceipt order={displayedOrder} billing={billing} theme={theme} />

            <div className="no-print flex flex-wrap gap-3 justify-center">
              <button
                onClick={() => printInvoice(displayedOrder, billing, theme)}
                className="inline-flex items-center gap-1.5 px-6 py-3 rounded-full border border-white/25 text-white hover:bg-white/10 text-xs font-semibold uppercase tracking-widest cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print Bill
              </button>
              <button
                onClick={() => printInvoice(displayedOrder, billing, theme, 'thermal-pos')}
                className="inline-flex items-center gap-1.5 px-5 py-3 rounded-full border border-[#D4AF5A]/45 text-[#F0D58C] hover:bg-white/10 text-xs font-semibold uppercase tracking-widest cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> 80mm POS
              </button>
              <button
                onClick={onStartNewOrder}
                className="px-7 py-3 rounded-full text-[#031E19] font-bold text-xs tracking-[0.14em] uppercase cursor-pointer shadow-lg"
                style={{
                  background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright})`,
                }}
              >
                {theme.content.checkoutDoneBtn}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-[0.26em]" style={{ color: theme.accentBright }}>
                Secure Checkout · {orderMode}
              </span>
              <h3 className="font-display text-2xl sm:text-3xl text-[#F8F2E4] uppercase tracking-wide mt-1">
                Guest Details &amp; Payment
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="text-xs font-medium text-white/85 block mb-1">Full Name *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full px-4 py-2.5 rounded-xl bg-black/30 border border-white/20 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#F0D58C]"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-white/85 block mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-4 py-2.5 rounded-xl bg-black/30 border border-white/20 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#F0D58C]"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-white/85 block mb-1">
                Email Address (optional — for bill &amp; order confirmation email)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-2.5 rounded-xl bg-black/30 border border-white/20 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#F0D58C]"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-white/85 block mb-1">
                {orderMode === 'delivery'
                  ? 'Delivery Address & Landmark *'
                  : orderMode === 'dine-in'
                  ? 'Table Number / Majlis Name (optional)'
                  : 'Preferred Pickup Time (optional)'}
              </label>
              <textarea
                rows={2}
                value={addressOrTable}
                onChange={(e) => setAddressOrTable(e.target.value)}
                placeholder={
                  orderMode === 'delivery'
                    ? 'Flat / House No., Street, Area, Landmark…'
                    : orderMode === 'dine-in'
                    ? 'e.g., Majlis 3 or Table 12'
                    : 'e.g., Ready by 8:30 PM'
                }
                className="w-full px-4 py-2.5 rounded-xl bg-black/30 border border-white/20 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#F0D58C]"
              />
            </div>

            {/* Interactive Payment Options */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-widest" style={{ color: theme.accentBright }}>
                  Choose Payment Option
                </label>
                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-300">
                  <ShieldCheck className="w-3.5 h-3.5" /> {payments.gatewayLabel}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {availableMethods.map((pm) => {
                  const Icon = pm.icon;
                  const active = paymentMethod === pm.id;
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPaymentMethod(pm.id)}
                      className={`flex flex-col items-center justify-center gap-1 py-3 px-2 rounded-xl border text-center transition-all cursor-pointer ${
                        active
                          ? 'text-[#031E19] border-transparent shadow-md'
                          : 'bg-black/25 text-white/85 border-white/15 hover:border-white/35'
                      }`}
                      style={
                        active
                          ? {
                              background: `linear-gradient(135deg, ${theme.accent}, ${theme.accentBright})`,
                            }
                          : undefined
                      }
                    >
                      <Icon className="w-4 h-4" />
                      <span className="text-[11px] font-bold leading-tight">{pm.label}</span>
                      <span className={`text-[9px] leading-tight ${active ? 'text-[#031E19]/75' : 'text-white/50'}`}>
                        {pm.sub}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Dynamic Payment Panel */}
              {paymentMethod === 'upi' && (
                <div className="rounded-2xl p-4 bg-black/30 border border-white/15 flex flex-col sm:flex-row items-center gap-5">
                  <div className="bg-white p-2.5 rounded-2xl shrink-0 shadow-lg">
                    <QRCodeSVG value={upiUri} size={118} level="M" />
                  </div>
                  <div className="space-y-2.5 text-xs flex-1 text-center sm:text-left">
                    <div className="font-semibold text-white">
                      Scan with GPay, PhonePe, Paytm or any UPI App
                    </div>
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/8 border border-white/15 font-mono text-[11px]">
                      <span style={{ color: theme.accentBright }}>{payments.upiId}</span>
                      <button
                        type="button"
                        onClick={copyUpi}
                        className="text-white/75 hover:text-white cursor-pointer"
                        title="Copy UPI ID"
                      >
                        {copiedUpi ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                      <a
                        href={upiUri}
                        className="px-3.5 py-1.5 rounded-full bg-white text-[#06352C] font-bold text-[11px] hover:brightness-95"
                      >
                        Open UPI App · {formatPrice(pricing.total)}
                      </a>
                    </div>
                    <input
                      type="text"
                      value={upiRef}
                      onChange={(e) => setUpiRef(e.target.value)}
                      placeholder="Optional: Enter UPI UTR / Ref ID after paying"
                      className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-[11px] font-mono text-white placeholder:text-white/35"
                    />
                  </div>
                </div>
              )}

              {paymentMethod === 'razorpay' && (
                <div className="rounded-2xl p-4 bg-black/30 border border-[#D4AF5A]/30 space-y-2 text-xs text-white/85">
                  <div className="font-semibold text-[#F0D58C] flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Razorpay Secure Checkout</span>
                  </div>
                  <p className="text-white/70">
                    Your order bill will be generated immediately as <strong className="text-amber-300">Payment Pending</strong> and automatically marked <strong className="text-emerald-300">Paid</strong> once Razorpay confirms the payment via webhook.
                  </p>
                  {!payments.razorpayKeyId && (
                    <p className="text-[11px] text-amber-200/80">
                      Note: Owner has not entered a Razorpay Public Key ID yet — order will still be placed &amp; billed for manual confirmation.
                    </p>
                  )}
                </div>
              )}

              {paymentMethod === 'card' && (
                <div className="rounded-2xl p-4 bg-black/30 border border-white/15 space-y-3">
                  <input
                    type="text"
                    value={cardNumber}
                    onChange={(e) => handleCardNumberChange(e.target.value)}
                    placeholder="Card Number (e.g. 4242 4242 4242 4242)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/20 text-sm font-mono text-white"
                  />
                  <div className="grid grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={cardName}
                      onChange={(e) => setCardName(e.target.value)}
                      placeholder="Name on Card"
                      className="col-span-3 sm:col-span-1 px-3 py-2 rounded-xl bg-black/40 border border-white/20 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={cardExpiry}
                      onChange={(e) => setCardExpiry(e.target.value.slice(0, 5))}
                      placeholder="MM/YY"
                      className="px-3 py-2 rounded-xl bg-black/40 border border-white/20 text-xs font-mono text-white"
                    />
                    <input
                      type="password"
                      value={cardCvv}
                      onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="CVV"
                      className="px-3 py-2 rounded-xl bg-black/40 border border-white/20 text-xs font-mono text-white"
                    />
                  </div>
                  <div className="text-[10px] text-white/55 flex items-center gap-1.5">
                    <Lock className="w-3 h-3" /> Demo checkout — no real card is charged.
                  </div>
                </div>
              )}

              {paymentMethod === 'netbanking' && (
                <div className="rounded-2xl p-4 bg-black/30 border border-white/15">
                  <label className="text-[11px] text-white/70 block mb-2">Select Your Bank</label>
                  <div className="flex flex-wrap gap-2">
                    {BANKS.map((bank) => (
                      <button
                        key={bank}
                        type="button"
                        onClick={() => setSelectedBank(bank)}
                        className={`px-3 py-1.5 rounded-full text-xs border cursor-pointer ${
                          selectedBank === bank
                            ? 'bg-white text-[#042A23] font-bold border-white'
                            : 'border-white/20 text-white/80'
                        }`}
                      >
                        {bank}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(paymentMethod === 'cod' || paymentMethod === 'table') && (
                <div className="rounded-2xl p-3.5 bg-black/25 border border-white/15 text-xs text-white/80">
                  {paymentMethod === 'cod'
                    ? `Pay ${formatPrice(pricing.total)} in cash or UPI upon delivery / pickup.`
                    : `Your order will be served directly to your table and billed at the end of your meal.`}
                </div>
              )}
            </div>

            {error && (
              <p className="text-xs text-rose-200 bg-rose-500/15 border border-rose-400/40 px-4 py-2.5 rounded-xl">
                {error}
              </p>
            )}

            <div className="pt-3 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-[10px] uppercase tracking-widest text-white/60">
                  Payable Total ({billing.gstEnabled ? `incl. ${billing.gstRate}% GST` : 'no tax'})
                </div>
                <div className="font-display text-2xl tabular-nums" style={{ color: theme.accentBright }}>
                  {formatPrice(pricing.total)}
                </div>
              </div>
              <button
                type="submit"
                disabled={processing}
                className="px-8 py-3.5 rounded-full text-[#031E19] font-bold text-xs tracking-[0.16em] uppercase shadow-lg hover:brightness-110 transition-all cursor-pointer disabled:opacity-60"
                style={{
                  background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright}, ${theme.accent})`,
                }}
              >
                {processing
                  ? 'Generating Bill…'
                  : paymentMethod === 'cod' || paymentMethod === 'table'
                  ? theme.content.checkoutConfirmBtn
                  : paymentMethod === 'razorpay'
                  ? `Place Order & Bill · ${formatPrice(pricing.total)}`
                  : payments.gatewayMode === 'manual-verify'
                  ? `Generate Bill · ${formatPrice(pricing.total)}`
                  : `Pay ${formatPrice(pricing.total)} & Order`}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
