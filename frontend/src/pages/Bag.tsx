import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { useSeo } from '../lib/seo';
import type { ProductSummary } from '../lib/types';
import { useStore } from '../context/Store';
import { CartLines, Totals } from '../components/CartDrawer';
import { ProductGrid } from '../components/ProductCard';
import { Empty, PageHead } from '../components/ui';

export function Cart() {
  const { items, quote, cartError, refreshCart } = useStore();
  useSeo({ title: 'Shopping Bag', noindex: true });
  return (
    <>
      <PageHead title="Shopping bag" />
      <div className="wrap pb-24">
        {!items.length ? <Empty title="Your bag is empty" to="/shop" action="Start shopping" /> : (
          <div className="grid gap-10 lg:grid-cols-[1fr_400px]">
            <CartLines />
            <aside className="card h-fit space-y-5 lg:sticky lg:top-32">
              <h2 className="text-xl font-medium">Order summary</h2>
              {cartError && <p role="alert" className="text-sm text-alert">{cartError} <button type="button" className="link" onClick={() => void refreshCart()}>Retry</button></p>}
              <Totals />
              {quote?.valid ? <Link to="/checkout" className="btn-dark w-full">Checkout</Link> : <button className="btn-dark w-full" disabled>Resolve bag issues to continue</button>}
              <Link to="/shop" className="link block text-center text-sm">Continue shopping</Link>
            </aside>
          </div>
        )}
      </div>
    </>
  );
}

export function Wishlist({ embedded }: { embedded?: boolean }) {
  const { wishlist } = useStore();
  const key = wishlist.join(',');
  const { data, loading, error, reload } = useAsync(() => (key ? api<ProductSummary[]>(`/products/by-ids?ids=${key}`) : Promise.resolve([])), [key]);
  useSeo({ title: 'Wishlist', noindex: true });
  const products = data?.filter((p) => wishlist.includes(p.id));
  const body = error ? <Empty title="Couldn’t load your wishlist" text={error} action="Retry" onAction={() => void reload()} />
    : !wishlist.length || (products && !loading && !products.length) ? <Empty title="No saved pieces yet" text="Tap the heart on anything you love." to="/shop" action="Browse" />
    : <ProductGrid products={products} loading={loading} />;
  if (embedded) return <><h2 className="mb-6 text-2xl font-medium">Wishlist</h2>{body}</>;
  return <><PageHead eyebrow="Saved for later" title="Wishlist" /><div className="wrap pb-24">{body}</div></>;
}
