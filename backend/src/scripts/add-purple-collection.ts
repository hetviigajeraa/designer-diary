/**
 * Adds the purple collection shown on the homepage as shop products. Usage: npm run add-collection
 * Only adds: a category or product whose slug already exists is left exactly as it is.
 * Prices, stock and descriptions are SAMPLES. Set the real ones in Admin > Products.
 */
import { db } from '../lib/supabase.js';
import { check } from '../lib/errors.js';

const CATEGORIES = [
  { name: 'Hoodies', slug: 'hoodies', description: 'Heavy zip hoodies in every shade of purple.', image_url: '/rail/hoodie-violet-front.webp', sort_order: 0 },
  { name: 'Jackets', slug: 'jackets', description: 'Bombers, plain and varsity.', image_url: '/rail/bomber-varsity-front.webp', sort_order: 0 },
];

type Colour = { name: string; hex: string; cut: string };
interface Item { name: string; slug: string; sku: string; category: string; price: number; description: string; colours: Colour[]; oneSize?: boolean }

const NOTE = 'Fabric, measurements and care details to be added.';
const ITEMS: Item[] = [
  { name: 'Dear Diary Zip Hoodie', slug: 'dear-diary-zip-hoodie', sku: 'DD-101', category: 'hoodies', price: 2499,
    description: `A zip-up hoodie with Dear Diary in blackletter across the chest, split by the zip. ${NOTE}`,
    colours: [{ name: 'Violet', hex: '#5E32A4', cut: 'hoodie-violet' }, { name: 'Lilac', hex: '#D4C4EC', cut: 'hoodie-lilac' }, { name: 'Mauve', hex: '#9E7AAC', cut: 'hoodie-mauve' }] },
  { name: 'Dip-Dye Zip Hoodie', slug: 'dip-dye-zip-hoodie', sku: 'DD-102', category: 'hoodies', price: 2799,
    description: `Lilac at the shoulders, fading down to deep violet at the hem and cuffs. ${NOTE}`,
    colours: [{ name: 'Lilac to Violet', hex: '#8A5CC8', cut: 'hoodie-dip' }] },
  { name: 'Star Bomber', slug: 'star-bomber', sku: 'DD-103', category: 'jackets', price: 3499,
    description: `A satin-look bomber jacket with a small star on the chest and a zip pocket on the sleeve. ${NOTE}`,
    colours: [{ name: 'Orchid', hex: '#B896DC', cut: 'bomber-orchid' }, { name: 'Aubergine', hex: '#3A2058', cut: 'bomber-aubergine' }] },
  { name: 'Varsity Bomber', slug: 'varsity-bomber', sku: 'DD-104', category: 'jackets', price: 3799,
    description: `Deep violet body, pale lilac sleeves, striped cuffs and hem, and a gothic D on the chest. ${NOTE}`,
    colours: [{ name: 'Violet and Lilac', hex: '#461C84', cut: 'bomber-varsity' }] },
  { name: 'Designer Diary Gothic Tee', slug: 'designer-diary-gothic-tee', sku: 'DD-105', category: 't-shirts', price: 999,
    description: `A boxy tee with a large gothic D behind the Designer Diary name. ${NOTE}`,
    colours: [{ name: 'Plum', hex: '#702668', cut: 'tee-dd-plum' }] },
  { name: 'Designer Diary Crest Tee', slug: 'designer-diary-crest-tee', sku: 'DD-106', category: 't-shirts', price: 1099,
    description: `A striped football-style tee with a Designer Diary crest on the chest. ${NOTE}`,
    colours: [{ name: 'Violet Stripe', hex: '#9C78D4', cut: 'tee-dd-stripe' }] },
  { name: 'Designer Diary Script Tee', slug: 'designer-diary-script-tee', sku: 'DD-107', category: 't-shirts', price: 999,
    description: `Tall block lettering with Diary handwritten across it. ${NOTE}`,
    colours: [{ name: 'Lavender', hex: '#DED2F2', cut: 'tee-dd-lavender' }] },
  { name: 'Diary 26 Jersey Tee', slug: 'diary-26-jersey-tee', sku: 'DD-108', category: 't-shirts', price: 1199,
    description: `A number 26 on the chest and double stripes around each sleeve. ${NOTE}`,
    colours: [{ name: 'Violet', hex: '#683AB8', cut: 'tee-jersey' }] },
  { name: 'Contrast Sleeve Logo Tee', slug: 'contrast-sleeve-logo-tee', sku: 'DD-109', category: 't-shirts', price: 1099,
    description: `Pale lilac body with violet sleeves and collar, and the Designer Diary logo on the chest. ${NOTE}`,
    colours: [{ name: 'Lilac and Violet', hex: '#EEE5FA', cut: 'tee-contrast' }] },
  { name: 'Designer Diary Logo Tote', slug: 'designer-diary-logo-tote', sku: 'DD-110', category: 'tote-bags', price: 799, oneSize: true,
    description: `A roomy tote with the Designer Diary logo on the front. ${NOTE}`,
    colours: [{ name: 'Lilac', hex: '#E0D4F3', cut: 'tote-lilac' }, { name: 'Violet', hex: '#542696', cut: 'tote-violet' }] },
  { name: 'Diary Camp Collar Shirt', slug: 'diary-camp-collar-shirt', sku: 'DD-111', category: 'shirts', price: 1499,
    description: `A boxy button-up shirt with an open camp collar, contrast piping and a chest pocket. ${NOTE}`,
    colours: [{ name: 'Violet', hex: '#5C30A2', cut: 'shirt-violet' }, { name: 'Lilac', hex: '#D6C8EE', cut: 'shirt-lilac' }] },
  { name: 'Stripe Camp Shirt', slug: 'stripe-camp-shirt', sku: 'DD-112', category: 'shirts', price: 1599,
    description: `Violet and white stripes with a solid violet camp collar and a chest pocket. ${NOTE}`,
    colours: [{ name: 'Violet Stripe', hex: '#9C78D4', cut: 'shirt-pinstripe' }] },
  { name: 'Diary Bowling Shirt', slug: 'diary-bowling-shirt', sku: 'DD-113', category: 'shirts', price: 1699,
    description: `Deep violet with two pale lilac panels, and Diary in script on the chest. ${NOTE}`,
    colours: [{ name: 'Violet and Lilac', hex: '#3E1A70', cut: 'shirt-bowling' }] },
  { name: 'Logo Rib Beanie', slug: 'logo-rib-beanie', sku: 'DD-114', category: 'accessories', price: 599, oneSize: true,
    description: `A ribbed beanie with a turned-up cuff and a Designer Diary logo label. ${NOTE}`,
    colours: [{ name: 'Violet', hex: '#6236AC', cut: 'beanie-violet' }, { name: 'Lilac', hex: '#E0D3F6', cut: 'beanie-lilac' }] },
  { name: 'Gothic D Crew Socks', slug: 'gothic-d-crew-socks', sku: 'DD-115', category: 'accessories', price: 299, oneSize: true,
    description: `Striped crew socks with a gothic D on the leg and contrast heels and toes. One pair. ${NOTE}`,
    colours: [{ name: 'Violet', hex: '#5A2EA0', cut: 'socks-violet' }, { name: 'Lilac', hex: '#EEE7F9', cut: 'socks-lilac' }] },
  { name: 'Diary Print Bandana', slug: 'diary-print-bandana', sku: 'DD-116', category: 'accessories', price: 399, oneSize: true,
    description: `A square bandana with hearts, stars and gothic Ds around the Designer Diary logo. ${NOTE}`,
    colours: [{ name: 'Violet', hex: '#4D2391', cut: 'bandana-violet' }, { name: 'Lilac', hex: '#DCCFF1', cut: 'bandana-lilac' }] },
  { name: 'Diary Pin Set', slug: 'diary-pin-set', sku: 'DD-117', category: 'accessories', price: 349, oneSize: true,
    description: `Three enamel-style pins on a card: a gothic D shield, a Diary heart and a star. ${NOTE}`,
    colours: [{ name: 'Mixed Purple', hex: '#7340C4', cut: 'pins-set' }] },
];

