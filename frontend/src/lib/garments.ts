/**
 * The pieces on the homepage: a front view and a side view of each, cut out with their hanger.
 * Each belongs to a shop product (`slug`) in one of its colours, which gives it its price and page.
 *
 * PLACEHOLDERS: AI-generated (Gemini), not Designer Diary products. To hang a real product, put transparent
 * images of it in public/rail and set:
 *   - `front` / `side`: the image size, and `hook`: how far from the left edge the hook's stem is, in pixels.
 *   - `slug` and `colour`: the product's slug and colour name from Admin > Products.
 */
export interface View { src: string; w: number; h: number; hook: number }
export interface Garment { key: string; name: string; to: string; slug: string; front: View; side: View }

const CUTS = {
  hoodie: { front: { w: 501, h: 657, hook: 249 }, side: { w: 220, h: 674, hook: 103 } },
  tee: { front: { w: 490, h: 628, hook: 245 }, side: { w: 189, h: 637, hook: 90 } },
  shirt: { front: { w: 490, h: 628, hook: 245 }, side: { w: 189, h: 637, hook: 90 } },
  bomber: { front: { w: 506, h: 602, hook: 250 }, side: { w: 190, h: 606, hook: 95 } },
};

const make = (cut: keyof typeof CUTS, colour: string, name: string, slug: string, option: string): Garment => ({
  key: `${cut}-${colour}`, name, slug, to: `/product/${slug}?color=${encodeURIComponent(option)}`,
  front: { src: `/rail/${cut}-${colour}-front.webp`, ...CUTS[cut].front },
  side: { src: `/rail/${cut}-${colour}-side.webp`, ...CUTS[cut].side },
});

export const GARMENTS: Garment[] = [
  make('bomber', 'orchid', 'Star Bomber, Orchid', 'star-bomber', 'Orchid'),
  make('tee', 'dd-plum', 'Designer Diary Gothic Tee, Plum', 'designer-diary-gothic-tee', 'Plum'),
  make('hoodie', 'lilac', 'Dear Diary Zip Hoodie, Lilac', 'dear-diary-zip-hoodie', 'Lilac'),
  make('bomber', 'aubergine', 'Star Bomber, Aubergine', 'star-bomber', 'Aubergine'),
  make('tee', 'dd-stripe', 'Designer Diary Crest Tee, Violet Stripe', 'designer-diary-crest-tee', 'Violet Stripe'),
  make('hoodie', 'violet', 'Dear Diary Zip Hoodie, Violet', 'dear-diary-zip-hoodie', 'Violet'),
  make('hoodie', 'mauve', 'Dear Diary Zip Hoodie, Mauve', 'dear-diary-zip-hoodie', 'Mauve'),
  make('tee', 'dd-lavender', 'Designer Diary Script Tee, Lavender', 'designer-diary-script-tee', 'Lavender'),
];
/** The grid further down: everything on the rail, plus these. */
export const WARDROBE: Garment[] = [
  make('bomber', 'varsity', 'Varsity Bomber', 'varsity-bomber', 'Violet and Lilac'),
  make('hoodie', 'dip', 'Dip-Dye Zip Hoodie', 'dip-dye-zip-hoodie', 'Lilac to Violet'),
  make('tee', 'jersey', 'Diary 26 Jersey Tee', 'diary-26-jersey-tee', 'Violet'),
  make('tee', 'contrast', 'Contrast Sleeve Logo Tee', 'contrast-sleeve-logo-tee', 'Lilac and Violet'),
  make('shirt', 'violet', 'Diary Camp Collar Shirt, Violet', 'diary-camp-collar-shirt', 'Violet'),
  make('shirt', 'pinstripe', 'Stripe Camp Shirt', 'stripe-camp-shirt', 'Violet Stripe'),
  make('shirt', 'bowling', 'Diary Bowling Shirt', 'diary-bowling-shirt', 'Violet and Lilac'),
  make('shirt', 'lilac', 'Diary Camp Collar Shirt, Lilac', 'diary-camp-collar-shirt', 'Lilac'),
  ...GARMENTS,
];
const find = (key: string) => GARMENTS.find((g) => g.key === key)!;

/** The scroll-through section. */
export const SHOWCASE = ['hoodie-violet', 'tee-dd-stripe', 'bomber-aubergine', 'hoodie-lilac', 'tee-dd-lavender'].map(find);
