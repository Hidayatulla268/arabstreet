import type { FestivalId, ThemeSettings } from '../types/store';

export interface FestivalPreset {
  id: FestivalId;
  name: string;
  emoji: string;
  tagline: string;
  greeting: string;
  announcement: string;
  swatches: [string, string, string];
  colors: Pick<
    ThemeSettings,
    | 'bgDeep'
    | 'bgPrimary'
    | 'bgMid'
    | 'bgCard'
    | 'accent'
    | 'accentBright'
    | 'surfaceLight'
    | 'surfaceText'
  >;
  particleSymbol: string;
  particleColor: string;
}

export const FESTIVAL_PRESETS: FestivalPreset[] = [
  {
    id: 'none',
    name: 'Classic Palace',
    emoji: '✨',
    tagline: 'Signature Arab Street emerald & antique gold year-round theme.',
    greeting: '',
    announcement:
      'Complimentary Royal Delivery on orders above ₹799 · Use code ROYAL10 for 10% off family feasts',
    swatches: ['#042A23', '#D4AF5A', '#F8F2E4'],
    colors: {
      bgDeep: '#031E19',
      bgPrimary: '#042A23',
      bgMid: '#073D33',
      bgCard: '#0A463B',
      accent: '#D4AF5A',
      accentBright: '#F0D58C',
      surfaceLight: '#F8F2E4',
      surfaceText: '#06352C',
    },
    particleSymbol: '✦',
    particleColor: '#F0D58C',
  },
  {
    id: 'new-year',
    name: 'New Year',
    emoji: '🥂',
    tagline: 'Midnight obsidian-navy, sparkling champagne gold & celebration aura.',
    greeting: 'Happy New Year — Celebrate With Royal Feasts!',
    announcement:
      '✨ Happy New Year! Pre-order Grand Family Mandi & Thali Platters · Use ROYAL10 for 10% OFF',
    swatches: ['#0A1228', '#F2CF7E', '#FAF6EC'],
    colors: {
      bgDeep: '#050914',
      bgPrimary: '#0A1228',
      bgMid: '#132044',
      bgCard: '#182852',
      accent: '#E2BA5D',
      accentBright: '#FFE49E',
      surfaceLight: '#FAF6EC',
      surfaceText: '#0E1935',
    },
    particleSymbol: '✦',
    particleColor: '#FFE49E',
  },
  {
    id: 'ramzan',
    name: 'Ramzan',
    emoji: '🌙',
    tagline: 'Ramadan Kareem deep emerald, crescent lantern gold & warm ivory.',
    greeting: 'Ramadan Kareem — Grand Iftar & Suhoor Platters',
    announcement:
      '🌙 Ramadan Kareem! Special Iftar Mandi, Haleem & Family Thali Platters Available Daily',
    swatches: ['#032920', '#E6BF60', '#FBF5E6'],
    colors: {
      bgDeep: '#021A14',
      bgPrimary: '#032920',
      bgMid: '#064133',
      bgCard: '#0A4E3E',
      accent: '#E0B54C',
      accentBright: '#FFE294',
      surfaceLight: '#FBF5E6',
      surfaceText: '#06362B',
    },
    particleSymbol: '☾',
    particleColor: '#FFE294',
  },
  {
    id: 'bakrid',
    name: 'Bakrid',
    emoji: '🕌',
    tagline: 'Eid-ul-Adha Mubarak royal peacock teal, burnished brass & pearl cream.',
    greeting: 'Eid-ul-Adha Mubarak — Royal Mutton Mandi Specials',
    announcement:
      '🕌 Eid Mubarak! Pre-book Mutton Juicy Mandi, Family Mixed Thalis & Bulk Celebration Orders',
    swatches: ['#08313A', '#DFB662', '#FAF3E4'],
    colors: {
      bgDeep: '#041E24',
      bgPrimary: '#08313A',
      bgMid: '#0F4552',
      bgCard: '#145361',
      accent: '#D9AE54',
      accentBright: '#F6DB9A',
      surfaceLight: '#FAF3E4',
      surfaceText: '#0B3741',
    },
    particleSymbol: '✧',
    particleColor: '#F6DB9A',
  },
  {
    id: 'sankranti',
    name: 'Sankranti',
    emoji: '🪁',
    tagline: 'Festive harvest saffron, warm marigold gold & deep peacock green.',
    greeting: 'Happy Makar Sankranti — Festive Family Dining!',
    announcement:
      '🪁 Happy Sankranti! Enjoy Royal Family Feasts, Dum Biryanis & Special Festival Discounts',
    swatches: ['#2B1808', '#F29F38', '#FFF7E8'],
    colors: {
      bgDeep: '#1A0E04',
      bgPrimary: '#2B1808',
      bgMid: '#43250C',
      bgCard: '#512E10',
      accent: '#E5942E',
      accentBright: '#FFD07A',
      surfaceLight: '#FFF7E8',
      surfaceText: '#3A1F08',
    },
    particleSymbol: '◆',
    particleColor: '#FFD07A',
  },
  {
    id: 'christmas',
    name: 'Christmas',
    emoji: '🎄',
    tagline: 'Cozy winter pine emerald, festive crimson warmth & champagne gold.',
    greeting: 'Merry Christmas — Warm Feasts & Family Joy!',
    announcement:
      '🎄 Merry Christmas & Season’s Greetings! Reserve your Private Family Majlis for holiday dining',
    swatches: ['#0E2B1E', '#D44848', '#FCF5E8'],
    colors: {
      bgDeep: '#071911',
      bgPrimary: '#0E2B1E',
      bgMid: '#183D2C',
      bgCard: '#3A161A',
      accent: '#D9A84E',
      accentBright: '#FFE09E',
      surfaceLight: '#FCF5E8',
      surfaceText: '#1C2E24',
    },
    particleSymbol: '❄',
    particleColor: '#FFFFFF',
  },
  {
    id: 'holi',
    name: 'Holi',
    emoji: '🎨',
    tagline: 'Vibrant royal plum-indigo, festive magenta rose & marigold gold.',
    greeting: 'Happy Holi — Celebrate The Festival of Colors!',
    announcement:
      '🎨 Happy Holi! Gather your family & friends for colorful starters, kebabs & grand Mandi platters',
    swatches: ['#24113B', '#EC5C98', '#FFF5FA'],
    colors: {
      bgDeep: '#150826',
      bgPrimary: '#24113B',
      bgMid: '#3A1A5E',
      bgCard: '#4A2175',
      accent: '#F06A9B',
      accentBright: '#FFD166',
      surfaceLight: '#FFF6FA',
      surfaceText: '#2A1245',
    },
    particleSymbol: '●',
    particleColor: '#FF85B3',
  },
];
