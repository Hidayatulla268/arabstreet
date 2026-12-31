export const RESTAURANT_CONFIG = {
  name: 'Arab Street',
  subtitle: 'The Family Restaurant',
  tagline: 'Royal Arabian Mandi · Charcoal Kebabs · Signature Dum Biryani',
  phoneDisplay: '+91 90000 00000', // Update with your restaurant phone number
  whatsappNumber: '919000000000', // Update with country code + WhatsApp number
  email: 'reservations@arabstreetrestaurant.com',
  hours: 'Daily · 12:00 PM – 11:30 PM',
  lastOrder: 'Last kitchen order 11:00 PM',
  addressNote: 'Visit our Grand Lantern Dining Hall & Private Family Majlis',
  addressEditable: 'Main Boulevard, Family Dining District (Update address in src/data/restaurant.ts)',
  gstRate: 0.05,
  deliveryFee: 49,
  freeDeliveryThreshold: 799,
  packagingFee: 25,
  promoCodes: {
    ROYAL10: {
      code: 'ROYAL10',
      label: '10% off family orders above ₹1,499',
      discountPercent: 10,
      minOrder: 1499,
    },
    MAJLIS150: {
      code: 'MAJLIS150',
      label: '₹150 off Mandi & Thali feasts above ₹1,999',
      flatDiscount: 150,
      minOrder: 1999,
    },
  } as Record<
    string,
    {
      code: string;
      label: string;
      discountPercent?: number;
      flatDiscount?: number;
      minOrder: number;
    }
  >,
  seatingSpaces: [
    {
      id: 'lantern-hall',
      name: 'Grand Lantern Hall',
      capacity: '2–8 Guests',
      description: 'Under hand-pierced Moroccan brass chandeliers with warm ambient candlelight.',
      badge: 'Most Popular',
    },
    {
      id: 'private-majlis',
      name: 'Private Family Majlis',
      capacity: '6–16 Guests',
      description: 'Enclosed emerald velvet royal alcove tailored for family Mandi platters & celebrations.',
      badge: 'Family Signature',
    },
    {
      id: 'garden-terrace',
      name: 'Royal Courtyard Terrace',
      capacity: '2–10 Guests',
      description: 'Evening breeze beneath glowing archways and aromatic charcoal grill fragrance.',
      badge: 'Evening Only',
    },
    {
      id: 'chefs-tandoor',
      name: "Chef's Tandoor Table",
      capacity: '2–6 Guests',
      description: 'Front-row dining beside the blazing clay tandoor & live kebab finishing station.',
      badge: 'Curated Experience',
    },
  ],
};

export const HERO_STATS = [
  { value: '198', label: 'Signature Menu Dishes' },
  { value: '24+', label: 'Slow-Roasted Mandi Options' },
  { value: '100%', label: 'Fresh Charcoal & Clay Oven' },
  { value: '16+', label: 'Private Family Majlis Seats' },
];

export const FEATURED_SHOWCASE = [
  {
    id: 'showcase-mandi',
    itemId: 'mandi-arab-street-spl-mix',
    eyebrow: 'Crown Jewel of the House',
    title: 'Arab Street Spl Mix Mandi',
    priceLabel: '₹899 – ₹1,600',
    description:
      'Our monumental brass-platter royal feast uniting smoky Al-Faham chicken, juicy slow-cooked mutton, coastal seafood, and fragrant saffron basmati topped with golden roasted nuts & fried onions.',
    image: '/images/mandi-platter.jpg',
    serves: 'Half (Serves 3–4) · Full (Serves 6–8)',
  },
  {
    id: 'showcase-kebabs',
    itemId: 'kebab-arab-street-spl-platter',
    eyebrow: 'From the Blazing Tandoor',
    title: 'Arab Street Special Platter — Tandoor',
    priceLabel: '₹999',
    description:
      'A sizzling charcoal ensemble of succulent Chicken Tikka, creamy Reshmi Kabab, emerald Hariyali, smoky Tangdi drumsticks, and mint chutney — crafted to share for three.',
    image: '/images/kebab-platter.jpg',
    serves: 'Serves 3 Members',
  },
  {
    id: 'showcase-thali',
    itemId: 'thali-arab-street-mixed',
    eyebrow: 'The Grand Family Spread',
    title: 'Arab Street Mixed Full Thali',
    priceLabel: '₹899 – ₹1,600',
    description:
      'Our lavish celebratory thali combining aromatic dum biryani rice, house signature curries, crispy fry-piece delicacies, smoky kebabs, raita, and accompaniments on one regal tray.',
    image: '/images/special-thali.jpg',
    serves: 'Half · Full Royal Platter',
  },
  {
    id: 'showcase-biryani',
    itemId: 'biryani-mutton-dum',
    eyebrow: 'Sealed Under Saffron & Dough',
    title: 'Royal Mutton Dum Biryani',
    priceLabel: '₹450',
    description:
      'Bone-in tender mutton slow-simmered with aged long-grain basmati, pure saffron milk, caramelized shallots, fresh mint, and house-roasted royal garam masala.',
    image: '/images/dum-biryani.jpg',
    serves: 'Served with Raita & Salan',
  },
];
