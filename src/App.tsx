import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Check, ShoppingBag } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { SignatureShowcase } from './components/SignatureShowcase';
import { MenuSection } from './components/MenuSection';
import { AmbianceSection } from './components/AmbianceSection';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { CustomerOrdersModal } from './components/CustomerOrdersModal';
import { ReservationModal } from './components/ReservationModal';
import { Footer } from './components/Footer';
import { PageLoader } from './components/PageLoader';
import { ScrollProgressBar } from './components/ScrollProgressBar';
import { FestivalOverlay } from './components/FestivalOverlay';
import { FestivalBanner } from './components/FestivalBanner';
import { useStore } from './context/StoreContext';

const OwnerDashboard = lazy(() =>
  import('./components/OwnerDashboard').then((m) => ({ default: m.OwnerDashboard }))
);
import type { CategoryId, MenuItem, PriceVariant } from './data/menu';
import type { CartItem, OrderMode, SpiceLevel } from './types/order';
import type { StoreOrder } from './types/store';

const CART_STORAGE_KEY = 'arab-street-cart-v1';

export default function App() {
  const { menuItems, billing, theme, formatPrice, recordOrder, dbProvider, dbConfig, renderConfig } = useStore();
  const hasCloudBackend =
    (dbProvider === 'supabase' && Boolean(dbConfig)) ||
    (dbProvider === 'render-api' && Boolean(renderConfig));

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [activeCategory, setActiveCategory] = useState<CategoryId | 'all'>('all');
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [reservationOpen, setReservationOpen] = useState(false);
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [myOrdersOpen, setMyOrdersOpen] = useState(false);
  const [reservationSpaceId, setReservationSpaceId] = useState<string | undefined>(undefined);
  const [orderMode, setOrderMode] = useState<OrderMode>('delivery');
  const [spiceLevel, setSpiceLevel] = useState<SpiceLevel>('Medium');
  const [notes, setNotes] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [activeOrder, setActiveOrder] = useState<StoreOrder | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (window.location.hash === '#owner') {
      setOwnerOpen(true);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout((window as unknown as { __asToast?: number }).__asToast);
    (window as unknown as { __asToast?: number }).__asToast = window.setTimeout(() => {
      setToast(null);
    }, 2200);
  }, []);

  const getQuantity = useCallback(
    (itemId: string, variantId?: string) => {
      const key = `${itemId}::${variantId || 'base'}`;
      return cart.find((c) => c.key === key)?.quantity ?? 0;
    },
    [cart]
  );

  const handleAddItem = useCallback(
    (item: MenuItem, variant?: PriceVariant) => {
      const key = `${item.id}::${variant?.id || 'base'}`;
      const price = variant ? variant.price : (item.price ?? 0);
      setCart((prev) => {
        const idx = prev.findIndex((c) => c.key === key);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
          return next;
        }
        return [
          ...prev,
          {
            key,
            itemId: item.id,
            name: item.name,
            dietary: item.dietary,
            variantId: variant?.id,
            variantLabel: variant?.label,
            serves: variant?.serves,
            price,
            quantity: 1,
          },
        ];
      });
      showToast(`Added ${item.name}${variant ? ` (${variant.label})` : ''}`);
    },
    [showToast]
  );

  const handleUpdateQty = useCallback(
    (itemId: string, variantId: string | undefined, delta: number) => {
      const key = `${itemId}::${variantId || 'base'}`;
      setCart((prev) =>
        prev
          .map((c) => (c.key === key ? { ...c, quantity: c.quantity + delta } : c))
          .filter((c) => c.quantity > 0)
      );
    },
    []
  );

  const handleRemoveItem = useCallback((key: string) => {
    setCart((prev) => prev.filter((c) => c.key !== key));
  }, []);

  const handleClearCart = useCallback(() => {
    setCart([]);
    setAppliedPromo(null);
  }, []);

  const pricing = useMemo(() => {
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    let discount = 0;
    if (appliedPromo) {
      const rule = billing.promoCodes.find((p) => p.code === appliedPromo && p.enabled);
      if (rule && subtotal >= rule.minOrder) {
        if (rule.discountPercent) {
          discount = Math.round((subtotal * rule.discountPercent) / 100);
        } else if (rule.flatDiscount) {
          discount = rule.flatDiscount;
        }
      }
    }
    const taxable = Math.max(0, subtotal - discount);
    const serviceCharge =
      billing.serviceChargeEnabled && subtotal > 0
        ? Math.round((taxable * billing.serviceChargeRate) / 100)
        : 0;
    const gst =
      billing.gstEnabled && subtotal > 0
        ? Math.round(((taxable + serviceCharge) * billing.gstRate) / 100)
        : 0;
    const deliveryFee =
      orderMode === 'delivery' && subtotal > 0 && subtotal < billing.freeDeliveryThreshold
        ? billing.deliveryFee
        : 0;
    const packagingFee = orderMode === 'dine-in' || subtotal === 0 ? 0 : billing.packagingFee;
    const total = taxable + serviceCharge + gst + deliveryFee + packagingFee;
    return { subtotal, discount, serviceCharge, deliveryFee, packagingFee, gst, total };
  }, [cart, appliedPromo, orderMode, billing]);

  const cartCount = useMemo(() => cart.reduce((sum, i) => sum + i.quantity, 0), [cart]);

  const handleExploreCategory = (catId: CategoryId) => {
    setActiveCategory(catId);
    window.setTimeout(() => {
      document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  };

  const handleJumpToMenu = (itemId: string) => {
    const item = menuItems.find((m) => m.id === itemId);
    if (!item) return;
    setActiveCategory(item.category);
    setHighlightedItemId(itemId);
    window.setTimeout(() => {
      const el = document.getElementById(`dish-${itemId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });
      }
    }, 100);
    window.setTimeout(() => setHighlightedItemId(null), 3500);
  };

  const handleOpenReservation = (spaceId?: string) => {
    setReservationSpaceId(spaceId);
    setReservationOpen(true);
  };

  const handlePlaceOrder = (order: StoreOrder) => {
    const safeOrder: StoreOrder = hasCloudBackend
      ? { ...order, status: 'new', paymentStatus: 'pending' }
      : order;
    recordOrder(safeOrder);
    setActiveOrder(safeOrder);
    setCart([]);
    setAppliedPromo(null);
    setNotes('');
  };

  return (
    <div
      className="min-h-screen text-[#F8F2E4] selection:bg-[#D4AF5A] selection:text-[#042A23]"
      style={{ backgroundColor: theme.bgPrimary }}
    >
      <PageLoader
        restaurantName={theme.restaurantName}
        restaurantSubtitle={theme.restaurantSubtitle}
      />
      <ScrollProgressBar />
      <FestivalOverlay festival={theme.festival || 'none'} enabled={theme.festivalEffects !== false} />
      <Navbar
        cartCount={cartCount}
        cartSubtotal={pricing.subtotal}
        onOpenCart={() => setCartOpen(true)}
        onOpenReservation={() => handleOpenReservation()}
        onOpenOwner={() => setOwnerOpen(true)}
        onOpenMyOrders={() => setMyOrdersOpen(true)}
      />

      <main>
        <Hero
          onOpenReservation={() => handleOpenReservation()}
          onExploreCategory={handleExploreCategory}
        />

        <FestivalBanner
          onExplore={() => {
            document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });
          }}
        />

        <SignatureShowcase
          onAddItem={handleAddItem}
          onJumpToMenu={handleJumpToMenu}
        />

        <MenuSection
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
          highlightedItemId={highlightedItemId}
          getQuantity={getQuantity}
          onAdd={handleAddItem}
          onUpdateQty={handleUpdateQty}
        />

        <AmbianceSection onOpenReservation={handleOpenReservation} />
      </main>

      <Footer
        onOpenReservation={() => handleOpenReservation()}
        onOpenOwner={() => setOwnerOpen(true)}
      />

      {/* Slide-Over Cart Drawer */}
      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        orderMode={orderMode}
        onOrderModeChange={setOrderMode}
        spiceLevel={spiceLevel}
        onSpiceLevelChange={setSpiceLevel}
        notes={notes}
        onNotesChange={setNotes}
        appliedPromo={appliedPromo}
        onApplyPromo={setAppliedPromo}
        onUpdateQty={handleUpdateQty}
        onAddExtra={(item) => handleAddItem(item)}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
        onProceedCheckout={() => {
          setActiveOrder(null);
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
        pricing={pricing}
      />

      {/* Checkout, Payments & Styled Receipt Modal */}
      <CheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        items={cart}
        orderMode={orderMode}
        spiceLevel={spiceLevel}
        notes={notes}
        promoCode={appliedPromo}
        pricing={pricing}
        onPlaceOrder={handlePlaceOrder}
        activeOrder={activeOrder}
        onStartNewOrder={() => {
          setActiveOrder(null);
          setCheckoutOpen(false);
          document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });
        }}
      />

      {/* Optional Passwordless Email Login — Customer Past Orders */}
      <CustomerOrdersModal
        open={myOrdersOpen}
        onClose={() => setMyOrdersOpen(false)}
      />

      {/* Table / Private Majlis Reservation Modal */}
      <ReservationModal
        open={reservationOpen}
        initialSpaceId={reservationSpaceId}
        onClose={() => setReservationOpen(false)}
      />

      {/* Owner Management Console (Lazy-loaded for instant storefront speed) */}
      {ownerOpen && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#031E19]/90 backdrop-blur-md text-[#F0D58C] text-xs uppercase tracking-[0.26em]">
              Opening Owner Console…
            </div>
          }
        >
          <OwnerDashboard open={ownerOpen} onClose={() => setOwnerOpen(false)} />
        </Suspense>
      )}

      {/* Floating Mobile / Quick Order Pill - Liquid Glass */}
      {cartCount > 0 && !cartOpen && !checkoutOpen && !ownerOpen && (
        <div className="no-print fixed bottom-5 inset-x-0 z-30 flex justify-center px-4 pointer-events-none">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="pointer-events-auto animate-pill-in inline-flex items-center gap-4 px-6 py-3.5 rounded-full liquid-pill border border-[#F0D58C]/65 text-[#F8F2E4] hover:scale-[1.03] active:scale-[0.97] transition-all cursor-pointer"
            style={{ backgroundColor: `${theme.bgDeep}B8` }}
          >
            <span
              className="inline-flex items-center justify-center w-8 h-8 rounded-full text-[#031E19]"
              style={{ backgroundColor: theme.accent }}
            >
              <ShoppingBag className="w-4 h-4" />
            </span>
            <div className="text-left leading-tight">
              <div
                className="text-[11px] uppercase tracking-widest font-semibold"
                style={{ color: theme.accentBright }}
              >
                {cartCount} {cartCount === 1 ? 'Item' : 'Items'} in Platter
              </div>
              <div className="text-sm font-bold tabular-nums">
                {formatPrice(pricing.subtotal)}{' '}
                <span className="text-xs font-normal text-[#C8BEAA]">+ taxes</span>
              </div>
            </div>
            <span
              className="ml-2 px-4 py-1.5 rounded-full text-[#031E19] text-xs font-bold uppercase tracking-wider"
              style={{
                background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright})`,
              }}
            >
              Pay &amp; Order
            </span>
          </button>
        </div>
      )}

      {/* Subtle Add-to-Cart Toast */}
      {toast && (
        <div className="fixed top-24 right-4 sm:right-6 z-50 pointer-events-none">
          <div className="animate-toast-in inline-flex items-center gap-2.5 px-4 py-2.5 rounded-full liquid-pill bg-[#031E19]/92 border border-[#D4AF5A]/60 text-[#F8F2E4] text-xs font-medium">
            <span className="w-5 h-5 rounded-full bg-[#1E824C] flex items-center justify-center text-white">
              <Check className="w-3 h-3" />
            </span>
            <span>{toast}</span>
          </div>
        </div>
      )}
    </div>
  );
}
