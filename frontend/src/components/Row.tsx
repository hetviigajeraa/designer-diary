import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { MEDIA } from '../lib/media';
import type { ProductSummary } from '../lib/types';
import { ProductCard } from './ProductCard';

/** A row that scrolls sideways: drag it, swipe it, or use the arrows. */
export function Strip({ title, to, children, className = '' }: { title: string; to?: string; children: ReactNode; className?: string }) {
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef({ on: false, x: 0, left: 0, moved: false });
  const [ends, setEnds] = useState({ start: true, end: false });

  const check = useCallback(() => {
    const el = track.current;
    if (el) setEnds({ start: el.scrollLeft < 8, end: el.scrollLeft > el.scrollWidth - el.clientWidth - 8 });
  }, []);
  useEffect(() => {
    check();
    const watch = new ResizeObserver(check);
    watch.observe(track.current!);
    return () => watch.disconnect();
  }, [check, children]);

  const go = (dir: number) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.7, behavior: 'smooth' });
  const down = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag.current = { on: true, x: e.clientX, left: track.current!.scrollLeft, moved: false };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d.on) return;
    if (!e.buttons) { d.on = false; return; }
    if (Math.abs(e.clientX - d.x) > 5) d.moved = true;
    if (d.moved) track.current!.scrollLeft = d.left - (e.clientX - d.x);
  };

  return (
    <section className={`py-12 md:py-16 ${className}`} aria-label={title}>
      <div className="mb-6 flex items-end justify-between gap-4 px-5 md:px-10">
        <h2 className="text-2xl md:text-[28px]">{title}</h2>
        <div className="flex items-center gap-5">
          {to && <Link to={to} className="link text-xs">View all</Link>}
          <div className="hidden gap-1 md:flex">
            {([[-1, 'Previous', ends.start, 'M15 5l-7 7 7 7'], [1, 'Next', ends.end, 'M9 5l7 7-7 7']] as const).map(([dir, label, off, d]) => (
              <button key={label} type="button" aria-label={`${label}: ${title}`} disabled={off} onClick={() => go(dir)} className="flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-ink hover:text-paper disabled:pointer-events-none disabled:opacity-25">
                <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="1.5" aria-hidden><path d={d} /></svg>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div ref={track} onScroll={check} onPointerDown={down} onPointerMove={move} onPointerUp={() => { drag.current.on = false; }}
        onDragStart={(e) => e.preventDefault()}
        // A drag that ends on a product should not open it
        onClickCapture={(e) => { if (drag.current.moved) { e.preventDefault(); e.stopPropagation(); drag.current.moved = false; } }}
        className="no-bar flex gap-3 overflow-x-auto px-5 md:cursor-grab md:gap-4 md:px-10 md:active:cursor-grabbing">
        {children}
      </div>
    </section>
  );
}

export function ProductRow({ title, to, query }: { title: string; to: string; query: string }) {
  const { data, loading, error, reload } = useAsync(
    () => api<{ items: ProductSummary[] }>(`/products?${query}&limit=10`).then((r) => r.items), [query]);
  if (data && !data.length) return null;
  const cell = 'w-[62vw] shrink-0 sm:w-[38vw] lg:w-[23vw] xl:w-[21vw]';
  return (
    <Strip title={title} to={to}>
      {error && <p className="text-sm text-mute">{error} <button type="button" className="link" onClick={() => void reload()}>Retry</button></p>}
      {loading && !data && Array.from({ length: 5 }, (_, i) => <div key={i} className={`skeleton aspect-[4/5] ${cell}`} />)}
      {data?.map((p) => <div key={p.id} className={cell}><ProductCard product={p} /></div>)}
    </Strip>
  );
}

/** Lookbook: photos of different widths, alternately raised and lowered. */
export function Lookbook() {
  const widths = ['w-[58vw] md:w-[23vw]', 'w-[44vw] md:w-[17vw]', 'w-[66vw] md:w-[26vw]', 'w-[46vw] md:w-[18vw]'];
  return (
    <Strip title="Off the rack" className="pb-20 md:pb-28">
      {MEDIA.lookbook.map((src, i) => (
        <div key={src} className={`shrink-0 ${widths[i % 4]} ${i % 2 ? 'pt-8 md:pt-12' : 'pb-8 md:pb-12'}`}>
          <img src={src} alt="" loading="lazy" draggable={false} className="h-[56vw] w-full rounded-xl object-cover md:h-[27vw]" />
        </div>
      ))}
    </Strip>
  );
}
