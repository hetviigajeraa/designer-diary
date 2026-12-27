import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildOrderMessage, buildWhatsAppUrl, normalizeWhatsAppNumber } from '../src/lib/whatsapp.js';
import { computeTotals } from '../src/lib/pricing.js';
import { sniffImage } from '../src/lib/images.js';
import * as s from '../src/lib/schemas.js';

// Obviously fictitious values used only for testing
const order = {
  orderNumber: 'DD-000000-0000', paymentMethod: 'whatsapp_upi' as const,
  items: [{ name: 'Tee & Tote #1', variant: 'Black / M', quantity: 2, unitPrice: 549 }],
  subtotal: 1398, discount: 300, shipping: 79, total: 1177,
  customerName: 'Test Buyer', phone: '9000000000', address: '12 Test Street, Mumbai, Maharashtra - 400001',
};

test('number normalisation never guesses', () => {
  assert.equal(normalizeWhatsAppNumber('+91 90000-00000'), '919000000000');
  assert.equal(normalizeWhatsAppNumber('9000000000'), null);
  assert.equal(normalizeWhatsAppNumber(''), null);
  assert.equal(normalizeWhatsAppNumber(undefined), null);
  assert.equal(normalizeWhatsAppNumber('91abc0000000'), null);
});

test('message contains every required field', () => {
  const m = buildOrderMessage(order, 'Designer Diary');
  for (const part of ['Hello Designer Diary!', 'I would like to confirm my order.', 'Order ID: DD-000000-0000', 'Tee & Tote #1',
    'Variant: Black / M', 'Quantity: 2', 'Subtotal: ₹1,398', 'Discount: -₹300', 'Shipping: ₹79', 'Total: ₹1,177',
    'Customer Name: Test Buyer', 'Phone: 9000000000', 'Delivery Address: 12 Test Street',
    'Please confirm my order and share the payment details.']) assert.ok(m.includes(part), part);
  assert.ok(!/payment (received|completed)/i.test(m));
});

test('URL is encoded click-to-chat and round-trips', () => {
  const m = buildOrderMessage(order, 'Designer Diary');
  const url = new URL(buildWhatsAppUrl('919000000000', m));
  assert.equal(url.origin + url.pathname, 'https://wa.me/919000000000');
  assert.equal(url.searchParams.get('text'), m);
  assert.deepEqual([...url.searchParams.keys()], ['text']);
});

test('totals match database rules', () => {
  const rules = { shippingFee: 79, freeShippingThreshold: 1499 };
  assert.deepEqual(computeTotals([{ listPrice: 1499, unitPrice: 1199, quantity: 2 }], rules), { subtotal: 2998, discount: 600, shipping: 0, total: 2398 });
  assert.deepEqual(computeTotals([{ listPrice: 299, unitPrice: 299, quantity: 1 }], rules), { subtotal: 299, discount: 0, shipping: 79, total: 378 });
  assert.equal(computeTotals([{ listPrice: 5000, unitPrice: 5000, quantity: 1 }], { shippingFee: 79, freeShippingThreshold: null }).shipping, 79);
  assert.equal(computeTotals([], rules).total, 0);
});

const valid = {
  idempotencyKey: '11111111-1111-4111-8111-111111111111',
  customer: { fullName: 'Test Buyer', phone: '+91 90000 00000', email: '' },
  address: { line1: '12 Test Street', line2: '', city: 'Mumbai', state: 'Maharashtra', pincode: '400001' },
  items: [{ variantId: '22222222-2222-4222-8222-222222222222', quantity: 1 }], expectedTotal: 100,
};

test('checkout validation', () => {
  const ok = s.checkout.parse(valid);
  assert.equal(ok.customer.phone, '9000000000');
  assert.equal(ok.paymentMethod, 'whatsapp_upi');
  const bad = (patch: object) => assert.equal(s.checkout.safeParse({ ...valid, ...patch }).success, false);
  bad({ customer: { ...valid.customer, phone: '12345' } });
  bad({ customer: { ...valid.customer, fullName: ' ' } });
  bad({ customer: { ...valid.customer, email: 'nope' } });
  bad({ address: { ...valid.address, pincode: '012345' } });
  bad({ address: { ...valid.address, state: 'Atlantis' } });
  bad({ items: [] });
  bad({ items: [{ variantId: valid.items[0]!.variantId, quantity: 0 }] });
});

test('newlines cannot forge message lines', () => {
  const p = s.checkout.parse({ ...valid, customer: { ...valid.customer, fullName: 'Eve\nTotal: ₹1' } });
  assert.equal(p.customer.fullName, 'Eve Total: ₹1');
});

test('settings and product validation', () => {
  const base = { whatsappNumber: '', whatsappName: '', shippingFee: 79, freeShippingThreshold: null, codEnabled: false,
    reservationHours: 48, lowStockThreshold: 5, announcement: '', paymentInstructions: 'Pay after we confirm.',
    contactEmail: '', contactPhone: '', contactAddress: '', instagramUrl: '', facebookUrl: null, pinterestUrl: '', returnPolicy: '' };
  assert.equal(s.settings.parse(base).whatsappNumber, null);
  assert.equal(s.settings.safeParse({ ...base, instagramUrl: 'javascript:alert(1)' }).success, false);
  assert.equal(s.settings.safeParse({ ...base, whatsappNumber: '123' }).success, false);
  const product = { name: 'Tee', slug: 'tee', categoryId: valid.items[0]!.variantId, price: 500, salePrice: 600, sku: 'T-1',
    isActive: true, isFeatured: false, isNewArrival: false, isBestseller: false, images: [], variants: [{ sku: 'T-1-S', stock: 1 }] };
  assert.equal(s.product.safeParse(product).success, false);
  assert.equal(s.product.safeParse({ ...product, salePrice: 400 }).success, true);
});

test('image sniffing', () => {
  assert.equal(sniffImage(Buffer.from([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0]))?.ext, 'jpg');
  assert.equal(sniffImage(Buffer.from('<svg xmlns="x"></svg>')), null);
});
