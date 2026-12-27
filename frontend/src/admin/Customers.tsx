import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { adminApi } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { day, inr } from '../lib/format';
import type { Address } from '../lib/types';
import { OrderTable, type OrderRow } from './Orders';
import { Guard, Pager, Scroll, Title } from './shared';

interface Profile { id: string; full_name: string | null; email: string | null; phone: string | null; created_at: string }

export function Customers() {
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { data, error, reload } = useAsync(() => adminApi<{ items: Profile[]; total: number; pageSize: number }>(`/customers?q=${encodeURIComponent(search)}&page=${page}`), [search, page]);
  return (
    <>
      <Title>Customers</Title>
      <form className="mb-4 flex max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); setPage(1); setSearch(q); }}>
        <input className="input" placeholder="Name, email or phone" aria-label="Search customers" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn-dark btn-sm">Search</button>
      </form>
      <Guard error={error} loading={!data} retry={reload}>
        <Scroll><table className="table"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Joined</th></tr></thead><tbody>
          {data?.items.map((c) => <tr key={c.id}><td><Link className="link" to={`/admin/customers/${c.id}`}>{c.full_name || 'Unnamed'}</Link></td><td>{c.email ?? '—'}</td><td>{c.phone ?? '—'}</td><td>{day(c.created_at)}</td></tr>)}
        </tbody></table></Scroll>
        {data && <Pager page={page} total={data.total} size={data.pageSize} onChange={setPage} />}
        <p className="mt-4 text-xs text-mute">Guest buyers are not listed here; their details are on each order.</p>
      </Guard>
    </>
  );
}

export function CustomerDetail() {
  const { id } = useParams();
  const { data, error, reload } = useAsync(() => adminApi<{ profile: Profile; orders: OrderRow[]; addresses: Address[] }>(`/customers/${id}`), [id]);
  const paid = data?.orders.filter((o) => o.payment_status === 'paid').reduce((s, o) => s + Number(o.total), 0) ?? 0;
  return (
    <>
      <Title actions={<Link to="/admin/customers" className="link text-sm">← Customers</Link>}>{data?.profile.full_name || 'Customer'}</Title>
      <Guard error={error} loading={!data} retry={reload}>
        {data && (
          <div className="space-y-6">
            <div className="card text-sm"><p>Email: {data.profile.email ?? '—'}</p><p>Phone: {data.profile.phone ?? '—'}</p><p>Joined: {day(data.profile.created_at)}</p><p>Verified payments: {inr(paid)}</p></div>
            <div><h2 className="mb-3 text-lg font-semibold">Orders</h2><OrderTable orders={data.orders} /></div>
            <div><h2 className="mb-3 text-lg font-semibold">Addresses</h2>
              {data.addresses.length ? <ul className="grid gap-3 md:grid-cols-2">{data.addresses.map((a) => <li key={a.id} className="card text-sm"><p className="font-medium">{a.full_name} · {a.phone}</p><p className="text-mute">{[a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean).join(', ')}</p></li>)}</ul> : <p className="text-sm text-mute">No saved addresses.</p>}
            </div>
          </div>
        )}
      </Guard>
    </>
  );
}
