import { Link } from 'react-router-dom';
import { adminApi } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { inr } from '../lib/format';
import { Guard, Scroll, Title } from './shared';

interface Stats {
  total_orders: number; verified_revenue: number; pending_orders: number; unpaid_orders: number; completed_orders: number;
  total_customers: number; total_products: number;
  low_stock: { id: string; sku: string; stock: number; size: string | null; color: string | null; name: string; product_id: string }[];
}

export function Dashboard() {
  const { data: s, error, reload } = useAsync(() => adminApi<Stats>('/stats'), []);
  const cards: [string, string | number, string][] = s ? [
    ['Total orders', s.total_orders, '/admin/orders'], ['Verified revenue (paid)', inr(s.verified_revenue), '/admin/orders?payment=paid'],
    ['Pending orders', s.pending_orders, '/admin/orders?status=pending_confirmation'], ['Unpaid orders', s.unpaid_orders, '/admin/orders?payment=unpaid'],
    ['Completed orders', s.completed_orders, '/admin/orders?status=delivered'], ['Customers', s.total_customers, '/admin/customers'],
    ['Products', s.total_products, '/admin/products'], ['Low-stock variants', `${s.low_stock.length}${s.low_stock.length === 50 ? '+' : ''}`, '/admin/products'],
  ] : [];
  return (
    <>
      <Title actions={<button type="button" className="btn-line btn-sm" onClick={() => void reload()}>Refresh</button>}>Overview</Title>
      <Guard error={error} loading={!s} retry={reload}>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {cards.map(([name, value, to]) => <Link key={name} to={to} className="card hover:border-ink"><p className="text-xs text-mute">{name}</p><p className="mt-2 text-2xl font-semibold tabular-nums md:text-3xl">{value}</p></Link>)}
        </div>
        <h2 className="mb-3 mt-10 text-lg font-semibold">Low stock</h2>
        {s?.low_stock.length ? (
          <Scroll><table className="table"><thead><tr><th>Product</th><th>Variant</th><th>SKU</th><th>Stock</th></tr></thead>
            <tbody>{s.low_stock.map((v) => <tr key={v.id}><td><Link className="link" to={`/admin/products/${v.product_id}`}>{v.name}</Link></td><td>{[v.color, v.size].filter(Boolean).join(' / ') || '—'}</td><td>{v.sku}</td><td className={v.stock === 0 ? 'font-semibold text-alert' : ''}>{v.stock}</td></tr>)}</tbody></table></Scroll>
        ) : <p className="text-sm text-mute">All stocked up.</p>}
      </Guard>
    </>
  );
}
