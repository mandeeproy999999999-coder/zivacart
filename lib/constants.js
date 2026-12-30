export const STORE_NAME = 'ZIVACART';
export const STORE_TAGLINE = 'Cosmetics & Beauty Store';

export const CATEGORIES = [
  'All',
  'Lipsticks',
  'Skincare',
  'Face Makeup',
  'Eye Makeup',
  'Haircare',
  'Nails',
  'Fragrances',
  'Combos',
];

export const PRODUCT_CATEGORIES = CATEGORIES.filter((cat) => cat !== 'All');

export const SIZE_UNITS = ['ml', 'L', 'g', 'Kg', 'pcs'];
export const MAX_PRODUCT_IMAGES = 6;

export const CART_TTL_SECONDS = 36000; // 10 hours
export const FREE_FEES_ABOVE = 499; // Above ₹499 -> Delivery & Packaging FREE

export const THEME_COLOR_PRESETS = [
  { name: 'Deep Maroon', hex: '#880E4F' },
  { name: 'Rose Pink', hex: '#C2185B' },
  { name: 'Commerce Blue', hex: '#2874F0' },
  { name: 'Plum Berry', hex: '#6A1B9A' },
  { name: 'Emerald', hex: '#1B5E20' },
  { name: 'Charcoal Navy', hex: '#1E293B' },
  { name: 'Coral Red', hex: '#D84315' },
  { name: 'Teal', hex: '#00695C' },
];

export const THEME_GRADIENT_PRESETS = [
  {
    name: 'Berry Rose',
    primary: '#880E4F',
    secondary: '#E91E63',
    angle: 135,
  },
  {
    name: 'Royal Plum',
    primary: '#4A148C',
    secondary: '#AD1457',
    angle: 135,
  },
  {
    name: 'Sunset Coral',
    primary: '#C2185B',
    secondary: '#FB641B',
    angle: 135,
  },
  {
    name: 'Commerce Ocean',
    primary: '#1565C0',
    secondary: '#2874F0',
    angle: 135,
  },
  {
    name: 'Emerald Mint',
    primary: '#1B5E20',
    secondary: '#00897B',
    angle: 135,
  },
  {
    name: 'Midnight Velvet',
    primary: '#1E293B',
    secondary: '#6A1B9A',
    angle: 135,
  },
  {
    name: 'Cherry Blush',
    primary: '#B71C1C',
    secondary: '#EC407A',
    angle: 135,
  },
  {
    name: 'Teal Sapphire',
    primary: '#004D40',
    secondary: '#0277BD',
    angle: 135,
  },
];

/**
 * Returns the CSS background value (solid hex or linear-gradient) for the active theme.
 */
export function getBrandBackground(settings = {}) {
  const primary = /^#[0-9A-Fa-f]{6}$/.test(settings?.primaryColor || '')
    ? settings.primaryColor
    : '#880E4F';
  const secondary = /^#[0-9A-Fa-f]{6}$/.test(settings?.secondaryColor || '')
    ? settings.secondaryColor
    : '#E91E63';
  const angle = Number.isFinite(Number(settings?.gradientAngle))
    ? Math.max(0, Math.min(360, Number(settings.gradientAngle)))
    : 135;

  if (settings?.themeType === 'gradient') {
    return `linear-gradient(${angle}deg, ${primary}, ${secondary})`;
  }
  return primary;
}

/**
 * Applies theme CSS variables (--brand-primary, --brand-secondary, --brand-bg) on <html>.
 */
export function applyThemeCssVars(settings = {}) {
  if (typeof document === 'undefined') return;
  const primary = /^#[0-9A-Fa-f]{6}$/.test(settings?.primaryColor || '')
    ? settings.primaryColor
    : '#880E4F';
  const secondary = /^#[0-9A-Fa-f]{6}$/.test(settings?.secondaryColor || '')
    ? settings.secondaryColor
    : '#E91E63';
  const bg = getBrandBackground(settings);

  document.documentElement.style.setProperty('--brand-primary', primary);
  document.documentElement.style.setProperty('--brand-secondary', secondary);
  document.documentElement.style.setProperty('--brand-bg', bg);
}

