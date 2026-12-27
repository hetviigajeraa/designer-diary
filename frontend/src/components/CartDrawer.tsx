import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { inr } from '../lib/format';
import { useStore } from '../context/Store';
import { useScrollLock } from './Motion';
import { Empty, Quantity } from './ui';

export function CartLines() {
  const { items, quote, setQuantity, busy } = useStore();
  return (
    <ul className="divide-y divide-line">
      <AnimatePresence initial={false}>
        {items.map((item) => {
          const l = quote?.lines.find((x) => x.variantId === item.variantId);
          return (
            <motion.li key={item.variantId} layout exit={{ opacity: 0, x: 40 }} className="flex gap-4 py-5">
              <div className="h-28 w-22 shrink-0 overflow-hidden rounded-lg bg-cream">{l?.image && <img src={l.image} alt="" className="h-full w-full object-cover" />}</div>
              <div className="min-w-0 flex-1 text-sm">
                {!l ? <div className="skeleton h-4 w-2/3" /> : l.available ? <Link to={`/product/${l.slug}`} className="font-medium hover:text-rouge">{l.name}</Link> : <span className="font-medium">Unavailable item</span>}
                {l?.variant && <p className="text-mute">{l.variant}</p>}
                {l?.unitPrice !== undefined && <p className="mt-1 tabular-nums">{inr(l.unitPrice)}{l.listPrice! > l.unitPrice && <s className="ml-2 text-mute">{inr(l.listPrice!)}</s>}</p>}
                {l?.issue && <p role="alert" className="mt-1 text-alert">{l.issue}</p>}
                <div className="mt-3 flex items-center justify-between gap-2">
                  {l?.available && !!l.stock ? <Quantity value={item.quantity} max={Math.max(l.stock, 1)} disabled={busy} onChange={(n) => void setQuantity(item.variantId, n)} /> : <span />}
                  {l?.available && !!l.stock && l.stock < item.quantity && <button type="button" className="link text-xs" onClick={() => void setQuantity(item.variantId, l.stock!)}>Set to {l.stock}</button>}
                  <button type="button" className="link text-xs text-mute" disabled={busy} onClick={() => void setQuantity(item.variantId, 0)}>Remove</button>
                </div>
              </div>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ul>
  );
}

export function Totals() {
  const { quote, settings } = useStore();
  if (!quote) return <div className="skeleton h-28" />;
  const away = settings?.freeShippingThreshold != null ? settings.freeShippingThreshold - (quote.subtotal - quote.discount) : 0;
  return (
    <dl className="space-y-2 text-sm tabular-nums">
      <Row k="Subtotal" v={inr(quote.subtotal)} />
      {quote.discount > 0 && <Row k="Discount" v={`−${inr(quote.discount)}`} />}
      <Row k="Shipping" v={quote.shipping ? inr(quote.shipping) : 'Free'} />
      <div className="flex justify-between border-t border-line pt-3 text-lg font-medium"><dt>Total</dt><dd>{inr(quote.total)}</dd></div>
      {away > 0 && quote.shipping > 0 && <p className="text-xs text-mute">Add {inr(away)} more for free shipping.</p>}
    </dl>
  );
}
export const Row = ({ k, v }: { k: string; v: string }) => <div className="flex justify-between"><dt className="text-mute">{k}</dt><dd>{v}</dd></div>;

export function CartDrawer() {
  const { drawer, setDrawer, items, count, quote, cartError, refreshCart } = useStore();
  const { pathname } = useLocation();
  useScrollLock(drawer);
  useEffect(() => setDrawer(false), [pathname, setDrawer]);
  useEffect(() => {
    if (!drawer) return;
    void refreshCart();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [drawer, refreshCart, setDrawer]);

  return (
    <AnimatePresence>
      {drawer && (
        <div className="fixed inset-0 z-[70]">
          <motion.button type="button" aria-label="Close bag" className="absolute inset-0 w-full bg-ink/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
          <motion.aside role="dialog" aria-modal="true" aria-label="Shopping bag" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-paper">
            <div className="flex items-center justify-between border-b border-line px-6 py-5">
              <h2 className="font-serif text-2xl italic">Your bag ({count})</h2>
              <button type="button" autoFocus onClick={() => setDrawer(false)} className="eyebrow">Close</button>
            </div>
            <div className="flex-1 overflow-y-auto px-6" data-lenis-prevent>
              {items.length ? <CartLines /> : <Empty title="Nothing here yet" text="Your next favourite is a page away." to="/shop" action="Start shopping" />}
            </div>
            {items.length > 0 && (
              <div className="space-y-4 border-t border-line p-6">
                {cartError && <p role="alert" className="text-sm text-alert">{cartError}</p>}
                <Totals />
                {quote?.valid ? <Link to="/checkout" className="btn-dark w-full">Checkout</Link> : <button className="btn-dark w-full" disabled>Checkout</button>}
                <Link to="/cart" className="link block text-center text-sm">View bag</Link>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
