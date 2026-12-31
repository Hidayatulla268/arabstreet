import React from 'react';
import { Clock, Mail, MapPin, Phone, Shield } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ArabStreetCrest, DiamondFlourish } from './Ornaments';

interface FooterProps {
  onOpenReservation: () => void;
  onOpenOwner: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenReservation, onOpenOwner }) => {
  const { theme } = useStore();
  return (
    <footer
      id="contact"
      className="relative text-[#E9DFC8] border-t border-[#D4AF5A]/30"
      style={{ backgroundColor: theme.bgDeep }}
    >
      <div className="royal-tile-border" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <ArabStreetCrest className="w-11 h-11" />
              <div>
                <h3 className="font-display text-2xl tracking-[0.16em] uppercase" style={{ color: theme.accentBright }}>
                  {theme.restaurantName}
                </h3>
                <p className="text-[11px] tracking-[0.28em] uppercase text-[#C8BEAA]">
                  {theme.restaurantSubtitle}
                </p>
              </div>
            </div>
            <p className="text-sm text-[#C8BEAA] max-w-md leading-relaxed">
              Authentic royal Yemeni Mandi platters, charcoal-fired Tandoor kebabs, fragrant Dum Biryanis,
              coastal seafood starters, and celebratory Special Thalis crafted fresh every day for families.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <a
                href="#menu"
                className="px-5 py-2.5 rounded-full bg-[#D4AF5A] text-[#031E19] font-bold text-xs uppercase tracking-widest hover:brightness-110 transition-all"
              >
                Order Online
              </a>
              <button
                onClick={onOpenReservation}
                className="px-5 py-2.5 rounded-full border border-[#D4AF5A]/45 text-[#F0D58C] hover:bg-[#D4AF5A]/15 text-xs font-semibold uppercase tracking-widest transition-all cursor-pointer"
              >
                Reserve Majlis
              </button>
              <button
                onClick={onOpenOwner}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full border border-white/20 text-white/80 hover:text-white hover:border-[#D4AF5A]/50 text-xs font-semibold uppercase tracking-widest transition-all cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" />
                Owner Dashboard
              </button>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="font-display text-sm text-[#F0D58C] uppercase tracking-[0.18em] mb-4">
              Menu Highlights
            </h4>
            <ul className="space-y-2.5 text-sm text-[#C8BEAA]">
              <li><a href="#cat-mandi" className="hover:text-[#F0D58C] transition-colors">Royal Arabian Mandi</a></li>
              <li><a href="#cat-special-thalis" className="hover:text-[#F0D58C] transition-colors">Special Family Thalis</a></li>
              <li><a href="#cat-biryani" className="hover:text-[#F0D58C] transition-colors">Mutton &amp; Chicken Dum Biryani</a></li>
              <li><a href="#cat-kebabs" className="hover:text-[#F0D58C] transition-colors">Clay-Oven Kebabs</a></li>
              <li><a href="#cat-sea-food" className="hover:text-[#F0D58C] transition-colors">Coastal Sea Food</a></li>
              <li><a href="#cat-veg-curries" className="hover:text-[#F0D58C] transition-colors">Veg &amp; Non-Veg Curries</a></li>
            </ul>
          </div>

          {/* Visit & Hours */}
          <div className="space-y-3.5 text-sm text-[#C8BEAA]">
            <h4 className="font-display text-sm text-[#F0D58C] uppercase tracking-[0.18em] mb-4">
              Hours &amp; Contact
            </h4>
            <div className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-[#F0D58C] shrink-0 mt-0.5" />
              <div>
                <div className="text-[#F8F2E4] font-medium">{theme.hours}</div>
                <div className="text-xs">{theme.lastOrder}</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Phone className="w-4 h-4 text-[#F0D58C] shrink-0 mt-0.5" />
              <span>{theme.phoneDisplay}</span>
            </div>
            <div className="flex items-start gap-2.5">
              <Mail className="w-4 h-4 text-[#F0D58C] shrink-0 mt-0.5" />
              <span className="break-all">{theme.email}</span>
            </div>
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#F0D58C] shrink-0 mt-0.5" />
              <span className="text-xs leading-relaxed">{theme.address}</span>
            </div>
          </div>
        </div>

        <DiamondFlourish className="my-10 max-w-lg mx-auto opacity-60" />

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#C8BEAA]/70">
          <p>© {new Date().getFullYear()} {theme.restaurantName} — {theme.restaurantSubtitle}. All rights reserved.</p>
          <p>Prices shown live from Owner Console · Secure UPI, Card &amp; Cash Checkout</p>
        </div>
      </div>
    </footer>
  );
};
