import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { db } from '../lib/supabase.js';
import { ApiError, check } from '../lib/errors.js';
import { cartItems } from '../lib/schemas.js';
import { getSettings, quoteCart, whatsappConfig } from '../lib/store.js';

export const catalog = Router();

const list = z.string().max(300).optional().transform((s) => s?.split(',').filter(Boolean) ?? []);
const query = z.object({
  category: z.string().max(80).optional(),
  flag: z.enum(['new', 'bestseller', 'featured']).optional(),
  q: z.string().trim().max(80).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  size: list, color: list,
  sort: z.enum(['newest', 'price_asc', 'price_desc']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});
type Query = z.infer<typeof query>;

const FLAGS = { new: 'is_new_arrival', bestseller: 'is_bestseller', featured: 'is_featured' } as const;

function scoped(select: string, f: Query, count?: 'exact') {
  let q = db.from('product_listing').select(select, { count });
  if (f.category) q = q.eq('category_slug', f.category);
  if (f.flag) q = q.eq(FLAGS[f.flag], true);
  for (const word of f.q?.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6) ?? []) {
    q = q.ilike('search_text', `%${word.replace(/[\\%_]/g, '\\$&')}%`);
  }
  return q;
}

catalog.get('/settings', async (_req, res) => {
  const s = await getSettings();
  res.json({
    announcement: s.announcement, shippingFee: Number(s.shipping_fee),
    freeShippingThreshold: s.free_shipping_threshold === null ? null : Number(s.free_shipping_threshold),
    codEnabled: s.cod_enabled, paymentInstructions: s.payment_instructions,
    contactEmail: s.contact_email, contactPhone: s.contact_phone, contactAddress: s.contact_address,
    instagramUrl: s.instagram_url, facebookUrl: s.facebook_url, pinterestUrl: s.pinterest_url,
    returnPolicy: s.return_policy, whatsappNumber: whatsappConfig(s).number,
  });
});

catalog.get('/categories', async (_req, res) => {
  res.json(check(await db.from('categories').select('id, name, slug, description, image_url').eq('is_active', true).order('sort_order')));
});

catalog.get('/products', async (req, res) => {
  const f = query.parse(req.query);
  let q = scoped('*', f, 'exact');
  if (f.minPrice !== undefined) q = q.gte('effective_price', f.minPrice);
  if (f.maxPrice !== undefined) q = q.lte('effective_price', f.maxPrice);
  if (f.size.length) q = q.overlaps('sizes', f.size);
  if (f.color.length) q = q.overlaps('colors', f.color);
  q = f.sort === 'newest' ? q.order('created_at', { ascending: false }) : q.order('effective_price', { ascending: f.sort === 'price_asc' });
  const from = (f.page - 1) * f.limit;
  const { data, error, count } = await q.order('id').range(from, from + f.limit - 1);
  // PostgREST reports a range past the end as an error; treat it as an empty page
  if (error && error.code !== 'PGRST103') check({ data, error });
  res.json({ items: data ?? [], total: count ?? 0, page: f.page, limit: f.limit });
});

catalog.get('/products/facets', async (req, res) => {
  const rows = check(await scoped('sizes, colors, effective_price', query.parse(req.query)).limit(1000)) as any[];
  const order = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL'];
  const prices = rows.map((r) => Number(r.effective_price));
  res.json({
    sizes: [...new Set(rows.flatMap((r) => r.sizes as string[]))].sort((a, b) => order.indexOf(a) - order.indexOf(b)),
    colors: [...new Set(rows.flatMap((r) => r.colors as string[]))].sort(),
    minPrice: prices.length ? Math.min(...prices) : 0,
    maxPrice: prices.length ? Math.max(...prices) : 0,
  });
});

catalog.get('/products/by-ids', async (req, res) => {
  const ids = z.array(z.string().uuid()).max(60).parse(String(req.query.ids ?? '').split(',').filter(Boolean));
  res.json(ids.length ? check(await db.from('product_listing').select('*').in('id', ids)) : []);
});

catalog.get('/products/:slug', async (req, res) => {
  const slug = z.string().max(180).parse(req.params.slug);
  const summary = check(await db.from('product_listing').select('*').eq('slug', slug).maybeSingle()) as any;
  if (!summary) throw new ApiError(404, 'Product not found', 'NOT_FOUND');
  const [images, variants, related] = await Promise.all([
    db.from('product_images').select('url, alt, color').eq('product_id', summary.id).order('sort_order'),
    db.from('product_variants').select('id, sku, size, color, color_hex, stock').eq('product_id', summary.id).eq('is_active', true),
    db.from('product_listing').select('*').eq('category_slug', summary.category_slug).neq('id', summary.id).limit(4),
  ]);
  res.json({ ...summary, images: check(images), variants: check(variants), related: check(related) });
});

catalog.post('/cart/quote', async (req, res) => {
  res.json(await quoteCart(cartItems.parse(req.body?.items)));
});

catalog.post('/newsletter', rateLimit({ windowMs: 15 * 60_000, limit: 8, standardHeaders: 'draft-7', legacyHeaders: false }), async (req, res) => {
  const email = z.string().trim().toLowerCase().email().max(200).parse(req.body?.email);
  check(await db.from('newsletter_subscribers').upsert({ email }, { onConflict: 'email', ignoreDuplicates: true }));
  res.status(201).json({ ok: true });
});