/**
 * Computes effective selling price for a product after applying any active
 * category-wise percentage discount strictly on the LISTING PRICE (not MRP).
 */
export function getEffectiveProductPricing(product, categoryDiscountMap = {}) {
  const listingPrice = Math.max(0, Number(product?.price) || 0);
  const rawMrp =
    product?.mrp && Number(product.mrp) > listingPrice
      ? Number(product.mrp)
      : null;

  const catName = String(product?.category || '').trim();
  let catDiscount = 0;
  if (categoryDiscountMap && catName) {
    if (categoryDiscountMap[catName] !== undefined) {
      catDiscount = Number(categoryDiscountMap[catName]) || 0;
    } else {
      const lower = catName.toLowerCase();
      for (const [k, v] of Object.entries(categoryDiscountMap)) {
        if (k.toLowerCase() === lower) {
          catDiscount = Number(v) || 0;
          break;
        }
      }
    }
  }

  catDiscount = Math.max(0, Math.min(90, Math.round(catDiscount)));

  if (catDiscount > 0 && listingPrice > 0) {
    const finalPrice = Math.max(
      1,
      Math.round(listingPrice * (1 - catDiscount / 100))
    );
    const strikePrice = rawMrp && rawMrp > listingPrice ? rawMrp : listingPrice;
    return {
      finalPrice,
      listingPrice,
      strikePrice,
      categoryDiscountPercent: catDiscount,
      displayDiscountPercent: catDiscount,
      hasCategoryDiscount: true,
    };
  }

  const mrpDiscount = getDiscountPercent(listingPrice, rawMrp);
  return {
    finalPrice: listingPrice,
    listingPrice,
    strikePrice: rawMrp,
    categoryDiscountPercent: 0,
    displayDiscountPercent: mrpDiscount,
    hasCategoryDiscount: false,
  };
}

/**
 * Combines a size value and optional unit (ml, L, g, Kg, pcs, or custom)
 * into a clean display label such as "500 ml", "1 Kg", or "Standard".
 */
export function formatSizeWithUnit(sizeValue, unit = '', customUnit = '') {
  const val = String(sizeValue ?? '').trim();
  if (!val) return '';

  const resolvedUnit =
    unit === 'custom'
      ? String(customUnit ?? '').trim()
      : String(unit ?? '').trim();

  if (!resolvedUnit) return val;

  const escaped = resolvedUnit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (new RegExp(`\\s*${escaped}$`, 'i').test(val)) {
    const base = val.replace(new RegExp(`\\s*${escaped}$`, 'i'), '').trim();
    return base ? `${base} ${resolvedUnit}` : val;
  }

  return `${val} ${resolvedUnit}`;
}

/**
 * Parses an existing variant size string (e.g. "500 ml", "500ml", "1 Kg", "50 oz", "Standard")
 * back into { sizeValue, unit, customUnit } for the admin editor.
 */
export function parseSizeAndUnit(rawSize) {
  const str = String(rawSize ?? '').trim();
  if (!str) {
    return { sizeValue: '', unit: 'ml', customUnit: '' };
  }

  const match = str.match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z]+)$/);
  if (match) {
    const [, numPart, unitPart] = match;
    const preset = SIZE_UNITS.find(
      (u) => u.toLowerCase() === unitPart.toLowerCase()
    );
    if (preset) {
      return { sizeValue: numPart, unit: preset, customUnit: '' };
    }
    return { sizeValue: numPart, unit: 'custom', customUnit: unitPart };
  }

  return { sizeValue: str, unit: '', customUnit: '' };
}

/**
 * Computes delivery, packaging, and grand total.
 * Orders with subtotal > ₹499 automatically get FREE delivery & packaging.
 */
export function calculateOrderCharges(
  subtotal,
  baseDeliveryCharge = 30,
  basePackagingCharge = 15
) {
  const cleanSubtotal = Math.max(0, Number(subtotal) || 0);
  const qualifiesForFree = cleanSubtotal > FREE_FEES_ABOVE;
  const deliveryCharge = qualifiesForFree
    ? 0
    : Math.max(0, Number(baseDeliveryCharge) || 0);
  const packagingCharge = qualifiesForFree
    ? 0
    : Math.max(0, Number(basePackagingCharge) || 0);
  const grandTotal = cleanSubtotal + deliveryCharge + packagingCharge;
  const amountRemainingForFree = qualifiesForFree
    ? 0
    : Math.max(1, FREE_FEES_ABOVE + 1 - cleanSubtotal);

  return {
    subtotal: cleanSubtotal,
    deliveryCharge,
    packagingCharge,
    grandTotal,
    qualifiesForFree,
    amountRemainingForFree,
  };
}

