/**
 * Stock photos (Pexels) and videos (Mixkit Stock Video Free License), loaded from their servers.
 * They are NOT photos of Designer Diary products. To use your own, put files in
 * frontend/public/photos or frontend/public/videos and change a value here,
 * e.g. heroVideo: '/videos/hero.mp4'.
 * Product photos: upload them in Admin > Products; an uploaded image replaces the stock one.
 */
const pexels = (id: number, w = 1200) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

export const MEDIA = {
  hero: pexels(6774357, 2400), // shown until the hero video plays, or if it cannot
  story: pexels(6786706),
  editorial: pexels(7679444, 2400),
  footer: pexels(19746374, 2000),
  detail: pexels(4641825, 900),
  looks: [pexels(8307328, 600), pexels(6774357, 600), pexels(15964167, 600), pexels(9164743, 600)],
  order: pexels(8307328),
  subscribe: [pexels(6774357, 500), pexels(8307328, 500)],
  gallery: [
    pexels(6774357, 600), pexels(8307328, 600), pexels(13068886, 600),
    pexels(4830930, 600), pexels(15964167, 600), pexels(34468167, 600),
  ],
  /** Homepage lookbook, "Off the rack" */
  lookbook: [8307328, 15964167, 6774357, 30871364, 4835019, 12395682, 6786706, 8932841].map((id) => pexels(id, 900)),
  categories: {
    shirts: pexels(8307328, 900),
    't-shirts': pexels(9164743, 900),
    'tote-bags': pexels(4830930, 900),
    accessories: pexels(13068886, 900),
  } as Record<string, string>,
  heroVideo: 'https://assets.mixkit.co/videos/51751/51751-720.mp4',
  videos: {
    portrait: { src: 'https://assets.mixkit.co/videos/51747/51747-720.mp4', poster: pexels(6774357, 900) },
    street: { src: 'https://assets.mixkit.co/videos/43573/43573-720.mp4', poster: pexels(15964167, 900) },
  },
};

/** A 4:5 product crop; zoom above 1 gives a closer "detail" view. */
const shot = (id: number, zoom = 1) => `${pexels(id, 900)}&h=1125&fit=crop${zoom > 1 ? `&crop=focalpoint&fp-x=0.5&fp-y=0.5&fp-z=${zoom}` : ''}`;

/** Stock stand-ins for the sample catalogue's illustrations, keyed by file name in /art. */
const SAMPLE_ART: Record<string, string> = {
  'the-margin-oversized-shirt-ivory': shot(3378892),
  'the-margin-oversized-shirt-detail': shot(3378892, 1.8),
  'the-margin-oversized-shirt-ink': shot(19002588),
  'ledger-stripe-shirt-sky': shot(1462637),
  'ledger-stripe-shirt-detail': shot(30871364),
  'cherry-note-satin-shirt-cherry': shot(7616249),
  'cherry-note-satin-shirt-detail': shot(7616249, 1.7),
  'field-notes-linen-shirt-sage': shot(13887826),
  'field-notes-linen-shirt-detail': shot(13887826, 1.8),
  'field-notes-linen-shirt-sand': shot(30468654),
  'footnote-baby-tee-milk': shot(6786702),
  'footnote-baby-tee-detail': shot(6786704),
  'footnote-baby-tee-cocoa': shot(12395682),
  'dear-diary-boxy-tee-black': shot(9558567),
  'dear-diary-boxy-tee-detail': shot(9558567, 1.6),
  'dear-diary-boxy-tee-butter': shot(6786614),
  'rose-entry-fitted-tee-rose': shot(4835019),
  'rose-entry-fitted-tee-detail': shot(4835019, 1.6),
  'the-everyday-canvas-tote-natural': shot(9869067),
  'the-everyday-canvas-tote-detail': shot(6786706),
  'the-everyday-canvas-tote-black': shot(6786665),
  'weekend-entry-maxi-tote-olive': shot(6787035),
  'weekend-entry-maxi-tote-detail': shot(6787035, 1.6),
  'cherry-pocket-mini-tote-cherry': shot(4830930),
  'cherry-pocket-mini-tote-detail': shot(4830930, 1.7),
  'wavy-line-silk-feel-scarf-rust': shot(34468167),
  'wavy-line-silk-feel-scarf-detail': shot(34468167, 1.5),
  'wavy-line-silk-feel-scarf-cobalt': shot(8932841),
  'studio-claw-clip-tortoise': shot(10598820),
  'studio-claw-clip-detail': shot(10598821),
  'studio-claw-clip-pearl': shot(10598821, 1.4),
  'gold-tone-chunky-hoops-gold': shot(13068886),
  'gold-tone-chunky-hoops-detail': shot(9649265),
};

const stockFor = (url: string) => {
  const name = /^\/art\/(.+)\.svg$/.exec(url)?.[1];
  if (!name) return url;
  return (name.startsWith('cat-') ? MEDIA.categories[name.slice(4)] : SAMPLE_ART[name]) ?? url;
};

/** Swaps sample illustrations for stock photos anywhere inside API data. Other values pass through. */
export function withStockPhotos<T>(data: T): T {
  if (typeof data === 'string') return stockFor(data) as T;
  if (Array.isArray(data)) return data.map((item) => withStockPhotos(item)) as T;
  if (data && typeof data === 'object') return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, withStockPhotos(v)])) as T;
  return data;
}
