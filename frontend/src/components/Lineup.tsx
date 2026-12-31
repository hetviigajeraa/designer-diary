import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { SHOWCASE, type Garment as Piece } from '../lib/garments';
import { Garment, usePieces } from './Garment';
import { Price } from './ProductCard';

const LAST = SHOWCASE.length - 1;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => v * v * (3 - 2 * v);
const span = (v: number, from: number, to: number) => ease(clamp((v - from) / (to - from)));

/**
 * One piece in the line. `t` is where the scroll is relative to it: at 0 it is centre stage.
 * Before that it waits on the right as a pale shape, slides in, then fills with colour.
 */
function Slide({ g, i, at, height, away }: { g: Piece; i: number; at: MotionValue<number>; height: number; away: number }) {
  const t = useTransform(at, (v) => v - i);
  const x = useTransform(t, (v) => away * (1 - span(v, -0.6, -0.2)));
  const shape = useTransform(t, (v) => (v < 0 ? span(v, -1.02, -0.8) : 1 - span(v, 0.68, 0.86)));
  const colour = useTransform(t, (v) => (v < 0.5 ? span(v, -0.24, -0.06) : 1 - span(v, 0.68, 0.86)));
  const first = i === 0;
  return (
    <motion.div className="absolute left-1/2 top-1/2" style={{ x: first ? 0 : x, zIndex: i }}>
      <div className="relative -translate-x-1/2 -translate-y-1/2">
        {!first && <motion.div style={{ opacity: shape }}><Garment g={g} tall={height} silhouette /></motion.div>}
        <motion.div className={first ? '' : 'absolute inset-0'} style={{ opacity: colour }}><Garment g={g} tall={height} /></motion.div>
      </div>
    </motion.div>
  );
}

export function Lineup() {
  const ref = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const piece = usePieces();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [now, setNow] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const at = useTransform(scrollYProgress, (v) => v * LAST);
  useMotionValueEvent(at, 'change', (v) => setNow(Math.min(LAST, Math.max(0, Math.floor(v + 0.2)))));

  useLayoutEffect(() => {
    const el = stage.current!;
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const narrow = size.w < 768;
  const height = narrow ? Math.min(size.h * 0.56, size.w * 1.25) : size.h * 0.74;
  const info = piece(SHOWCASE[now]!);

  return (
    <section ref={ref} className="relative bg-studio" style={{ height: `${100 + LAST * 95}svh` }} aria-label="One piece at a time">
      <div ref={stage} className="sticky top-0 h-[100svh] overflow-hidden">
        <div className={`absolute inset-x-0 ${narrow ? 'top-[14%] h-[60%]' : 'inset-y-0 top-[7%]'}`}>
          {size.w > 0 && SHOWCASE.map((g, i) => <Slide key={g.key} g={g} i={i} at={at} height={height} away={size.w * (narrow ? 0.62 : 0.31)} />)}
        </div>

        <div className="absolute inset-x-5 bottom-24 z-20 md:inset-x-auto md:bottom-auto md:left-10 md:top-1/2 md:w-60 md:-translate-y-1/2">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={now} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.22 }}>
              <h2 className="text-2xl leading-tight md:text-[28px]">{info.name}</h2>
              {info.product && <Price price={info.product.price} sale={info.product.sale_price} className="mt-3 block text-sm" />}
              <Link to={info.to} className="link mt-4 inline-block text-xs">{info.product ? 'View product' : 'Shop this style'}</Link>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="absolute inset-x-5 bottom-8 z-20 flex items-center justify-between text-xs md:inset-x-10">
          <div className="flex items-center gap-3 tabular-nums text-mute">
            <span>{now + 1} of {SHOWCASE.length}</span>
            <span className="relative h-px w-20 bg-ink/15"><motion.span className="absolute inset-0 origin-left bg-ink" style={{ scaleX: scrollYProgress }} /></span>
          </div>
          <Link to="/shop" className="link">View all</Link>
        </div>
      </div>
    </section>
  );
}
