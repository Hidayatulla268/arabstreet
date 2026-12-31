import type { CategoryId, DietaryType, MenuItem, PriceVariant } from '../data/menu';
import type { OrderMode, SpiceLevel } from './order';

export type OrderStatus =
  | 'new'
  | 'preparing'
  | 'ready'
  | 'out-for-delivery'
  | 'completed'
  | 'cancelled';

export type PaymentStatus = 'paid' | 'pending' | 'refunded';

export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'cod' | 'table';

export type BillingStyleId = 'royal-emerald' | 'ivory-classic' | 'thermal-pos';

export type ThemePresetId =
  | 'emerald-gold'
  | 'sapphire-rosegold'
  | 'burgundy-brass'
  | 'obsidian-champagne';

export type FontPairingId = 'cinzel-cormorant' | 'playfair-lora' | 'royal-modern';

export type ButtonShapeId = 'pill' | 'rounded' | 'sharp';

export type SurfaceStyleId = 'glassy' | 'soft' | 'solid';

export interface PromoCodeRule {
  code: string;
  label: string;
  discountPercent?: number;
  flatDiscount?: number;
  minOrder: number;
  enabled: boolean;
}

export interface BillingSettings {
  style: BillingStyleId;
  currencySymbol: string;
  invoicePrefix: string;
  gstin: string;
  gstEnabled: boolean;
  gstRate: number; // percentage e.g. 5
  serviceChargeEnabled: boolean;
  serviceChargeRate: number; // percentage e.g. 5
  deliveryFee: number;
  freeDeliveryThreshold: number;
  packagingFee: number;
  footerNote: string;
  showOrderQrNote: boolean;
  dailyBudgetTarget: number;
  foodCostPercent: number;
  dailyFixedExpense: number;
  promoCodes: PromoCodeRule[];
}

export interface ThemeSettings {
  presetId: ThemePresetId;
  bgDeep: string;
  bgPrimary: string;
  bgMid: string;
  bgCard: string;
  accent: string;
  accentBright: string;
  surfaceLight: string;
  surfaceText: string;
  fontPairing: FontPairingId;
  buttonShape: ButtonShapeId;
  surfaceStyle: SurfaceStyleId;
  showAnnouncement: boolean;
  announcementText: string;
  restaurantName: string;
  restaurantSubtitle: string;
  tagline: string;
  phoneDisplay: string;
  whatsappNumber: string;
  email: string;
  hours: string;
  lastOrder: string;
  address: string;
  ownerPin: string;
}

export interface PaymentSettings {
  upiEnabled: boolean;
  upiId: string;
  upiMerchantName: string;
  cardEnabled: boolean;
  netbankingEnabled: boolean;
  codEnabled: boolean;
  tablePayEnabled: boolean;
  gatewayMode: 'demo-instant' | 'manual-verify';
  gatewayLabel: string;
}

export interface OrderItemSnapshot {
  key: string;
  itemId: string;
  name: string;
  dietary: DietaryType;
  variantId?: string;
  variantLabel?: string;
  serves?: string;
  price: number;
  quantity: number;
}

export interface StoreOrder {
  orderId: string;
  createdAtIso: string;
  placedAt: string;
  mode: OrderMode;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  transactionRef: string;
  customerName: string;
  customerPhone: string;
  addressOrTable: string;
  spiceLevel: SpiceLevel;
  notes: string;
  items: OrderItemSnapshot[];
  subtotal: number;
  discount: number;
  promoCode?: string | null;
  serviceCharge: number;
  deliveryFee: number;
  packagingFee: number;
  gst: number;
  total: number;
  estimatedMinutes: number;
  isSample?: boolean;
}

export interface NewMenuItemInput {
  name: string;
  category: CategoryId;
  subCategory?: string;
  dietary: DietaryType;
  description: string;
  price?: number;
  variants?: PriceVariant[];
  isChefSpecial?: boolean;
  isBestseller?: boolean;
  isSpicy?: boolean;
  isShareable?: boolean;
  unitLabel?: string;
  inStock?: boolean;
  image?: string;
}

export type ManagedMenuItem = MenuItem & {
  inStock?: boolean;
  isCustom?: boolean;
};

export interface CustomerRecord {
  id: string;
  phone: string;
  name: string;
  email?: string;
  lastAddress: string;
  totalOrders: number;
  totalSpent: number;
  totalReservations: number;
  notes: string;
  lastSeenAt: string;
  createdAt: string;
  isSample?: boolean;
}

export type ReservationStatus = 'confirmed' | 'seated' | 'completed' | 'cancelled';

export interface StoredReservation {
  refId: string;
  spaceName: string;
  date: string;
  timeSlot: string;
  guests: number;
  occasion: string;
  name: string;
  phone: string;
  requests: string;
  status: ReservationStatus;
  createdAtIso: string;
  isSample?: boolean;
}

export interface DbConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export type DbConnectionState = 'local' | 'connecting' | 'connected' | 'error';
