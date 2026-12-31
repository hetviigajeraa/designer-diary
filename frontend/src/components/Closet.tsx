import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, animate, motion, useInView, useMotionValue, useReducedMotion } from 'framer-motion';
import { GARMENTS, WARDROBE, type Garment as Piece } from '../lib/garments';
import { TurningGarment, usePieces } from './Garment';
import { COLLECTIONS } from './Header';
import { Price } from './ProductCard';

/** How each piece is shown on the colour stage: its style, colour name, swatch, and the wall behind it. */
const LOOKS: { style: string; key: string; colour: string; swatch: string; wall: string; dark?: boolean }[] = [
  { style: 'Hoodie', key: 'hoodie-lilac', colour: 'Lilac', swatch: '#c3addf', wall: '#3d0a70', dark: true },
  { style: 'Hoodie', key: 'hoodie-violet', colour: 'Violet', swatch: '#6a3bb0', wall: '#d8c6f2' },
  { style: 'Hoodie', key: 'hoodie-mauve', colour: 'Mauve', swatch: '#a27a9f', wall: '#ecdcee' },
  { style: 'Bomber', key: 'bomber-orchid', colour: 'Orchid', swatch: '#a45bc0', wall: '#2b0a45', dark: true },
  { style: 'Bomber', key: 'bomber-aubergine', colour: 'Aubergine', swatch: '#2f1254', wall: '#bda2e6' },
  { style: 'Tee', key: 'tee-dd-plum', colour: 'Plum', swatch: '#4a1c56', wall: '#d3b9ea' },
  { style: 'Tee', key: 'tee-dd-stripe', colour: 'Stripe', swatch: 'repeating-linear-gradient(#5b2a9d 0 5px, #e9dcf8 5px 10px)', wall: '#52008f', dark: true },
  { style: 'Tee', key: 'tee-dd-lavender', colour: 'Lavender', swatch: '#b7a2e0', wall: '#31045c', dark: true },
];
const STYLES = [...new Set(LOOKS.map((l) => l.style))];
const find = (key: string) => GARMENTS.find((g) => g.key === key)!;

function useSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current!;
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, [ref]);
  return size;
}

