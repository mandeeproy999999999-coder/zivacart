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

export const CART_TTL_SECONDS = 36000; // 10 hours

export const THEME_COLOR_PRESETS = [
  { name: 'Deep Maroon', hex: '#880E4F' },
  { name: 'Commerce Blue', hex: '#2874F0' },
  { name: 'Plum Berry', hex: '#6A1B9A' },
  { name: 'Rosewood', hex: '#AD1457' },
  { name: 'Emerald', hex: '#1B5E20' },
  { name: 'Charcoal Navy', hex: '#1E293B' },
];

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
 * 10-hour cart link, and optional GPS location URL.
 */
export function buildWhatsAppOrderUrl({
  items,
  subtotal,
  deliveryCharge = 30,
  packagingCharge = 15,
  grandTotal,
  slug,
  host,
  locationUrl = null,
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
  const delFee = Number(deliveryCharge) || 0;
  const pkgFee = Number(packagingCharge) || 0;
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
    `Delivery Charge: ₹${delFee.toLocaleString('en-IN')}`,
    `Packaging Charge: ₹${pkgFee.toLocaleString('en-IN')}`,
    `*Grand Total: ₹${computedGrandTotal.toLocaleString('en-IN')}*`,
    '',
    `Order Link (valid 10 hrs): ${cartUrl}`,
  ];

  if (locationUrl) {
    lines.push(`Delivery Location: ${locationUrl}`);
  }

  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
}
