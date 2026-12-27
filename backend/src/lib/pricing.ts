export interface PricedLine { listPrice: number; unitPrice: number; quantity: number }
export interface ShippingRules { shippingFee: number; freeShippingThreshold: number | null }

const money = (n: number) => Math.round(n * 100) / 100;

/** Preview totals for the bag. Must match the calculation in the place_order() SQL function. */
export function computeTotals(lines: PricedLine[], rules: ShippingRules) {
  const subtotal = money(lines.reduce((s, l) => s + l.listPrice * l.quantity, 0));
  const discount = money(lines.reduce((s, l) => s + (l.listPrice - l.unitPrice) * l.quantity, 0));
  const net = money(subtotal - discount);
  const free = rules.freeShippingThreshold !== null && net >= rules.freeShippingThreshold;
  const shipping = lines.length === 0 || free ? 0 : rules.shippingFee;
  return { subtotal, discount, shipping, total: money(net + shipping) };
}
