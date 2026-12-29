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
  { name: 'Commerce Blue', hex: '#2874F0' },
  { name: 'Plum Berry', hex: '#6A1B9A' },
  { name: 'Rosewood', hex: '#AD1457' },
  { name: 'Emerald', hex: '#1B5E20' },
  { name: 'Charcoal Navy', hex: '#1E293B' },
];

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

  // Avoid duplicating unit if user already typed it at the end (e.g. "500ml" + "ml")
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

  // Match a numeric value followed by a unit, e.g. "500 ml", "250g", "1.5 L", "50 oz"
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

  // Non-numeric label like "Standard" or "Shade 01"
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
 * Strips non-digit characters from a phone number for wa.me links.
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
 * Builds the URL-encoded WhatsApp checkout link with size, itemized fees,
 * 10-hour cart link, and mandatory live GPS location URL.
 */
export function buildWhatsAppOrderUrl({
  items,
  subtotal,
  deliveryCharge = 0,
  packagingCharge = 0,
  grandTotal,
  slug,
  host,
  locationUrl,
  whatsappNumber = '',
  whatsappGreeting = 'Hello ZIVACART! I would like to place an order:',
}) {
  const phone = getWhatsAppNumber(whatsappNumber);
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

  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
}
