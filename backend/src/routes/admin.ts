import { Router } from 'express';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../lib/supabase.js';
import { ApiError, check } from '../lib/errors.js';
import * as schemas from '../lib/schemas.js';
import { getSettings } from '../lib/store.js';
import { sniffImage } from '../lib/images.js';
import { requireAdmin } from '../middleware/auth.js';

export const admin = Router();
admin.use(requireAdmin); // Applies to every route below

const uuid = z.string().uuid();
const PAGE = 20;
const paging = z.coerce.number().int().min(1).default(1);
const safeSearch = z.string().trim().max(60).optional().transform((s) => s?.replace(/[^\p{L}\p{N}@.+ -]/gu, ''));
const range = (page: number) => [(page - 1) * PAGE, page * PAGE - 1] as const;

admin.get('/me', (req, res) => { res.json({ id: req.user!.id }); });

admin.get('/stats', async (_req, res) => {
  check(await db.rpc('release_expired_orders'));
  res.json(check(await db.rpc('admin_dashboard_stats')));
});

// ---------- Categories ----------
admin.get('/categories', async (_req, res) => { res.json(check(await db.from('categories').select('*').order('sort_order'))); });
const categoryRow = (raw: unknown) => {
  const c = schemas.category.parse(raw);
  return { name: c.name, slug: c.slug, description: c.description, image_url: c.imageUrl, sort_order: c.sortOrder, is_active: c.isActive };
};
admin.post('/categories', async (req, res) => {
  res.status(201).json(check(await db.from('categories').insert(categoryRow(req.body)).select().single()));
});
admin.put('/categories/:id', async (req, res) => {
  res.json(check(await db.from('categories').update(categoryRow(req.body)).eq('id', uuid.parse(req.params.id)).select().single()));
});
admin.delete('/categories/:id', async (req, res) => {
  check(await db.from('categories').delete().eq('id', uuid.parse(req.params.id)));
  res.status(204).end();
});

// ---------- Products ----------
admin.get('/products', async (req, res) => {
  const f = z.object({ q: safeSearch, page: paging }).parse(req.query);
  let q = db.from('products')
    .select('id, name, slug, sku, price, sale_price, is_active, is_featured, is_new_arrival, is_bestseller, categories(name), product_images(url, sort_order), product_variants(stock, is_active)', { count: 'exact' })
    .is('archived_at', null);
  if (f.q) q = q.or(`name.ilike.%${f.q}%,sku.ilike.%${f.q}%`);
  const result = await q.order('created_at', { ascending: false }).range(...range(f.page));
  res.json({ items: check(result), total: result.count ?? 0, pageSize: PAGE });
});
admin.get('/products/:id', async (req, res) => {
  const p = check(await db.from('products').select('*, product_images(*), product_variants(*)')
    .eq('id', uuid.parse(req.params.id)).is('archived_at', null).maybeSingle());
  if (!p) throw new ApiError(404, 'Product not found');
  res.json(p);
});
async function save(actor: string, raw: unknown, id?: string) {
  const p = schemas.product.parse(raw);
  return check(await db.rpc('save_product', { p_actor: actor, p: {
    id: id ?? '', name: p.name, slug: p.slug, description: p.description, category_id: p.categoryId,
    price: p.price, sale_price: p.salePrice ?? '', sku: p.sku, is_active: p.isActive, is_featured: p.isFeatured,
    is_new_arrival: p.isNewArrival, is_bestseller: p.isBestseller,
    images: p.images.map((i) => ({ url: i.url, storage_path: i.storagePath ?? '', alt: i.alt ?? '', color: i.color ?? '' })),
    variants: p.variants.map((v) => ({ id: v.id ?? '', sku: v.sku, size: v.size ?? '', color: v.color ?? '', color_hex: v.colorHex ?? '',
      stock: v.stock, original_stock: v.originalStock ?? null, is_active: v.isActive })),
  } }));
}
admin.post('/products', async (req, res) => { res.status(201).json({ id: await save(req.user!.id, req.body) }); });
admin.put('/products/:id', async (req, res) => { res.json({ id: await save(req.user!.id, req.body, uuid.parse(req.params.id)) }); });
admin.delete('/products/:id', async (req, res) => {
  res.json({ result: check(await db.rpc('delete_product', { p_id: uuid.parse(req.params.id) })) });
});

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
admin.post('/uploads', upload.single('file'), async (req, res) => {
  const kind = req.file && sniffImage(req.file.buffer); // trust file bytes, not the client's content type
  if (!req.file || !kind) throw new ApiError(400, 'Upload a JPG, PNG, WebP or AVIF image under 5 MB.');
  const path = `products/${randomUUID()}.${kind.ext}`;
  const { error } = await db.storage.from('product-images').upload(path, req.file.buffer, { contentType: kind.mime, cacheControl: '31536000' });
  if (error) { console.error(error); throw new ApiError(502, 'Image upload failed.'); }
  res.status(201).json({ url: db.storage.from('product-images').getPublicUrl(path).data.publicUrl, storagePath: path });
});

