import { useState, type MouseEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { absolute, useSeo } from '../lib/seo';
import type { ProductDetail } from '../lib/types';
import { useStore } from '../context/Store';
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

function View({ p }: { p: ProductDetail }) {
  const { add, busy } = useStore();
  const navigate = useNavigate();
  const colors = [...new Map(p.variants.filter((v) => v.color).map((v) => [v.color!, v.color_hex])).entries()];
  const [color, setColor] = useState<string | null>(() => (p.variants.find((v) => v.stock > 0) ?? p.variants[0])?.color ?? null);
  const options = p.variants.filter((v) => v.color === color);
  const order = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL'];
  const sizes = options.filter((v) => v.size).sort((a, b) => order.indexOf(a.size!) - order.indexOf(b.size!));
  const [size, setSize] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState('');
  const variant = sizes.length ? sizes.find((v) => v.size === size) : options[0];
  const soldOut = p.total_stock <= 0;

  const buy = async (checkout: boolean) => {
    if (!variant) return setError('Please select a size.');
    if (await add(variant.id, quantity) && checkout) navigate('/checkout');
  };

  return (
    <>
      <div className="wrap grid gap-8 pt-32 md:pt-36 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        <Gallery key={color ?? 'all'} images={p.images} name={p.name} color={color} />
        <div className="lg:sticky lg:top-32 lg:self-start">
          <nav aria-label="Breadcrumb" className="mb-4 text-xs text-mute"><Link to="/shop" className="hover:underline">Shop</Link> / <Link to={`/collections/${p.category_slug}`} className="hover:underline">{p.category_name}</Link></nav>
          <h1 className="title">{p.name}</h1>
          <Price price={p.price} sale={p.sale_price} className="mt-4 block text-2xl" />
          <p className="mt-1 text-xs text-mute">SKU {variant?.sku ?? p.sku}</p>

          {colors.length > 0 && (
            <fieldset className="mt-8">
              <legend className="eyebrow mb-3">Colour — {color}</legend>
              <div className="flex flex-wrap gap-3">
                {colors.map(([name, hex]) => (
                  <button key={name} type="button" aria-label={name} aria-pressed={name === color} title={name}
                    onClick={() => { setColor(name); setSize(null); setQuantity(1); setError(''); }}
                    className={`h-10 w-10 rounded-full border border-line ring-offset-2 ring-offset-paper ${name === color ? 'ring-2 ring-ink' : ''}`} style={{ background: hex ?? '#ccc' }} />
                ))}
              </div>
            </fieldset>
          )}
          {sizes.length > 0 && (
            <fieldset className="mt-7">
              <legend className="eyebrow mb-3">Size</legend>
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
          <div className="mt-9 divide-y divide-line border-y border-line text-sm">
            <details open className="py-4"><summary className="eyebrow cursor-pointer">Description</summary><p className="mt-3 whitespace-pre-line text-mute">{p.description}</p></details>
            <details className="py-4"><summary className="eyebrow cursor-pointer">Ordering & delivery</summary><p className="mt-3 text-mute">Place your order here, confirm it on WhatsApp and pay once our team shares the details. <Link to="/shipping-policy" className="link">Shipping policy</Link></p></details>
          </div>
        </div>
      </div>
      {p.related.length > 0 && <section className="wrap py-24"><h2 className="title mb-10">You may also like</h2><ProductGrid products={p.related} /></section>}
    </>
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
