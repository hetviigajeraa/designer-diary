import { useState, type MouseEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { api } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { absolute, useSeo } from '../lib/seo';
import type { ProductDetail } from '../lib/types';
import { useStore } from '../context/Store';
import { CutOut, isCutOut } from '../components/Garment';
import { Heart, Price, ProductGrid } from '../components/ProductCard';
import { Empty, Loader, Quantity } from '../components/ui';

function Gallery({ images, name, color }: { images: ProductDetail['images']; name: string; color: string | null }) {
  const matching = images.filter((i) => !i.color || !color || i.color === color);
  const list = matching.length ? matching : images;
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState<string | null>(null);
  const current = list[Math.min(index, list.length - 1)];
  if (!current) return <div className="aspect-[4/5] rounded-2xl bg-cream" />;
  const point = (e: MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
  };
  return (
    <div className="flex flex-col-reverse gap-3 md:flex-row">
      {list.length > 1 && (
        <div className="flex gap-2 overflow-x-auto md:flex-col" role="group" aria-label="Product images">
          {list.map((img, i) => (
            <button key={img.url} type="button" onClick={() => { setIndex(i); setZoom(null); }} aria-label={`Image ${i + 1}`} aria-current={img.url === current.url}
              className={`h-24 w-20 shrink-0 overflow-hidden rounded-lg border-2 ${img.url === current.url ? 'border-ink' : 'border-transparent'}`}>
              <img src={img.url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
      <button type="button" aria-label={zoom ? 'Zoom out' : 'Zoom in'} aria-pressed={!!zoom}
        className={`relative block aspect-[4/5] flex-1 overflow-hidden rounded-2xl bg-cream ${zoom ? 'cursor-zoom-out' : 'cursor-zoom-in'}`}
        onClick={(e) => setZoom(zoom ? null : e.detail ? point(e) : '50% 50%')}
        onMouseMove={(e) => zoom && setZoom(point(e))}
        onTouchMove={(e) => { if (!zoom) return; const t = e.touches[0]!; const r = e.currentTarget.getBoundingClientRect(); setZoom(`${((t.clientX - r.left) / r.width) * 100}% ${((t.clientY - r.top) / r.height) * 100}%`); }}
        style={{ touchAction: zoom ? 'none' : 'pan-y' }}>
        <AnimatePresence mode="popLayout">
          <motion.img key={current.url} src={current.url} alt={current.alt ?? name} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-200" style={{ transform: zoom ? 'scale(2.2)' : 'none', transformOrigin: zoom ?? 'center' }} />
        </AnimatePresence>
      </button>
    </div>
  );
}

/** Relative brightness of a hex colour, 0 to 255. */
const brightness = (hex: string) => [0.3, 0.59, 0.11].reduce((sum, k, i) => sum + k * parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16), 0);

/** A hanging product on a wall of its own: pale behind dark pieces, deep purple behind pale ones. */
function Stage({ images, name, color, hex }: { images: ProductDetail['images']; name: string; color: string | null; hex: string | null }) {
  const own = images.filter((i) => !i.color || !color || i.color === color);
  const [front, side] = own.length ? own : images;
  const [turned, setTurned] = useState(false);
  const still = !!useReducedMotion();
  const dark = !!hex && brightness(hex) > 140;
  return (
    <div className={`relative flex h-[78svh] min-h-[520px] flex-col overflow-hidden px-5 pb-6 pt-28 transition-colors duration-700 md:px-10 md:pt-32 lg:sticky lg:top-0 lg:h-[100svh] lg:pb-8 ${dark ? 'bg-wine text-paper' : 'bg-[#d8c6f2] text-ink'}`}>
      <motion.div key={front!.url} className="min-h-0 flex-1" initial={still ? false : { rotateY: 75, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 110, damping: 15 }} style={{ transformPerspective: 1100 }}>
        <CutOut front={front!.url} side={side?.url} alt={front!.alt ?? name} turned={turned} className="h-full" />
      </motion.div>
      {side && (
        <div className="relative mt-4 flex justify-center gap-6 text-sm" role="group" aria-label="View">
          {(['Front', 'Side'] as const).map((v) => {
            const on = (v === 'Side') === turned;
            return <button key={v} type="button" aria-pressed={on} onClick={() => setTurned(v === 'Side')} className={`min-h-11 border-b px-1 outline-current transition ${on ? 'border-current' : 'border-transparent opacity-65 hover:opacity-100'}`}>{v}</button>;
          })}
        </div>
      )}
    </div>
  );
}

function View({ p }: { p: ProductDetail }) {
  const [params] = useSearchParams();
  const { add, busy } = useStore();
  const navigate = useNavigate();
  const colors = [...new Map(p.variants.filter((v) => v.color).map((v) => [v.color!, v.color_hex])).entries()];
  const [color, setColor] = useState<string | null>(() => (p.variants.find((v) => v.color && v.color === params.get('color'))
    ?? p.variants.find((v) => v.color === p.images[0]?.color && v.stock > 0) ?? p.variants.find((v) => v.stock > 0) ?? p.variants[0])?.color ?? null);
  const options = p.variants.filter((v) => v.color === color);
  const order = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL'];
  const sizes = options.filter((v) => v.size).sort((a, b) => order.indexOf(a.size!) - order.indexOf(b.size!));
  const [size, setSize] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState('');
  const variant = sizes.length ? sizes.find((v) => v.size === size) : options[0];
  const soldOut = p.total_stock <= 0;
  const hung = isCutOut(p.images[0]?.url);

  const buy = async (checkout: boolean) => {
    if (!variant) return setError('Please select a size.');
    if (await add(variant.id, quantity) && checkout) navigate('/checkout');
  };

  return (
    <div className="bg-studio">
      <div className="grid lg:grid-cols-[1.25fr_1fr]">
        {hung ? <Stage images={p.images} name={p.name} color={color} hex={options[0]?.color_hex ?? null} />
          : <div className="px-5 pt-32 md:px-10 md:pt-36"><Gallery key={color ?? 'all'} images={p.images} name={p.name} color={color} /></div>}
        <div className="px-5 pb-6 pt-10 md:px-10 lg:max-w-xl lg:pb-16 lg:pl-14 lg:pt-44">
          <nav aria-label="Breadcrumb" className="mb-4 text-xs text-mute"><Link to="/shop" className="hover:underline">Shop</Link> / <Link to={`/collections/${p.category_slug}`} className="hover:underline">{p.category_name}</Link></nav>
          <h1 className="text-5xl leading-[0.98] tracking-[-0.05em] xl:text-6xl">{p.name}</h1>
          <Price price={p.price} sale={p.sale_price} className="mt-5 block text-xl" />
          <p className="mt-1 text-xs text-mute">SKU {variant?.sku ?? p.sku}</p>

          {colors.length > 0 && (
            <fieldset className="mt-8">
              <legend className="mb-3 text-sm">Colour: {color}</legend>
              <div className="flex flex-wrap gap-3">
                {colors.map(([name, hex]) => (
                  <button key={name} type="button" aria-label={name} aria-pressed={name === color} title={name}
                    onClick={() => { setColor(name); setSize(null); setQuantity(1); setError(''); }}
                    className={`h-11 w-11 rounded-full border border-ink/15 ring-offset-2 ring-offset-studio ${name === color ? 'ring-2 ring-ink' : ''}`} style={{ background: hex ?? '#ccc' }} />
                ))}
              </div>
            </fieldset>
          )}
          {sizes.length > 0 && (
            <fieldset className="mt-7">
              <legend className="mb-3 text-sm">Size</legend>
              <div className="flex flex-wrap gap-2">
                {sizes.map((v) => (
                  <button key={v.id} type="button" disabled={!v.stock} aria-pressed={size === v.size}
                    onClick={() => { setSize(v.size); setQuantity(1); setError(''); }}
                    className={`chip min-w-14 py-3 disabled:line-through disabled:opacity-35 ${size === v.size ? 'chip-on' : ''}`}>{v.size}</button>
                ))}
              </div>
            </fieldset>
          )}
          <p className="mt-5 text-sm" aria-live="polite">
            {soldOut ? <span className="text-alert">Sold out</span> : !variant ? <span className="text-mute">Select your options to check stock.</span>
              : variant.stock === 0 ? <span className="text-alert">This option is sold out</span>
              : variant.stock <= 5 ? <span className="text-alert">Only {variant.stock} left</span> : <span className="text-mute">In stock</span>}
          </p>
          {error && <p role="alert" className="mt-2 text-sm text-alert">{error}</p>}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Quantity value={quantity} max={variant?.stock || 1} onChange={setQuantity} />
            <button type="button" className="btn-dark flex-1" disabled={soldOut || busy || variant?.stock === 0} onClick={() => void buy(false)}>{busy ? 'Adding…' : 'Add to bag'}</button>
            <Heart productId={p.id} className="border border-line" />
          </div>
          <button type="button" className="btn-line mt-3 w-full" disabled={soldOut || busy || variant?.stock === 0} onClick={() => void buy(true)}>Buy now on WhatsApp</button>
          <div className="mt-9 divide-y divide-ink/15 border-y border-ink/15 text-sm">
            <details open className="py-4"><summary className="cursor-pointer">Description</summary><p className="mt-3 whitespace-pre-line text-mute">{p.description}</p></details>
            <details className="py-4"><summary className="cursor-pointer">Ordering & delivery</summary><p className="mt-3 text-mute">Place your order here, confirm it on WhatsApp and pay once our team shares the details. <Link to="/shipping-policy" className="link">Shipping policy</Link></p></details>
          </div>
        </div>
      </div>
      {p.related.length > 0 && <section className="px-5 py-20 md:px-10 md:py-28"><h2 className="mb-8 text-3xl md:mb-10 md:text-5xl">You may also like</h2><ProductGrid products={p.related} /></section>}
    </div>
  );
}

export function Product() {
  const { slug } = useParams();
  const { data: p, error } = useAsync(() => api<ProductDetail>(`/products/${slug}`), [slug]);
  useSeo({
    title: p?.name ?? 'Product', description: p?.description, image: p?.image_url,
    jsonLd: p && {
      '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.description, sku: p.sku,
      image: p.images.map((i) => absolute(i.url)), brand: { '@type': 'Brand', name: 'Designer Diary' },
      offers: { '@type': 'Offer', priceCurrency: 'INR', price: p.effective_price, url: absolute(`/product/${p.slug}`),
        availability: `https://schema.org/${p.total_stock > 0 ? 'InStock' : 'OutOfStock'}` },
    },
  });
  if (error) return <div className="pt-32"><Empty title="Page not found" text={error} to="/shop" action="Back to shop" /></div>;
  return p ? <View p={p} /> : <div className="pt-32"><Loader /></div>;
}
