import { z } from 'zod';

export const STATES = [
  'Andaman and Nicobar Islands','Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chandigarh','Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu','Delhi','Goa','Gujarat','Haryana','Himachal Pradesh','Jammu and Kashmir',
  'Jharkhand','Karnataka','Kerala','Ladakh','Lakshadweep','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram',
  'Nagaland','Odisha','Puducherry','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh',
  'Uttarakhand','West Bengal',
] as const;

/** Single-line text: collapses newlines so user input cannot forge lines in the WhatsApp message. */
const line = (min: number, max: number, label: string) => z.string()
  .transform((s) => s.replace(/\s+/g, ' ').trim())
  .pipe(z.string().min(min, `${label} is required`).max(max, `${label} is too long`));
const optionalLine = (max: number) => line(0, max, 'Field').optional().or(z.literal('').optional());

export const phone = z.string()
  .transform((s) => s.replace(/[\s-]/g, '').replace(/^(\+91|91(?=\d{10}$)|0)/, ''))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'));

export const address = z.object({
  line1: line(5, 200, 'Address'),
  line2: optionalLine(200),
  city: line(2, 80, 'City'),
  state: z.enum(STATES, { errorMap: () => ({ message: 'Select a state' }) }),
  pincode: z.string().trim().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit PIN code'),
});

export const cartItems = z.array(z.object({
  variantId: z.string().uuid(),
  quantity: z.number().int().min(1).max(10),
})).max(30);

export const checkout = z.object({
  idempotencyKey: z.string().uuid(),
  customer: z.object({
    fullName: line(2, 120, 'Full name'),
    phone,
    email: z.string().trim().email('Enter a valid email').max(200).optional().or(z.literal('')),
  }),
  address,
  instructions: optionalLine(400),
  paymentMethod: z.enum(['whatsapp_upi', 'cod']).default('whatsapp_upi'),
  items: cartItems.min(1, 'Your bag is empty'),
  expectedTotal: z.number().nonnegative(),
});

export const savedAddress = address.extend({
  fullName: line(2, 120, 'Full name'),
  phone,
  isDefault: z.boolean().default(false),
});

const slug = z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens');
const mediaUrl = z.string().max(600).regex(/^(https:\/\/|\/art\/)/, 'Image must be an https URL or an uploaded file');
const optionalUrl = z.string().trim().url().startsWith('https://', 'Must start with https://').nullable().or(z.literal('').transform(() => null));
const optionalText = (max: number) => z.string().trim().max(max).nullable().transform((v) => v || null);

export const product = z.object({
  name: line(2, 160, 'Name'),
  slug,
  description: z.string().trim().max(5000).default(''),
  categoryId: z.string().uuid(),
  price: z.number().positive().max(1_000_000),
  salePrice: z.number().positive().nullable(),
  sku: line(2, 60, 'SKU'),
  isActive: z.boolean(), isFeatured: z.boolean(), isNewArrival: z.boolean(), isBestseller: z.boolean(),
  images: z.array(z.object({
    url: mediaUrl, storagePath: z.string().nullish(), alt: z.string().max(200).nullish(), color: z.string().max(60).nullish(),
  })).max(12),
  variants: z.array(z.object({
    id: z.string().uuid().nullish(),
    sku: line(2, 80, 'Variant SKU'),
    size: z.string().trim().max(30).nullish(),
    color: z.string().trim().max(60).nullish(),
    colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).nullish().or(z.literal('')),
    stock: z.number().int().min(0).max(100000),
    originalStock: z.number().int().min(0).nullish(),
    isActive: z.boolean().default(true),
  })).min(1, 'Add at least one variant').max(80),
}).refine((p) => p.salePrice === null || p.salePrice < p.price, { path: ['salePrice'], message: 'Sale price must be below the price' });

export const category = z.object({
  name: line(2, 80, 'Name'), slug, description: optionalText(500),
  imageUrl: mediaUrl.nullable().or(z.literal('').transform(() => null)),
  sortOrder: z.number().int().default(0), isActive: z.boolean(),
});

export const settings = z.object({
  whatsappNumber: z.string().nullable().transform((v) => v?.replace(/[\s()+-]/g, '') || null)
    .pipe(z.string().regex(/^[1-9]\d{10,14}$/, 'Include the country code, digits only').nullable()),
  whatsappName: optionalText(80),
  shippingFee: z.number().min(0).max(10000),
  freeShippingThreshold: z.number().min(0).nullable(),
  codEnabled: z.boolean(),
  reservationHours: z.number().int().min(0).max(720),
  lowStockThreshold: z.number().int().min(0).max(1000),
  announcement: optionalText(200),
  paymentInstructions: z.string().trim().min(10).max(1000),
  contactEmail: optionalText(200), contactPhone: optionalText(30), contactAddress: optionalText(300),
  instagramUrl: optionalUrl, facebookUrl: optionalUrl, pinterestUrl: optionalUrl,
  returnPolicy: optionalText(8000),
});
