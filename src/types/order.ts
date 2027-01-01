import type { DietaryType } from '../data/menu';

export type OrderMode = 'delivery' | 'dine-in' | 'pickup';
export type SpiceLevel = 'Mild' | 'Medium' | 'Royal Spicy';
export type PaymentMethod = 'upi' | 'razorpay' | 'card' | 'netbanking' | 'cod' | 'table';

export interface CartItem {
  key: string; // `${itemId}::${variantId || 'base'}`
  itemId: string;
  name: string;
  dietary: DietaryType;
  variantId?: string;
  variantLabel?: string;
  serves?: string;
  price: number;
  quantity: number;
}

export interface CompletedOrder {
  orderId: string;
  placedAt: string;
  mode: OrderMode;
  customerName: string;
  customerPhone: string;
  addressOrTable: string;
  paymentMethod: PaymentMethod;
  spiceLevel: SpiceLevel;
  notes: string;
  items: CartItem[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  packagingFee: number;
  gst: number;
  total: number;
  estimatedMinutes: number;
}

export interface ReservationRecord {
  refId: string;
  spaceName: string;
  date: string;
  timeSlot: string;
  guests: number;
  occasion: string;
  name: string;
  phone: string;
  requests: string;
}