// ---------- Orders ----------
const STATUS = z.enum(['pending_confirmation', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled']);
const PAYMENT = z.enum(['unpaid', 'paid', 'refunded']);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal(''));

admin.get('/orders', async (req, res) => {
  const f = z.object({ q: safeSearch, status: STATUS.optional().or(z.literal('')), payment: PAYMENT.optional().or(z.literal('')),
    from: date, to: date, page: paging }).parse(req.query);
  check(await db.rpc('release_expired_orders'));
  let q = db.from('orders').select('id, order_number, customer_name, phone, total, status, payment_status, payment_method, created_at', { count: 'exact' });
  if (f.q) q = q.ilike('order_number', `%${f.q}%`);
  if (f.status) q = q.eq('status', f.status);
  if (f.payment) q = q.eq('payment_status', f.payment);
  // Dates are interpreted in Indian Standard Time
  if (f.from) q = q.gte('created_at', `${f.from}T00:00:00+05:30`);
  if (f.to) q = q.lte('created_at', `${f.to}T23:59:59.999+05:30`);
  const result = await q.order('created_at', { ascending: false }).range(...range(f.page));
  res.json({ items: check(result), total: result.count ?? 0, pageSize: PAGE });
});
admin.get('/orders/:id', async (req, res) => {
  const order = check(await db.from('orders').select('*, order_items(*), order_events(*), order_notes(*), payment_records(*)')
    .eq('id', uuid.parse(req.params.id)).maybeSingle()) as any;
  if (!order) throw new ApiError(404, 'Order not found');
  delete order.access_token;
  res.json(order);
});
const note = z.string().trim().max(1000).optional().transform((s) => s || null);
admin.patch('/orders/:id/status', async (req, res) => {
  const b = z.object({ status: STATUS, note }).parse(req.body);
  check(await db.rpc('set_order_status', { p_order_id: uuid.parse(req.params.id), p_status: b.status, p_actor: req.user!.id, p_note: b.note }));
  res.json({ ok: true });
});
admin.patch('/orders/:id/payment', async (req, res) => {
  const b = z.object({ status: PAYMENT, method: note, reference: note, note }).parse(req.body);
  check(await db.rpc('set_payment_status', { p_order_id: uuid.parse(req.params.id), p_status: b.status, p_actor: req.user!.id,
    p_method: b.method, p_reference: b.reference, p_note: b.note }));
  res.json({ ok: true });
});
admin.post('/orders/:id/notes', async (req, res) => {
  const text = z.string().trim().min(1).max(2000).parse(req.body?.note);
  check(await db.from('order_notes').insert({ order_id: uuid.parse(req.params.id), note: text, author_id: req.user!.id }));
  res.status(201).json({ ok: true });
});

// ---------- Customers ----------
admin.get('/customers', async (req, res) => {
  const f = z.object({ q: safeSearch, page: paging }).parse(req.query);
  const admins = (check(await db.from('user_roles').select('user_id').eq('role', 'admin')) as any[]).map((r) => r.user_id);
  let q = db.from('profiles').select('id, full_name, email, phone, created_at', { count: 'exact' });
  if (admins.length) q = q.not('id', 'in', `(${admins.join(',')})`);
  if (f.q) q = q.or(`full_name.ilike.%${f.q}%,email.ilike.%${f.q}%,phone.ilike.%${f.q}%`);
  const result = await q.order('created_at', { ascending: false }).range(...range(f.page));
  res.json({ items: check(result), total: result.count ?? 0, pageSize: PAGE });
});
admin.get('/customers/:id', async (req, res) => {
  const id = uuid.parse(req.params.id);
  const [profile, orders, addresses] = await Promise.all([
    db.from('profiles').select('*').eq('id', id).maybeSingle(),
    db.from('orders').select('id, order_number, total, status, payment_status, created_at').eq('user_id', id).order('created_at', { ascending: false }),
    db.from('addresses').select('*').eq('user_id', id),
  ]);
  if (!check(profile)) throw new ApiError(404, 'Customer not found');
  res.json({ profile: profile.data, orders: check(orders), addresses: check(addresses) });
});
admin.get('/subscribers', async (_req, res) => {
  res.json(check(await db.from('newsletter_subscribers').select('email, created_at').order('created_at', { ascending: false }).limit(1000)));
});

// ---------- Settings ----------
admin.get('/settings', async (_req, res) => { res.json(await getSettings()); });
admin.put('/settings', async (req, res) => {
  const s = schemas.settings.parse(req.body);
  check(await db.from('store_settings').update({
    whatsapp_number: s.whatsappNumber, whatsapp_name: s.whatsappName, shipping_fee: s.shippingFee,
    free_shipping_threshold: s.freeShippingThreshold, cod_enabled: s.codEnabled, reservation_hours: s.reservationHours,
    low_stock_threshold: s.lowStockThreshold, announcement: s.announcement, payment_instructions: s.paymentInstructions,
    contact_email: s.contactEmail, contact_phone: s.contactPhone, contact_address: s.contactAddress,
    instagram_url: s.instagramUrl, facebook_url: s.facebookUrl, pinterest_url: s.pinterestUrl, return_policy: s.returnPolicy,
  }).eq('id', true));
  res.json({ ok: true });
});