/** Choose a style and a shade: the piece turns away, comes back changed, and the whole wall changes with it. */
export function ColourStage() {
  const stage = useRef<HTMLDivElement>(null);
  const { w, h } = useSize(stage);
  const still = !!useReducedMotion();
  const piece = usePieces();
  const [look, setLook] = useState(LOOKS[0]!);
  const [hung, setHung] = useState(LOOKS[0]!); // what is on the hanger; trails `look` by half a turn
  const turn = useMotionValue(0);

  useEffect(() => {
    if (look === hung) return;
    if (still) { setHung(look); return; }
    const out = animate(turn, 90, { duration: 0.26, ease: 'easeIn', onComplete: () => setHung(look) });
    return () => out.stop();
  }, [look, hung, still, turn]);
  useEffect(() => {
    const back = animate(turn, 0, still ? { duration: 0 } : { type: 'spring', stiffness: 120, damping: 15 });
    return () => back.stop();
  }, [hung, still, turn]);

  const info = piece(find(look.key));
  const tall = Math.min(h * 0.96, w * (w < 768 ? 0.98 : 0.5));
  return (
    <section aria-label="Pick your purple" className={`relative flex h-[100svh] min-h-[620px] flex-col overflow-hidden px-5 pb-8 pt-28 transition-colors duration-700 md:px-10 md:pb-10 md:pt-32 ${look.dark ? 'text-paper' : 'text-ink'}`} style={{ backgroundColor: look.wall }}>
      <AnimatePresence initial={false}>
        <motion.span key={look.colour} aria-hidden className="pointer-events-none absolute inset-x-0 top-[63%] text-center text-[20vw] md:top-1/2 md:text-[19vw] font-semibold leading-none tracking-[-0.06em]"
          initial={{ opacity: 0, y: '-30%' }} animate={{ opacity: 0.13, y: '-50%' }} exit={{ opacity: 0, y: '-70%' }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
          {look.colour}
        </motion.span>
      </AnimatePresence>

      <div ref={stage} className="relative min-h-0 flex-1">
        {h > 0 && <div className="absolute left-1/2 top-0 -translate-x-1/2"><TurningGarment g={find(hung.key)} tall={tall} turn={turn} /></div>}
      </div>

      <div className="relative z-10 mt-5 flex flex-col gap-5 md:absolute md:inset-x-10 md:bottom-10 md:mt-0 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="text-sm md:mb-4">Pick your purple</h2>
          <div className="mt-2 flex gap-5 md:mt-0 md:flex-col md:gap-1" role="group" aria-label="Style">
            {STYLES.map((s) => (
              <button key={s} type="button" aria-pressed={look.style === s} onClick={() => { if (look.style !== s) setLook(LOOKS.find((l) => l.style === s)!); }}
                className={`min-h-11 text-left text-3xl leading-none tracking-[-0.04em] outline-current transition-opacity duration-300 md:text-6xl ${look.style === s ? '' : 'opacity-45 hover:opacity-100'}`}>{s}</button>
            ))}
          </div>
        </div>
        <div className="md:w-72 md:text-right">
          <div className="flex gap-3 md:justify-end" role="group" aria-label="Colour">
            {LOOKS.filter((l) => l.style === look.style).map((l) => (
              <button key={l.key} type="button" aria-label={l.colour} aria-pressed={l === look} onClick={() => setLook(l)}
                className={`h-11 w-11 rounded-full border-2 outline-current transition duration-300 ${l === look ? 'scale-100 border-current' : 'scale-80 border-current/35 hover:scale-95'}`} style={{ background: l.swatch, backgroundClip: 'padding-box' }} />
            ))}
          </div>
          <p className="mt-4 text-sm" aria-live="polite">{info.name}{info.product && <Price price={info.product.price} sale={info.product.sale_price} className="ml-2" />}</p>
          <Link to={info.to} className="mt-2 inline-block text-sm underline underline-offset-4 outline-current">{info.product ? 'View product' : 'Shop this style'}</Link>
        </div>
      </div>
    </section>
  );
}

/** One tile: the piece turns to face you as it arrives, and side-on again under the pointer. */
function Tile({ g, i, width, info }: { g: Piece; i: number; width: number; info: ReturnType<ReturnType<typeof usePieces>> }) {
  const ref = useRef<HTMLLIElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.35 });
  const still = !!useReducedMotion();
  const [over, setOver] = useState(false);
  const turn = useMotionValue(90);
  useEffect(() => {
    const to = seen && !over ? 0 : 90;
    if (still) { turn.set(over ? 90 : 0); return; }
    const run = animate(turn, to, { type: 'spring', stiffness: 110, damping: 16, delay: seen && !over ? (i % 4) * 0.05 : 0 });
    return () => run.stop();
  }, [seen, over, still, turn, i]);
  return (
    <li ref={ref}>
      <Link to={info.to} className="block" onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOver(true); }} onPointerLeave={() => setOver(false)}>
        <div className={`flex aspect-[4/5] items-center justify-center overflow-hidden rounded-xl transition-colors duration-500 ${over ? 'bg-[#cdb6ee]' : 'bg-[#e8dff4]'}`}>
          {width > 0 && <TurningGarment g={g} tall={width * 1.06} turn={turn} />}
        </div>
        <p className="mt-3 text-[13px] leading-snug">{info.name}</p>
        {info.product && <Price price={info.product.price} sale={info.product.sale_price} className="mt-1 block text-[13px]" />}
      </Link>
    </li>
  );
}

export function FullRail() {
  const grid = useRef<HTMLUListElement>(null);
  const { w } = useSize(grid);
  const piece = usePieces();
  const wide = w >= 700;
  const width = wide ? (w - 16 * 3) / 4 : (w - 12) / 2;
  return (
    <section aria-label="The full rail" className="px-5 pb-16 pt-20 md:px-10 md:pb-24 md:pt-28">
      <div className="mb-8 flex items-end justify-between gap-4 md:mb-10">
        <h2 className="text-3xl md:text-5xl">The full rail</h2>
        <Link to="/shop" className="link text-sm">View all</Link>
      </div>
      <ul ref={grid} className="grid gap-x-3 gap-y-8 md:gap-x-4 md:gap-y-10" style={{ gridTemplateColumns: `repeat(${wide ? 4 : 2}, minmax(0, 1fr))`, columnGap: wide ? 16 : 12 }}>
        {WARDROBE.map((g, i) => <Tile key={g.key} g={g} i={i} width={width} info={piece(g)} />)}
      </ul>
    </section>
  );
}

/** Every collection, as large as the page allows. */
export function Collections() {
  return (
    <nav aria-label="Collections">
      <ul>
        {[['New arrivals', '/new-arrivals'] as const, ...COLLECTIONS].map(([name, to]) => (
          <li key={to} className="border-t border-ink/15">
            <Link to={to} className="group flex items-center justify-between px-5 py-4 transition-colors duration-300 hover:bg-wine hover:text-paper md:px-10 md:py-5">
              <span className="text-4xl tracking-[-0.045em] transition-transform duration-500 ease-out group-hover:translate-x-4 md:text-7xl">{name}</span>
              <svg viewBox="0 0 24 24" className="h-6 w-6 fill-none stroke-current md:h-10 md:w-10" strokeWidth="1.2" aria-hidden><path d="M4 12h16M14 6l6 6-6 6" /></svg>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
