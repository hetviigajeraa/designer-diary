import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { db } from '../lib/supabase.js';
import { ApiError, check } from '../lib/errors.js';
import { checkout as checkoutSchema } from '../lib/schemas.js';
import { findOrder, getSettings, presentOrder, whatsappConfig } from '../lib/store.js';
import { optionalCustomer } from '../middleware/auth.js';

export const checkout = Router();
const limiter = rateLimit({ windowMs: 15 * 60_000, limit: 12, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Too many order attempts. Please wait a few minutes.', code: 'RATE_LIMITED' } });

checkout.post('/checkout', limiter, optionalCustomer, async (req, res) => {
  const body = checkoutSchema.parse(req.body);
  // Refuse before reserving stock if the order could never be handed off
  if (!whatsappConfig(await getSettings()).number) {
    throw new ApiError(503, 'Ordering is temporarily unavailable. Please try again soon.', 'WHATSAPP_NOT_CONFIGURED');
  }
  const placed = check(await db.rpc('place_order', { p: {
    idempotency_key: body.idempotencyKey,
    user_id: req.user?.id ?? '',
    payment_method: body.paymentMethod,
    expected_total: body.expectedTotal,
    customer: { full_name: body.customer.fullName, phone: body.customer.phone, email: body.customer.email ?? '' },
    address: body.address,
    delivery_instructions: body.instructions ?? '',
    items: body.items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
  } })) as { order_id: string; order_number: string; access_token: string };

  const order = await findOrder('id', placed.order_id);
  res.status(201).json({ accessToken: placed.access_token, order: await presentOrder(order!) });
});

/** Order summary for the person who placed it (works for guests). Token travels in a header, not the URL. */
checkout.get('/orders/lookup/:orderNumber', async (req, res) => {
  const token = String(req.headers['x-order-token'] ?? '');
  const order = await findOrder('order_number', z.string().max(40).parse(req.params.orderNumber));
  const expected = Buffer.from(String(order?.access_token ?? ''));
  const given = Buffer.from(token);
  if (!order || expected.length !== given.length || !timingSafeEqual(expected, given)) {
    throw new ApiError(404, 'Order not found', 'NOT_FOUND');
  }
  res.json(await presentOrder(order));
});
