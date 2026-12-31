import type { MenuItem } from './menu';

/**
 * Resolves the most culinary-accurate real food photograph for every menu item.
 * Always prioritizes any custom photo uploaded or camera-captured by the Owner.
 */
export function getDishImage(item: MenuItem & { image?: string }): string {
  if (item.image && item.image.trim() !== '') {
    return item.image;
  }

  const name = item.name.toLowerCase();

  // ---- Soups ----
  if (item.category === 'soups') {
    if (name.includes('manchow')) return '/images/dishes/manchow-soup.jpg';
    if (name.includes('garlic')) return '/images/dishes/garlic-soup.jpg';
    if (name.includes('hot and sour')) return '/images/dishes/manchow-soup.jpg';
    return '/images/dishes/veg-corn-soup.jpg';
  }

  // ---- Veg Starters ----
  if (item.category === 'veg-starters') {
    if (name.includes('paneer')) return '/images/dishes/paneer-butter-masala.jpg';
    if (name.includes('mushroom')) return '/images/curries-feast.jpg';
    if (name.includes('kaju')) return '/images/mandi-platter.jpg';
    return '/images/chicken-starters.jpg';
  }

  // ---- Non-Veg Starters ----
  if (item.category === 'non-veg-starters') {
    if (name.includes('tandoor') || name.includes('grill')) return '/images/dishes/tandoori-chicken.jpg';
    return '/images/chicken-starters.jpg';
  }

  // ---- Sea Food & Sea Food Curries ----
  if (item.category === 'sea-food') {
    return '/images/seafood-platter.jpg';
  }
  if (item.category === 'sea-food-curries') {
    if (name.includes('prawn')) return '/images/dishes/prawns-biryani.jpg';
    return '/images/seafood-platter.jpg';
  }

  // ---- Kebabs ----
  if (item.category === 'kebabs') {
    if (name.includes('tandoori') || name.includes('grill')) return '/images/dishes/tandoori-chicken.jpg';
    if (name.includes('fish')) return '/images/seafood-platter.jpg';
    return '/images/kebab-platter.jpg';
  }

  // ---- Veg Curries ----
  if (item.category === 'veg-curries') {
    if (name.includes('methi chaman')) return '/images/dishes/methi-chaman.jpg';
    if (name.includes('paneer')) return '/images/dishes/paneer-butter-masala.jpg';
    return '/images/curries-feast.jpg';
  }

  // ---- Non-Veg Curries (Chicken) ----
  if (item.category === 'non-veg-curries') {
    if (name.includes('andhra') || name.includes('telangana') || name.includes('kolhapuri')) {
      return '/images/dishes/andhra-chicken.jpg';
    }
    return '/images/curries-feast.jpg';
  }

  // ---- Mutton Curries ----
  if (item.category === 'mutton-curries') {
    return '/images/dishes/mutton-rogan-josh.jpg';
  }

  // ---- Biryani ----
  if (item.category === 'biryani') {
    if (name.includes('prawn') || name.includes('fish')) return '/images/dishes/prawns-biryani.jpg';
    if (name.includes('mutton')) return '/images/dum-biryani.jpg';
    if (name.includes('tandoori') || name.includes('bbq') || name.includes('tangdi')) {
      return '/images/dishes/tandoori-chicken.jpg';
    }
    return '/images/dum-biryani.jpg';
  }

  // ---- Special Thalis ----
  if (item.category === 'special-thalis') {
    return '/images/special-thali.jpg';
  }

  // ---- Chinese & Fried Rice ----
  if (item.category === 'chinese') {
    if (name.includes('curd')) return '/images/dishes/curd-rice.jpg';
    if (name.includes('prawn') || name.includes('fish')) return '/images/dishes/prawns-biryani.jpg';
    return '/images/dishes/saffron-rice.jpg';
  }

  // ---- Mandi ----
  if (item.category === 'mandi') {
    if (name.includes('mix')) return '/images/mandi-platter.jpg';
    if (name.includes('mutton')) return '/images/hero-mandi.jpg';
    if (name.includes('fish') || name.includes('prawn')) return '/images/seafood-platter.jpg';
    if (name.includes('tandoori') || name.includes('al-faham') || name.includes('grill')) {
      return '/images/dishes/tandoori-chicken.jpg';
    }
    if (name.includes('paneer') || name.includes('mushroom') || name.includes('kaju')) {
      return '/images/dishes/saffron-rice.jpg';
    }
    return '/images/mandi-platter.jpg';
  }

  // ---- Breads ----
  if (item.category === 'breads') {
    return '/images/curries-feast.jpg';
  }

  // ---- Extras ----
  if (item.category === 'extras') {
    if (name.includes('tandoori') || name.includes('bbq') || name.includes('tangdi')) {
      return '/images/dishes/tandoori-chicken.jpg';
    }
    if (name.includes('lollipop') || name.includes('wing')) return '/images/chicken-starters.jpg';
    if (name.includes('fish')) return '/images/seafood-platter.jpg';
    if (name.includes('mutton')) return '/images/dishes/mutton-rogan-josh.jpg';
    if (name.includes('rice')) return '/images/dishes/saffron-rice.jpg';
    return '/images/mandi-platter.jpg';
  }

  return '/images/hero-mandi.jpg';
}
