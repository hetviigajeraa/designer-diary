import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api, message } from '../lib/api';
import { inr } from '../lib/format';
import type { ProductDetail, ProductSummary, Variant } from '../lib/types';
import { useStore } from '../context/Store';
import { CutOut, isCutOut } from './Garment';
import { useToast } from '../context/Toast';

export function Heart({ productId, className = '' }: { productId: string; className?: string }) {
  const { wishlist, toggleWish } = useStore();
  const on = wishlist.includes(productId);
  return (
    <motion.button type="button" whileTap={{ scale: 0.75 }} aria-pressed={on} aria-label={on ? 'Remove from wishlist' : 'Save to wishlist'}
      onClick={() => void toggleWish(productId)} className={`flex h-10 w-10 items-center justify-center rounded-full bg-paper/90 text-ink backdrop-blur ${className}`}>
      <svg viewBox="0 0 24 24" className={`h-5 w-5 ${on ? 'fill-rouge stroke-rouge' : 'fill-none stroke-current'}`} strokeWidth="1.6"><path d="M12 20s-7.5-4.6-9-9.4C2 7.2 4.2 4.5 7.3 4.5c2 0 3.600 1.100 4.700 2.800 1.100-1.700 2.700-2.800 4.700-2.800 3.100 0 5.300 2.700 4.300 6.100C19.500 15.400 12 20 12 20Z" /></svg>
    </motion.button>
  );
}

export function Price({ price, sale, className = '' }: { price: number; sale: number | null; className?: string }) {
  return (
    <span className={`tabular-nums ${className}`}>
      <span className={sale !== null ? 'text-rouge' : ''}>{inr(sale ?? price)}</span>
      {sale !== null && <><s className="ml-2 text-mute">{inr(price)}</s><span className="sr-only"> sale price</span></>}
    </span>
  );
}

export function ProductCard({ product: p }: { product: ProductSummary }) {
  const { add, busy } = useStore();
  const toast = useToast();
  const [options, setOptions] = useState<Variant[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [over, setOver] = useState(false);
  const soldOut = p.total_stock <= 0;
  const hung = isCutOut(p.image_url);

  const quickAdd = async () => {
    if (options) return setOptions(null);
    setLoading(true);
    try {
      const detail = await api<ProductDetail>(`/products/${p.slug}`);
      if (detail.variants.length === 1) await add(detail.variants[0]!.id);
      else setOptions(detail.variants);
    } catch (e) { toast(message(e), true); }
    finally { setLoading(false); }
  };

  return (
    <article className="group relative" onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOver(true); }} onPointerLeave={() => setOver(false)}>
      <div className={`relative aspect-[4/5] overflow-hidden rounded-xl transition-colors duration-500 ${hung && over ? 'bg-[#cdb6ee]' : 'bg-[#e8dff4]'}`}>
        <Link to={`/product/${p.slug}`} aria-label={p.name} className="block h-full">
          {hung && <CutOut front={p.image_url!} side={p.hover_image_url} alt={p.name} turned={over} className="mx-[6%] mt-[7%] h-[82%]" />}
          {!hung && p.image_url && <img src={p.image_url} alt={p.name} loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />}
          {!hung && p.hover_image_url && <img src={p.hover_image_url} alt="" loading="lazy" decoding="async" className="absolute inset-0 hidden h-full w-full object-cover opacity-0 transition duration-700 group-hover:opacity-100 md:block" />}
        </Link>
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1">
          {soldOut ? <span className="eyebrow rounded-full bg-ink px-3 py-1 text-paper">Sold out</span>
            : p.sale_price !== null ? <span className="eyebrow rounded-full bg-wine px-3 py-1 text-paper">{Math.round((1 - p.sale_price / p.price) * 100)}% off</span>
            : p.is_new_arrival ? <span className="eyebrow rounded-full bg-paper px-3 py-1">New</span> : null}
        </div>
        <Heart productId={p.id} className="absolute right-3 top-3" />
        {!soldOut && (
          <div className="absolute inset-x-2 bottom-2 transition duration-300 md:translate-y-3 md:opacity-0 md:group-focus-within:translate-y-0 md:group-focus-within:opacity-100 md:group-hover:translate-y-0 md:group-hover:opacity-100">
            <AnimatePresence>
              {options && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mb-2 flex max-h-28 flex-wrap md:max-h-40 gap-1.5 overflow-auto rounded-xl bg-paper/95 p-3" data-lenis-prevent>
                  {options.map((v) => (
                    <button key={v.id} type="button" disabled={!v.stock || busy} onClick={async () => { if (await add(v.id)) setOptions(null); }}
                      className="chip px-3 py-1.5 disabled:line-through disabled:opacity-35">{[p.colors.length > 1 || !v.size ? v.color : null, v.size].filter(Boolean).join(' / ')}</button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
            <button type="button" onClick={() => void quickAdd()} disabled={loading || busy} aria-label={options ? 'Close options' : `Quick add ${p.name}`} className="btn-light btn-sm w-full max-md:ml-auto max-md:flex max-md:h-11 max-md:w-11 max-md:p-0">
              <span className="max-md:hidden">{loading ? 'Loading…' : options ? 'Close' : 'Quick add'}</span>
              <svg viewBox="0 0 24 24" className={`h-5 w-5 fill-none stroke-current transition-transform md:hidden ${options ? 'rotate-45' : ''} ${loading ? 'animate-pulse' : ''}`} strokeWidth="1.6" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
            </button>
          </div>
        )}
      </div>
      <div className="mt-3 space-y-1 text-[13px]">
        <h3 className="leading-snug tracking-normal"><Link to={`/product/${p.slug}`} className="hover:text-rouge">{p.name}</Link></h3>
        <Price price={p.price} sale={p.sale_price} />
      </div>
    </article>
  );
}

export function ProductGrid({ products, loading }: { products?: ProductSummary[]; loading?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-9 md:gap-x-5 lg:grid-cols-4">
      {loading && !products ? Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton aspect-[4/5]" />)
        : products?.map((p, i) => (
          <motion.div key={p.id} initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6, delay: (i % 4) * 0.08 }}>
            <ProductCard product={p} />
          </motion.div>
        ))}
    </div>
  );
}
