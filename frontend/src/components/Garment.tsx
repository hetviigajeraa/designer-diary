import { motion, useTransform, type MotionValue } from 'framer-motion';
import { api } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { GARMENTS, type Garment as Piece, type View } from '../lib/garments';
import type { ProductSummary } from '../lib/types';

const TALLEST = Math.max(...GARMENTS.map((g) => g.front.h));

/** Pixel size of a garment when the longest piece is `tall`, with the hook centred so it turns around its own hanger. */
export function measure(g: Piece, tall: number) {
  const scale = tall / TALLEST;
  const half = Math.max(g.front.hook, g.front.w - g.front.hook) * scale;
  return { scale, width: half * 2, height: g.front.h * scale };
}

function Photo({ view, scale, middle, flat }: { view: View; scale: number; middle: number; flat?: boolean }) {
  return (
    <img src={view.src} alt="" draggable={false} className="absolute top-0 max-w-none"
      style={{ left: middle - view.hook * scale, width: view.w * scale, height: view.h * scale, filter: flat ? 'brightness(0) invert(0.84)' : undefined }} />
  );
}

/** The front of a garment. `silhouette` draws only its flat shape. */
export function Garment({ g, tall, silhouette }: { g: Piece; tall: number; silhouette?: boolean }) {
  const { scale, width, height } = measure(g, tall);
  return <div className="relative" style={{ width, height }} aria-hidden><Photo view={g.front} scale={scale} middle={width / 2} flat={silhouette} /></div>;
}

/** A garment on the rail. At `turn` 90 it hangs side-on and at 0 it faces you; the two photos swap over partway. */
export function TurningGarment({ g, tall, turn }: { g: Piece; tall: number; turn: MotionValue<number> }) {
  const { scale, width, height } = measure(g, tall);
  const front = useTransform(turn, (d) => -d);
  const side = useTransform(turn, (d) => 90 - d);
  const frontShown = useTransform(turn, [52, 66], [1, 0]);
  const sideShown = useTransform(turn, [42, 58], [0, 1]);
  return (
    <div className="relative" style={{ width, height, perspective: 1100 }} aria-hidden>
      <motion.div className="absolute inset-0" style={{ rotateY: front, opacity: frontShown }}><Photo view={g.front} scale={scale} middle={width / 2} /></motion.div>
      <motion.div className="absolute inset-0" style={{ rotateY: side, opacity: sideShown }}><Photo view={g.side} scale={scale} middle={width / 2} /></motion.div>
    </div>
  );
}

/** Whether an image is one of the hanging cut-outs, rather than a photo that fills its frame. */
export const isCutOut = (url: string | null | undefined) => !!url?.startsWith('/rail/');

/** A hanging product filling its frame. `turned` swings it round from the first image to the second. */
export function CutOut({ front, side, alt, turned, className = '' }: { front: string; side?: string | null; alt: string; turned?: boolean; className?: string }) {
  const away = !!side && !!turned;
  const img = 'absolute inset-0 h-full w-full object-contain transition-[transform,opacity] ease-out';
  return (
    <div className={`relative ${className}`} style={{ perspective: 1100 }}>
      <img src={front} alt={alt} draggable={false} decoding="async" className={`${img} duration-500`} style={{ transform: away ? 'rotateY(-62deg)' : 'none', opacity: away ? 0 : 1 }} />
      {side && <img src={side} alt="" draggable={false} decoding="async" className={`${img} duration-500`} style={{ transform: away ? 'none' : 'rotateY(62deg)', opacity: away ? 1 : 0 }} />}
    </div>
  );
}

/** Prices for the homepage pieces, from the shop product each one belongs to. */
export function usePieces() {
  const { data } = useAsync(async () => (await api<{ items: ProductSummary[] }>('/products?limit=48')).items, []);
  return (g: Piece) => ({ name: g.name, to: g.to, product: data?.find((p) => p.slug === g.slug) });
}