for (const c of CATEGORIES) {
  const { error } = await db.from('categories').upsert(c, { onConflict: 'slug', ignoreDuplicates: true });
  if (error) throw error;
}
// The older categories get a purple picture too, unless someone has already replaced the sample one
for (const [slug, image_url] of [['shirts', '/rail/shirt-violet-front.webp'], ['t-shirts', '/rail/tee-jersey-front.webp'], ['tote-bags', '/rail/tote-violet-front.webp'],['accessories', '/rail/beanie-violet-front.webp']] as const) {
  const { error } = await db.from('categories').update({ image_url }).eq('slug', slug).like('image_url', '/art/%');
  if (error) throw error;
}
const categories = new Map((check(await db.from('categories').select('id, slug')) as { id: string; slug: string }[]).map((c) => [c.slug, c.id]));
const existing = new Set((check(await db.from('products').select('slug').in('slug', ITEMS.map((i) => i.slug))) as { slug: string }[]).map((p) => p.slug));

for (const item of ITEMS) {
  if (existing.has(item.slug)) { console.log(`Skipped, already there: ${item.name}`); continue; }
  const product = check(await db.from('products').insert({
    name: item.name, slug: item.slug, sku: item.sku, description: item.description, price: item.price,
    category_id: categories.get(item.category), is_new_arrival: true, is_featured: true,
  }).select('id').single()) as { id: string };
  const views = item.oneSize ? ['front'] : ['front', 'side'];
  const images = item.colours.flatMap((c) => views.map((view) => ({ url: `/rail/${c.cut}-${view}.webp`, color: c.name, alt: `${item.name} in ${c.name}, ${view}` })));
  const variants = item.colours.flatMap((c) => (item.oneSize ? [null] : ['S', 'M', 'L', 'XL', 'XXL']).map((size) => ({
    product_id: product.id, size, color: c.name, color_hex: c.hex, stock: 10,
    sku: [item.sku, c.name.toUpperCase().replace(/[^A-Z]+/g, '-'), size].filter(Boolean).join('-'),
  })));
  const added = await Promise.all([
    db.from('product_images').insert(images.map((i, n) => ({ ...i, product_id: product.id, sort_order: n }))),
    db.from('product_variants').insert(variants),
  ]);
  const failed = added.find((r) => r.error);
  if (failed) {
    // Do not leave a half-made product in the shop
    await db.from('products').delete().eq('id', product.id);
    throw failed.error;
  }
  console.log(`Added: ${item.name}`);
}
