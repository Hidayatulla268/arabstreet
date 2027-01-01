import React, { useEffect, useRef, useState } from 'react';
import { Calendar, History, Menu, Shield, ShoppingBag, X } from 'lucide-react';
import { ArabStreetCrest } from './Ornaments';
import { useStore } from '../context/StoreContext';

interface NavbarProps {
  cartCount: number;
  cartSubtotal: number;
  onOpenCart: () => void;
  onOpenReservation: () => void;
  onOpenOwner: () => void;
  onOpenMyOrders: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  cartCount,
  cartSubtotal,
  onOpenCart,
  onOpenReservation,
  onOpenOwner,
  onOpenMyOrders,
}) => {
  const { theme, formatPrice } = useStore();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Dynamically measure exact fixed header height (ribbon + nav) so sticky menu bar NEVER hides behind it
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const syncOffset = () => {
      document.documentElement.style.setProperty(
        '--header-offset',
        `${Math.ceil(el.getBoundingClientRect().height)}px`
      );
    };
    syncOffset();
    const ro = new ResizeObserver(syncOffset);
    ro.observe(el);
    window.addEventListener('resize', syncOffset);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', syncOffset);
    };
  }, [theme.showAnnouncement, theme.announcementText]);

  const navLinks = [
    { href: '#signatures', label: 'Signature Feasts' },
    { href: '#menu', label: 'Full Menu' },
    { href: '#ambiance', label: 'Royal Majlis' },
    { href: '#contact', label: 'Visit Us' },
  ];

  return (
    <header
      ref={headerRef}
      className={`fixed top-0 inset-x-0 z-40 transition-all duration-500 ${
        scrolled
          ? 'liquid-glass-nav border-b border-[#D4AF5A]/35'
          : 'bg-gradient-to-b from-[#031E19]/88 via-[#031E19]/45 to-transparent border-b border-transparent'
      }`}
      style={{
        backgroundColor: scrolled ? `${theme.bgDeep}DE` : undefined,
      }}
    >
      {theme.showAnnouncement && theme.announcementText && (
        <div
          className="text-center text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] uppercase py-1.5 px-4 truncate"
          style={{
            background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright}, ${theme.accent})`,
            color: theme.bgDeep,
          }}
        >
          {theme.announcementText}
        </div>
      )}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-4">
        {/* Brand */}
        <a href="#top" className="flex items-center gap-3 group shrink-0">
          <ArabStreetCrest className="w-10 h-10 transition-transform duration-500 group-hover:rotate-12" />
          <div className="leading-none">
            <span
              className="block font-display text-lg sm:text-xl tracking-[0.16em] uppercase"
              style={{ color: theme.accentBright }}
            >
              {theme.restaurantName}
            </span>
            <span className="block text-[10px] tracking-[0.28em] uppercase text-[#C8BEAA] mt-1">
              {theme.restaurantSubtitle}
            </span>
          </div>
        </a>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-8">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-xs font-medium tracking-[0.2em] uppercase text-[#E9DFC8]/85 hover:text-[#F0D58C] transition-colors relative py-1 after:content-[''] after:absolute after:bottom-0 after:left-0 after:w-0 after:h-[1px] after:bg-[#D4AF5A] hover:after:w-full after:transition-all after:duration-300"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <button
            onClick={onOpenMyOrders}
            className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full border border-white/20 text-white/80 hover:text-white hover:border-[#F0D58C]/60 transition-all text-[11px] font-medium tracking-[0.12em] uppercase cursor-pointer"
            title="View past orders with email login (optional)"
          >
            <History className="w-3.5 h-3.5" />
            <span>My Orders</span>
          </button>

          <button
            onClick={onOpenOwner}
            className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full border border-white/20 text-white/80 hover:text-white hover:border-[#F0D58C]/60 transition-all text-[11px] font-medium tracking-[0.12em] uppercase cursor-pointer"
            title="Owner Dashboard"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Owner</span>
          </button>

          <button
            onClick={onOpenReservation}
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[#D4AF5A]/45 text-[#F0D58C] hover:bg-[#D4AF5A]/15 transition-all text-xs font-medium tracking-[0.14em] uppercase cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>{theme.content.navBookBtn}</span>
          </button>

          <button
            onClick={onOpenCart}
            className="relative inline-flex items-center gap-2.5 px-4 sm:px-5 py-2.5 rounded-full text-[#031E19] font-semibold text-xs tracking-[0.12em] uppercase shadow-[0_6px_22px_rgba(212,175,90,0.32)] hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
            style={{
              background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright}, ${theme.accent})`,
            }}
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="hidden sm:inline">Order</span>
            <span className="tabular-nums font-bold">
              {cartCount > 0 ? `${cartCount} · ${formatPrice(cartSubtotal)}` : '0'}
            </span>
          </button>

          <button
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden p-2 rounded-full border border-[#D4AF5A]/30 text-[#F0D58C] hover:bg-[#D4AF5A]/10 cursor-pointer"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#031E19]/98 backdrop-blur-xl border-b border-[#D4AF5A]/25 px-6 py-5 space-y-4">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="block text-sm tracking-[0.18em] uppercase text-[#F8F2E4] hover:text-[#F0D58C] py-1"
            >
              {link.label}
            </a>
          ))}
          <button
            onClick={() => {
              setMobileOpen(false);
              onOpenReservation();
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full border border-[#D4AF5A]/50 text-[#F0D58C] text-xs font-medium tracking-[0.15em] uppercase"
          >
            <Calendar className="w-4 h-4" />
            <span>Reserve a Family Majlis</span>
          </button>
          <button
            onClick={() => {
              setMobileOpen(false);
              onOpenMyOrders();
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full border border-white/20 text-white/85 text-xs font-medium tracking-[0.15em] uppercase"
          >
            <History className="w-4 h-4" />
            <span>My Past Orders</span>
          </button>
          <button
            onClick={() => {
              setMobileOpen(false);
              onOpenOwner();
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full border border-white/20 text-white/85 text-xs font-medium tracking-[0.15em] uppercase"
          >
            <Shield className="w-4 h-4" />
            <span>Owner Dashboard</span>
          </button>
        </div>
      )}
    </header>
  );
};
