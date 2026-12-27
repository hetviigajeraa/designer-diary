export interface WhatsAppOrder {
  orderNumber: string;
  items: { name: string; variant: string | null; quantity: number; unitPrice: number }[];
  subtotal: number; discount: number; shipping: number; total: number;
  paymentMethod: 'whatsapp_upi' | 'cod';
  customerName: string; phone: string; address: string;
  instructions?: string | null;
}

/** Returns digits-only international number, or null when missing/invalid. Never guesses a country code. */
export function normalizeWhatsAppNumber(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/[\s()+-]/g, '').replace(/^00/, '');
  return /^[1-9]\d{10,14}$/.test(digits) ? digits : null;
}

export const rupees = (n: number) => '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });

export function buildOrderMessage(o: WhatsAppOrder, businessName: string): string {
  const products = o.items.map((i, n) => [
    `${n + 1}. ${i.name}`,
    i.variant ? `Variant: ${i.variant}` : null,
    `Quantity: ${i.quantity}`,
    `Price: ${rupees(i.unitPrice)} each (${rupees(i.unitPrice * i.quantity)})`,
  ].filter(Boolean).join('\n')).join('\n\n');

  return [
    `Hello ${businessName}!`, '',
    'I would like to confirm my order.', '',
    `Order ID: ${o.orderNumber}`, '',
    'Products:', products, '',
    `Subtotal: ${rupees(o.subtotal)}`,
    o.discount > 0 ? `Discount: -${rupees(o.discount)}` : null,
    `Shipping: ${o.shipping > 0 ? rupees(o.shipping) : 'Free'}`,
    `Total: ${rupees(o.total)}`,
    `Payment: ${o.paymentMethod === 'cod' ? 'Cash on Delivery' : 'WhatsApp Pay / UPI (not yet paid)'}`, '',
    `Customer Name: ${o.customerName}`,
    `Phone: ${o.phone}`,
    `Delivery Address: ${o.address}`,
    o.instructions ? `Delivery Instructions: ${o.instructions}` : null, '',
    o.paymentMethod === 'cod' ? 'Please confirm my order.' : 'Please confirm my order and share the payment details.',
  ].filter((l) => l !== null).join('\n');
}

/** Official click-to-chat format: https://wa.me/<number>?text=<urlencoded> */
export function buildWhatsAppUrl(number: string, message: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
