import { Router } from 'express';
import { z } from 'zod';
import { db } from '../lib/supabase.js';
import { ApiError, check } from '../lib/errors.js';
import { cartItems, phone, savedAddress } from '../lib/schemas.js';
import { findOrder, presentOrder } from '../lib/store.js';
import { requireCustomer } from '../middleware/auth.js';

export const account = Router();
account.use(requireCustomer);
const uuid = z.string().uuid();

account.get('/profile', async (req, res) => {
  res.json(check(await db.from('profiles').select('full_name, email, phone').eq('id', req.user!.id).single()));
});
account.patch('/profile', async (req, res) => {
  const body = z.object({ fullName: z.string().trim().min(2).max(120), phone: phone.optional().or(z.literal('')) }).parse(req.body);
  check(await db.from('profiles').update({ full_name: body.fullName, phone: body.phone || null }).eq('id', req.user!.id));
  res.json({ ok: true });
});

account.get('/addresses', async (req, res) => {
  res.json(check(await db.from('addresses').select('*').eq('user_id', req.user!.id).order('is_default', { ascending: false }).order('created_at')));
});
async function saveAddress(userId: string, raw: unknown, id?: string) {
  const a = savedAddress.parse(raw);
  const row = { user_id: userId, full_name: a.fullName, phone: a.phone, line1: a.line1, line2: a.line2 || null,
    city: a.city, state: a.state, pincode: a.pincode, is_default: a.isDefault };
  if (!id) {
    const { count } = await db.from('addresses').select('id', { count: 'exact', head: true }).eq('user_id', userId);
    if ((count ?? 0) >= 10) throw new ApiError(409, 'You can save up to 10 addresses.');
  }
  if (a.isDefault) check(await db.from('addresses').update({ is_default: false }).eq('user_id', userId));
  const result = id
    ? await db.from('addresses').update(row).eq('id', id).eq('user_id', userId).select().maybeSingle()
    : await db.from('addresses').insert(row).select().single();
  const saved = check(result);
  if (!saved) throw new ApiError(404, 'Address not found');
  return saved;
}
account.post('/addresses', async (req, res) => { res.status(201).json(await saveAddress(req.user!.id, req.body)); });
account.put('/addresses/:id', async (req, res) => { res.json(await saveAddress(req.user!.id, req.body, uuid.parse(req.params.id))); });
account.delete('/addresses/:id', async (req, res) => {
  check(await db.from('addresses').delete().eq('id', uuid.parse(req.params.id)).eq('user_id', req.user!.id));
  res.status(204).end();
});

account.get('/orders', async (req, res) => {
  res.json(check(await db.from('orders')
    .select('order_number, created_at, status, payment_status, total, order_items(product_name, image_url, quantity)')
    .eq('user_id', req.user!.id).order('created_at', { ascending: false }).limit(100)));
});
account.get('/orders/:orderNumber', async (req, res) => {
  const order = await findOrder('order_number', z.string().max(40).parse(req.params.orderNumber));
  if (!order || order.user_id !== req.user!.id) throw new ApiError(404, 'Order not found', 'NOT_FOUND');
  res.json(await presentOrder(order));
});

async function readCart(userId: string) {
  const cart = check(await db.from('carts').select('cart_items(variant_id, quantity, created_at)').eq('user_id', userId).maybeSingle()) as any;
  return ((cart?.cart_items ?? []) as any[]).sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((i) => ({ variantId: i.variant_id, quantity: i.quantity }));
}
async function writeCart(userId: string, items: { variantId: string; quantity: number }[], mode: 'set' | 'merge') {
  check(await db.rpc('upsert_cart_items', { p_user: userId, p_mode: mode,
    p_items: items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })) }));
  return readCart(userId);
}
account.get('/cart', async (req, res) => { res.json(await readCart(req.user!.id)); });
account.put('/cart/item', async (req, res) => {
  const item = z.object({ variantId: uuid, quantity: z.number().int().min(0).max(10) }).parse(req.body);
  res.json(await writeCart(req.user!.id, [item], 'set'));
});
account.post('/cart/merge', async (req, res) => {
  res.json(await writeCart(req.user!.id, cartItems.parse(req.body?.items), 'merge'));
});

async function wishlistId(userId: string) {
  const row = check(await db.from('wishlists').upsert({ user_id: userId }, { onConflict: 'user_id' }).select('id').single()) as { id: string };
  return row.id;
}
async function readWishlist(id: string) {
  const rows = check(await db.from('wishlist_items').select('product_id').eq('wishlist_id', id).order('created_at', { ascending: false })) as any[];
  return rows.map((r) => r.product_id as string);
}
async function addToWishlist(id: string, productIds: string[]) {
  if (!productIds.length) return;
  // Silently skip products that no longer exist (e.g. stale guest wishlists)
  const found = check(await db.from('products').select('id').in('id', productIds)) as { id: string }[];
  if (found.length) check(await db.from('wishlist_items').upsert(found.map((p) => ({ wishlist_id: id, product_id: p.id })),
    { onConflict: 'wishlist_id,product_id', ignoreDuplicates: true }));
}
account.get('/wishlist', async (req, res) => { res.json(await readWishlist(await wishlistId(req.user!.id))); });
account.post('/wishlist/merge', async (req, res) => {
  const ids = z.array(uuid).max(60).parse(req.body?.productIds);
  const id = await wishlistId(req.user!.id);
  await addToWishlist(id, ids);
  res.json(await readWishlist(id));
});
account.put('/wishlist/:productId', async (req, res) => {
  const id = await wishlistId(req.user!.id);
  await addToWishlist(id, [uuid.parse(req.params.productId)]);
  res.json(await readWishlist(id));
});
account.delete('/wishlist/:productId', async (req, res) => {
  const id = await wishlistId(req.user!.id);
  check(await db.from('wishlist_items').delete().eq('wishlist_id', id).eq('product_id', uuid.parse(req.params.productId)));
  res.json(await readWishlist(id));
});
