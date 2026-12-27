import { config } from '../config.js';
import { db } from './supabase.js';
import { check } from './errors.js';
import { computeTotals } from './pricing.js';
import { buildOrderMessage, buildWhatsAppUrl, normalizeWhatsAppNumber } from './whatsapp.js';

export async function getSettings() {
  return check(await db.from('store_settings').select('*').single()) as Record<string, any>;
}

/** Admin setting first, then environment. Returns null number when nothing valid is configured. */
export function whatsappConfig(settings: Record<string, any>) {
  return {
    number: normalizeWhatsAppNumber(settings.whatsapp_number) ?? normalizeWhatsAppNumber(config.WHATSAPP_BUSINESS_NUMBER),
    name: settings.whatsapp_name || config.WHATSAPP_BUSINESS_NAME || 'Designer Diary',
  };
}

export async function quoteCart(items: { variantId: string; quantity: number }[]) {
  const settings = await getSettings();
  const rows = items.length ? check(await db.from('product_variants')
    .select('id, size, color, stock, is_active, products!inner(id, name, slug, price, sale_price, is_active, archived_at, categories!inner(is_active), product_images(url, sort_order))')
    .in('id', items.map((i) => i.variantId))) as any[] : [];
  const byId = new Map(rows.map((r) => [r.id, r]));

  const lines = items.map((item) => {
    const v = byId.get(item.variantId);
    const p = v?.products;
    if (!v || !v.is_active || !p.is_active || p.archived_at || !p.categories.is_active) {
      return { variantId: item.variantId, quantity: item.quantity, available: false as const, issue: 'No longer available' };
    }
    const image = [...(p.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0]?.url ?? null;
    return {
      variantId: v.id, quantity: item.quantity, available: true as const,
      productId: p.id, name: p.name, slug: p.slug, image,
      variant: [v.color, v.size].filter(Boolean).join(' / ') || null,
      listPrice: Number(p.price), unitPrice: Number(p.sale_price ?? p.price), stock: v.stock,
      issue: v.stock === 0 ? 'Sold out' : v.stock < item.quantity ? `Only ${v.stock} left` : null,
    };
  });

  const totals = computeTotals(
    lines.flatMap((l) => (l.available ? [l] : [])),
    {
      shippingFee: Number(settings.shipping_fee),
      freeShippingThreshold: settings.free_shipping_threshold === null ? null : Number(settings.free_shipping_threshold),
    },
  );
  return { lines, ...totals, valid: lines.length > 0 && lines.every((l) => !l.issue) };
}

const ORDER_SELECT = '*, order_items(*), order_events(event, created_at)';

export async function findOrder(column: 'id' | 'order_number', value: string) {
  return check(await db.from('orders').select(ORDER_SELECT).eq(column, value).maybeSingle()) as Record<string, any> | null;
}

/** Customer-safe order representation including the WhatsApp handoff link. */
export async function presentOrder(o: Record<string, any>) {
  const settings = await getSettings();
  const wa = whatsappConfig(settings);
  const items = (o.order_items as any[]).map((i) => ({
    name: i.product_name as string, variant: i.variant_label as string | null, image: i.image_url as string | null,
    quantity: i.quantity as number, unitPrice: Number(i.unit_price), lineTotal: Number(i.line_total),
  }));
  const totals = { subtotal: Number(o.subtotal), discount: Number(o.discount), shipping: Number(o.shipping), total: Number(o.total) };
  const address = [o.address_line1, o.address_line2, o.city, `${o.state} - ${o.pincode}`].filter(Boolean).join(', ');
  const whatsappUrl = wa.number && o.status !== 'cancelled' ? buildWhatsAppUrl(wa.number, buildOrderMessage({
    orderNumber: o.order_number, items, ...totals, paymentMethod: o.payment_method,
    customerName: o.customer_name, phone: o.phone, address, instructions: o.delivery_instructions,
  }, wa.name)) : null;

  return {
    orderNumber: o.order_number, createdAt: o.created_at, status: o.status, paymentStatus: o.payment_status,
    paymentMethod: o.payment_method, customerName: o.customer_name, phone: o.phone, email: o.email, address,
    instructions: o.delivery_instructions, items, ...totals,
    timeline: [...(o.order_events as any[])].sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((e) => ({ event: e.event, at: e.created_at })),
    paymentInstructions: settings.payment_instructions, whatsappUrl,
  };
}
