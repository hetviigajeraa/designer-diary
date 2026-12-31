import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from 'framer-motion';
import { GARMENTS, type Garment as Piece } from '../lib/garments';
import { TurningGarment, measure, usePieces } from './Garment';
import { Price } from './ProductCard';

/** Turns between side-on and facing you, swaying from its hook. No two hang at quite the same angle. */
function Hanging({ g, i, tall, open, still }: { g: Piece; i: number; tall: number; open: boolean; still: boolean }) {
  const rest = 84 + ((i * 5) % 7) * 2;
  const turn = useMotionValue(rest);
  useEffect(() => {
    const to = open ? 0 : rest;
    if (still) { turn.set(to); return; }
    const run = animate(turn, to, { type: 'spring', stiffness: 130, damping: 17, mass: 0.9 });
    return () => run.stop();
  }, [open, rest, still, turn]);
  return (
    <motion.div style={{ transformOrigin: '50% 12px' }} animate={{ rotate: open && !still ? [0, -2.6, 1.7, -0.8, 0] : 0 }} transition={{ duration: open ? 1.3 : 0.3, ease: 'easeOut' }}>
      <TurningGarment g={g} tall={tall} turn={turn} />
    </motion.div>
  );
}

/** Clothes hang side-on. The one under the pointer turns to face you and its neighbours make room. */
export function Rail() {
  const box = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const piece = usePieces();
  const still = !!useReducedMotion();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [active, setActive] = useState<number | null>(null);
  const [entered, setEntered] = useState(false);
  const pressed = useRef<number | null>(null);

  useLayoutEffect(() => {
    const el = box.current!;
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    const t = setTimeout(() => setEntered(true), 1500);
    return () => { watch.disconnect(); clearTimeout(t); };
  }, []);

  const n = GARMENTS.length;
  const { w, h } = size;
  // The longest piece: limited by the height available and, on phones, by the width
  const tall = Math.min(h - 64, w * (w < 640 ? 0.92 : 0.44));
  const inset = w < 640 ? 0.09 : 0.12;
  const gap = (w * (1 - inset * 2)) / (n - 1);
  const base = (i: number) => w * inset + i * gap;
  const push = Math.min(tall * 0.27, w * 0.15);
  /** Neighbours of the open piece slide away, less and less with distance. */
  const place = (i: number, open: number | null) => {
    if (open === null) return base(i);
    // An end piece also steps inwards, so it is never cut off by the edge of the screen
    const half = measure(GARMENTS[open]!, tall).width / 2;
    const step = Math.min(w - half, Math.max(half, base(open))) - base(open);
    if (i === open) return base(i) + step;
    const d = i - open;
    const x = base(i) + (Math.sign(d) * push + (Math.sign(step) === Math.sign(d) ? step : 0)) * 0.62 ** (Math.abs(d) - 1);
    // Side-on pieces are about a quarter as wide as the longest piece is tall
    return Math.min(w - tall * 0.13, Math.max(tall * 0.13, x));
  };

  const pick = (e: PointerEvent) => {
    const x = e.clientX - box.current!.getBoundingClientRect().left;
    let best = 0, score = Infinity;
    for (let i = 0; i < n; i++) {
      // The open piece is wider, so it holds the pointer for longer
      const reach = i === active ? Math.max(0, Math.abs(x - place(i, active)) - push * 0.6) : Math.abs(x - place(i, active));
      if (reach < score) { score = reach; best = i; }
    }
    setActive(best);
    return best;
  };

  return (
    <section className="relative flex h-[76svh] min-h-[540px] md:h-[100svh] md:min-h-[560px] flex-col overflow-hidden bg-studio pt-28 md:pt-32" aria-label="The rail">
      <h1 className="sr-only">Designer Diary: unisex hoodies, jackets, tees, shirts, totes and accessories</h1>
      <div className="mx-auto w-full max-w-[1240px] flex-1 px-4 md:px-10">
        <div ref={box} className="relative h-full max-h-[640px] cursor-pointer touch-pan-y select-none"
          onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) pick(e); }}
          onPointerDown={(e) => { const before = active; const now = pick(e); pressed.current = e.pointerType === 'mouse' || before === now ? now : null; }}
          onPointerLeave={(e) => { if (e.pointerType === 'mouse') setActive(null); }}
          // On touch the first tap turns a piece around and the second opens it
          onClick={(e) => { if (e.target instanceof Element && e.target.closest('a')) return; if (pressed.current !== null) navigate(piece(GARMENTS[pressed.current]!).to); }}>

          {/* The rail itself */}
          <motion.div className="absolute inset-x-0 top-[26px] h-[7px] origin-left rounded-full bg-linear-to-b from-[#f7f7f7] via-[#b9babd] to-[#85878b] shadow-[0_5px_8px_-3px_rgb(0_0_0/0.25)]"
            initial={still ? false : { scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
          {['left-0', 'right-0'].map((side) => <span key={side} className={`absolute top-[17px] h-[25px] w-[7px] rounded-[3px] bg-linear-to-r from-[#8b8d91] via-[#e9e9ea] to-[#8b8d91] ${side}`} />)}

          {w > 0 && GARMENTS.map((g, i) => {
            const open = active === i;
            const { width } = measure(g, tall);
            const info = piece(g);
            const x = place(i, active) - width / 2;
            return (
              <motion.div key={g.key} className="pointer-events-none absolute left-0 top-[14px]" style={{ zIndex: open ? 30 : i }}
                initial={still ? false : { x: w + 80 }} animate={{ x }}
                transition={entered || still ? { type: 'spring', stiffness: 170, damping: 24 } : { duration: 1.1, delay: 0.25 + i * 0.06, ease: [0.22, 1, 0.36, 1] }}>
                <Hanging g={g} i={i} tall={tall} open={open} still={still} />
                <AnimatePresence>
                  {open && (
                    <motion.p key="name" className="absolute left-1/2 top-full mt-4 w-max max-w-[60vw] text-center text-xs md:text-[13px]" style={{ x: '-50%' }}
                      initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                      {info.name}{info.product && <Price price={info.product.price} sale={info.product.sale_price} className="ml-2" />}
                    </motion.p>
                  )}
                </AnimatePresence>
                {/* Keyboard and screen reader route to the same thing the pointer does */}
                <Link to={info.to} aria-label={info.name} onFocus={() => setActive(i)} onBlur={() => setActive(null)} className="absolute inset-0 rounded-lg" />
              </motion.div>
            );
          })}
        </div>
      </div>
      <p className={`pb-8 text-center text-xs text-mute transition-opacity duration-300 ${active === null ? '' : 'opacity-0'}`}>
        <span className="[@media(hover:none)]:hidden">Move along the rail</span><span className="hidden [@media(hover:none)]:inline">Slide along the rail, tap twice to open</span>
      </p>
    </section>
  );
}
