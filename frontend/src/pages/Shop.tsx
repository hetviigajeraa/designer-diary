import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api, message } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { useSeo } from '../lib/seo';
import { inr } from '../lib/format';
import type { ProductSummary } from '../lib/types';
import { useStore } from '../context/Store';
import { useToast } from '../context/Toast';
import { ProductGrid } from '../components/ProductCard';
import { Empty } from '../components/ui';

type Page = { items: ProductSummary[]; total: number };
type Facets = { sizes: string[]; colors: string[]; minPrice: number; maxPrice: number };
const LIMIT = 12;

export function Shop({ title, flag, search }: { title?: string; flag?: 'new'; search?: boolean }) {
  const { category } = useParams();
  const { categories } = useStore();
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const info = categories.find((c) => c.slug === category);
  const q = params.get('q') ?? '';
  const heading = search ? (q ? `“${q}”` : 'Search') : title ?? info?.name ?? (category ?? '').split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState(q);
  const [pages, setPages] = useState(1);
  const [more, setMore] = useState<ProductSummary[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);

  const base = new URLSearchParams();
  if (category) base.set('category', category);
  if (flag) base.set('flag', flag);
  if (q) base.set('q', q);
  const filtered = new URLSearchParams(base);
  for (const key of ['size', 'color', 'minPrice', 'maxPrice', 'sort']) { const v = params.get(key); if (v) filtered.set(key, v); }
  const query = filtered.toString();

  const facets = useAsync(() => api<Facets>(`/products/facets?${base}`), [base.toString()]);
  const first = useAsync(() => api<Page>(`/products?${query}&limit=${LIMIT}`), [query]);
  useEffect(() => { setPages(1); setMore([]); }, [query]);
  useEffect(() => setTerm(q), [q]);

  useSeo({ title: search ? `Search ${q}`.trim() : heading, description: info?.description ?? `Shop ${heading} at Designer Diary. Prices in INR.`, noindex: search });

  const set = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };
  const toggle = (key: string, value: string) => {
    const list = params.get(key)?.split(',') ?? [];
    set(key, (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]).join(',') || null);
  };
  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const r = await api<Page>(`/products?${query}&limit=${LIMIT}&page=${pages + 1}`);
      setMore((m) => [...m, ...r.items]);
      setPages((p) => p + 1);
    } catch (e) { toast(message(e), true); }
    finally { setLoadingMore(false); }
  };

  const items = first.data ? [...first.data.items, ...more] : undefined;
  const active = ['size', 'color', 'minPrice', 'maxPrice'].filter((k) => params.get(k)).length;

  return (
    <div className="bg-studio">
      <header className="px-5 pt-36 md:px-10 md:pt-44">
        <h1 className="text-6xl leading-[0.9] tracking-[-0.055em] [overflow-wrap:anywhere] md:text-[11vw]">{heading}</h1>
        {info?.description && <p className="mt-5 max-w-md text-mute md:mt-7">{info.description}</p>}
        <nav aria-label="Collections" className="no-bar -mx-5 mt-10 flex gap-6 overflow-x-auto px-5 text-lg md:-mx-10 md:mt-14 md:gap-9 md:px-10 md:text-2xl">
          {[{ name: 'All', to: '/shop', on: !category && !flag && !search }, { name: 'New', to: '/new-arrivals', on: !!flag },
            ...categories.map((c) => ({ name: c.name, to: `/collections/${c.slug}`, on: c.slug === category }))].map((t) => (
            <Link key={t.to} to={t.to} aria-current={t.on ? 'page' : undefined}
              className={`shrink-0 border-b-2 pb-3 tracking-[-0.03em] transition-colors ${t.on ? 'border-rouge text-rouge' : 'border-transparent text-mute hover:text-ink'}`}>{t.name}</Link>
          ))}
        </nav>
      </header>
      <div className="px-5 pb-24 md:px-10 md:pb-32">
        {search && (
          <form role="search" className="my-8 flex max-w-xl gap-3" onSubmit={(e) => { e.preventDefault(); set('q', term.trim() || null); }}>
            <input className="input" value={term} maxLength={80} onChange={(e) => setTerm(e.target.value)} aria-label="Search products" placeholder="What are you looking for?" />
            <button className="btn-dark">Search</button>
          </form>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/15 py-4">
          <button type="button" className="chip" aria-expanded={open} onClick={() => setOpen(!open)}>Filters{active ? ` (${active})` : ''}</button>
          <span className="text-sm text-mute" aria-live="polite">{first.data ? `${first.data.total} pieces` : ''}</span>
          <label className="flex items-center gap-2 text-xs">Sort
            <select className="chip bg-transparent" value={params.get('sort') ?? 'newest'} onChange={(e) => set('sort', e.target.value === 'newest' ? null : e.target.value)}>
              <option value="newest">Newest</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option>
            </select>
          </label>
        </div>
        <AnimatePresence initial={false}>
          {open && facets.data && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="grid gap-8 border-b border-ink/15 pb-8 pt-2 md:grid-cols-3">
                {([['Size', 'size', facets.data.sizes], ['Colour', 'color', facets.data.colors]] as const).map(([name, key, values]) => values.length > 0 && (
                  <fieldset key={key}>
                    <legend className="mb-3 text-sm">{name}</legend>
                    <div className="flex flex-wrap gap-2">
                      {values.map((v) => { const on = params.get(key)?.split(',').includes(v); return <button key={v} type="button" aria-pressed={on} className={`chip ${on ? 'chip-on' : ''}`} onClick={() => toggle(key, v)}>{v}</button>; })}
                    </div>
                  </fieldset>
                ))}
                <form key={`${params.get('minPrice')}-${params.get('maxPrice')}`} onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget); const next = new URLSearchParams(params);
                  for (const k of ['minPrice', 'maxPrice']) { const v = String(f.get(k) ?? ''); if (v) next.set(k, v); else next.delete(k); }
                  setParams(next, { replace: true });
                }}>
                  <p className="mb-3 text-sm">Price ({inr(facets.data.minPrice)} – {inr(facets.data.maxPrice)})</p>
                  <div className="flex gap-2">
                    <input name="minPrice" type="number" min="0" className="input" placeholder="Min" aria-label="Minimum price" defaultValue={params.get('minPrice') ?? ''} />
                    <input name="maxPrice" type="number" min="0" className="input" placeholder="Max" aria-label="Maximum price" defaultValue={params.get('maxPrice') ?? ''} />
                    <button className="btn-dark btn-sm">Go</button>
                  </div>
                </form>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {active > 0 && <button type="button" className="link mt-3 text-sm" onClick={() => { const next = new URLSearchParams(); if (q) next.set('q', q); setParams(next, { replace: true }); }}>Clear filters</button>}

        <div className="mt-4">
          {first.error ? <Empty title="Couldn’t load products" text={first.error} action="Try again" onAction={() => void first.reload()} />
            : items && !items.length ? <Empty title="No pieces found" text="Try a different search or fewer filters." to="/shop" action="Shop all" />
            : <ProductGrid products={items} loading={first.loading} />}
        </div>
        {items && first.data && items.length < first.data.total && (
          <div className="mt-14 text-center">
            <p className="mb-4 text-xs text-mute">Showing {items.length} of {first.data.total}</p>
            <button type="button" className="btn-line" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? 'Loading…' : 'Load more'}</button>
          </div>
        )}
      </div>
    </div>
  );
}