/**
 * Formats a number in Indian Rupee notation (e.g. ₹1,299).
 */
export function formatINR(amount) {
  const num = Number(amount) || 0;
  return `₹${num.toLocaleString('en-IN', {
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  })}`;
}

/**
 * Computes integer discount percentage if MRP > selling price.
 */
export function getDiscountPercent(price, mrp) {
  const p = Number(price);
  const m = Number(mrp);
  if (!m || !p || m <= p) return 0;
  return Math.round(((m - p) / m) * 100);
}

/**
 * Strips non-digit characters from a phone number for WhatsApp links.
 * Accepts an optional store-settings override; falls back to env var.
 */
export function getWhatsAppNumber(overrideNumber) {
  const raw =
    (overrideNumber && String(overrideNumber).trim()) ||
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ||
    '918811982301';
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits || '918811982301';
}

/**
 * Builds the formatted WhatsApp order message text.
 */
export function buildWhatsAppOrderMessage({
  items,
  subtotal,
  deliveryCharge = 0,
  packagingCharge = 0,
  grandTotal,
  slug,
  host,
  locationUrl,
  whatsappGreeting = 'Hello ZIVACART! I would like to place an order:',
}) {
  const cleanHost = (host || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
  const protocol =
    cleanHost.startsWith('localhost') || cleanHost.startsWith('127.')
      ? 'http'
      : 'https';
  const cartUrl = `${protocol}://${cleanHost}/c/${slug}`;

  const itemLines = items.map((item, idx) => {
    const itemSubtotal = Number(item.price) * Number(item.quantity);
    const sizeLabel = item.size || 'Standard';
    return `${idx + 1}. ${item.title} (${sizeLabel}) x ${item.quantity} = ₹${itemSubtotal.toLocaleString('en-IN')}`;
  });

  const computedSubtotal =
    subtotal !== undefined
      ? Number(subtotal)
      : items.reduce((s, i) => s + Number(i.price) * Number(i.quantity), 0);
  const delFee = Math.max(0, Number(deliveryCharge) || 0);
  const pkgFee = Math.max(0, Number(packagingCharge) || 0);
  const computedGrandTotal =
    grandTotal !== undefined
      ? Number(grandTotal)
      : computedSubtotal + delFee + pkgFee;

  const lines = [
    whatsappGreeting || 'Hello ZIVACART! I would like to place an order:',
    '',
    ...itemLines,
    '',
    `Subtotal: ₹${computedSubtotal.toLocaleString('en-IN')}`,
    `Delivery Charge: ${delFee === 0 ? 'FREE (₹0)' : `₹${delFee.toLocaleString('en-IN')}`}`,
    `Packaging Charge: ${pkgFee === 0 ? 'FREE (₹0)' : `₹${pkgFee.toLocaleString('en-IN')}`}`,
    `*Grand Total: ₹${computedGrandTotal.toLocaleString('en-IN')}*`,
    '',
    `Order Link (valid 10 hrs): ${cartUrl}`,
  ];

  if (locationUrl) {
    lines.push(`Live Delivery Location: ${locationUrl}`);
  }

  return lines.join('\n');
}

/**
 * Returns direct native app scheme (`whatsapp://send?...`) for mobile
 * and web URL (`https://wa.me/...`) for desktop.
 */
export function buildWhatsAppOrderUrl(params) {
  const phone = getWhatsAppNumber(params.whatsappNumber);
  const encoded = encodeURIComponent(buildWhatsAppOrderMessage(params));
  const isMobile =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');

  // Force native WhatsApp app directly on mobile — bypasses api.whatsapp.com & Play Store hops
  if (isMobile) {
    return `whatsapp://send?phone=${phone}&text=${encoded}`;
  }
  return `https://wa.me/${phone}?text=${encoded}`;
}
