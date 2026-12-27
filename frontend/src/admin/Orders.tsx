import { useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { adminApi, message } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { dateTime, inr, label } from '../lib/format';
import { useToast } from '../context/Toast';
import { Badge } from '../components/OrderView';
import { Row as Line } from '../components/CartDrawer';
import { Area, Field, Select } from '../components/ui';
import { Guard, Pager, Scroll, Title } from './shared';

export interface OrderRow { id: string; order_number: string; customer_name?: string; phone?: string; total: number; status: string; payment_status: string; payment_method?: string; created_at: string }
const STATUSES = ['pending_confirmation', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
const NEXT: Record<string, string[]> = { pending_confirmation: ['confirmed', 'cancelled'], confirmed: ['processing', 'cancelled'], processing: ['shipped', 'cancelled'], shipped: ['delivered', 'cancelled'] };
const ACTION: Record<string, string> = { confirmed: 'Confirm order', processing: 'Mark processing', shipped: 'Mark shipped', delivered: 'Mark delivered', cancelled: 'Cancel order' };

export const OrderTable = ({ orders }: { orders: OrderRow[] }) => (
  <Scroll><table className="table"><thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Total</th><th>Status</th><th>Payment</th></tr></thead><tbody>
    {orders.map((o) => <tr key={o.id}><td><Link className="link font-medium" to={`/admin/orders/${o.id}`}>{o.order_number}</Link></td><td>{dateTime(o.created_at)}</td><td>{o.customer_name ?? '—'}<p className="text-xs text-mute">{o.phone}</p></td><td>{inr(o.total)}</td><td><Badge value={o.status} /></td><td><Badge value={o.payment_status} /></td></tr>)}
    {!orders.length && <tr><td colSpan={6} className="text-center text-mute">No orders found.</td></tr>}
  </tbody></table></Scroll>
);

export function Orders() {
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  const page = Number(params.get('page') ?? 1);
  const [q, setQ] = useState(params.get('q') ?? '');
  const { data, error, reload } = useAsync(() => adminApi<{ items: OrderRow[]; total: number; pageSize: number }>(`/orders?${query}`), [query]);
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };
  return (
    <>
      <Title actions={<button type="button" className="btn-line btn-sm" onClick={() => void reload()}>Refresh</button>}>Orders</Title>
      <div className="mb-4 grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <form onSubmit={(e) => { e.preventDefault(); set('q', q.trim()); }}><Field label="Order ID (press Enter)" value={q} onChange={(e) => setQ(e.target.value)} /></form>
        <Select label="Order status" value={params.get('status') ?? ''} onChange={(e) => set('status', e.target.value)}><option value="">All</option>{STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</Select>
        <Select label="Payment status" value={params.get('payment') ?? ''} onChange={(e) => set('payment', e.target.value)}><option value="">All</option>{['unpaid', 'paid', 'refunded'].map((s) => <option key={s} value={s}>{label(s)}</option>)}</Select>
        <Field label="From date" type="date" value={params.get('from') ?? ''} onChange={(e) => set('from', e.target.value)} />
        <Field label="To date" type="date" value={params.get('to') ?? ''} onChange={(e) => set('to', e.target.value)} />
      </div>
      <Guard error={error} loading={!data} retry={reload}>
        {data && <><OrderTable orders={data.items} /><Pager page={page} total={data.total} size={data.pageSize} onChange={(p) => set('page', String(p))} /></>}
      </Guard>
    </>
  );
}

export function OrderDetail() {
  const { id } = useParams();
  const toast = useToast();
  const { data: o, error, reload } = useAsync(() => adminApi<any>(`/orders/${id}`), [id]);
  const [busy, setBusy] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const [pay, setPay] = useState({ method: 'UPI', reference: '', note: '' });
  const [note, setNote] = useState('');

  const act = async (path: string, method: string, body: object, ok: string) => {
    setBusy(true);
    try { await adminApi(`/orders/${id}${path}`, { method, body }); toast(ok); await reload(); return true; }
    catch (e) { toast(message(e), true); return false; }
    finally { setBusy(false); }
  };
  const status = async (next: string) => {
    if (next === 'cancelled' && !window.confirm('Cancel this order and return its items to stock?')) return;
    if (await act('/status', 'PATCH', { status: next, note: statusNote }, 'Order updated')) setStatusNote('');
  };
  const payment = async (next: 'paid' | 'unpaid' | 'refunded') => {
    const question = next === 'paid' ? `Have you checked that ${inr(o.total)} actually arrived in your account? A WhatsApp screenshot alone is not proof.`
      : next === 'refunded' ? 'Record this payment as refunded? Send the money yourself first; this only records it.' : 'Reverse this verification and mark the order unpaid?';
    if (window.confirm(question) && await act('/payment', 'PATCH', { status: next, ...pay }, 'Payment record saved')) setPay({ method: 'UPI', reference: '', note: '' });
  };
  const saveNote = async (e: FormEvent) => { e.preventDefault(); if (await act('/notes', 'POST', { note }, 'Note added')) setNote(''); };
  const sorted = (list: any[]) => [...list].sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <>
      <Title actions={<Link to="/admin/orders" className="link text-sm">← Orders</Link>}>{o?.order_number ?? 'Order'}</Title>
      <Guard error={error} loading={!o} retry={reload}>
        {o && (
          <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
            <div className="space-y-5">
              <div className="card">
                <div className="mb-3 flex flex-wrap gap-2"><Badge value={o.status} /><Badge value={o.payment_status} /><span className="text-sm text-mute">{label(o.payment_method)} · {dateTime(o.created_at)}</span></div>
                {o.reservation_expires_at && <p className="mb-3 text-xs text-alert">Stock reservation expires {dateTime(o.reservation_expires_at)}. Confirm or verify payment to keep it.</p>}
                <ul className="divide-y divide-line">{o.order_items.map((i: any) => <li key={i.id} className="flex gap-3 py-3 text-sm">{i.image_url && <img src={i.image_url} alt="" className="h-16 w-13 rounded object-cover" />}<div className="flex-1"><p className="font-medium">{i.product_name}</p><p className="text-mute">{[i.variant_label, i.sku].filter(Boolean).join(' · ')}</p><p className="text-mute">{i.quantity} × {inr(i.unit_price)}</p></div><p>{inr(i.line_total)}</p></li>)}</ul>
                <dl className="space-y-1 border-t border-line pt-3 text-sm"><Line k="Subtotal" v={inr(o.subtotal)} /><Line k="Discount" v={inr(o.discount)} /><Line k="Shipping" v={inr(o.shipping)} /><div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd>{inr(o.total)}</dd></div></dl>
              </div>
              <div className="card text-sm">
                <h2 className="mb-2 font-semibold">Customer and delivery</h2>
                <p>{o.customer_name} {o.user_id ? <Link className="link ml-2" to={`/admin/customers/${o.user_id}`}>View account</Link> : <span className="text-mute">(guest)</span>}</p>
                <p><a className="link" href={`https://wa.me/91${o.phone}`} target="_blank" rel="noreferrer">WhatsApp {o.phone}</a></p>
                {o.email && <p>{o.email}</p>}
                <p className="mt-2">{[o.address_line1, o.address_line2, o.city, o.state, o.pincode].filter(Boolean).join(', ')}</p>
                {o.delivery_instructions && <p className="mt-2"><b>Instructions:</b> {o.delivery_instructions}</p>}
              </div>
              <div className="card text-sm">
                <h2 className="mb-3 font-semibold">History</h2>
                <ol className="space-y-2">{sorted(o.order_events).map((e: any) => <li key={e.id} className="flex flex-wrap justify-between gap-2"><span>{label(e.event)}{e.note && <span className="text-mute"> — {e.note}</span>}</span><span className="text-mute">{dateTime(e.created_at)}</span></li>)}</ol>
              </div>
            </div>
            <div className="space-y-5">
              <div className="card space-y-3">
                <h2 className="font-semibold">Order status</h2>
                {NEXT[o.status] ? <>
                  <Field label="Note for history (optional)" value={statusNote} onChange={(e) => setStatusNote(e.target.value)} />
                  <div className="flex flex-wrap gap-2">{NEXT[o.status]!.map((s) => <button key={s} type="button" disabled={busy} className={s === 'cancelled' ? 'btn-line btn-sm text-alert' : 'btn-dark btn-sm'} onClick={() => void status(s)}>{ACTION[s]}</button>)}</div>
                </> : <p className="text-sm text-mute">This order is {label(o.status).toLowerCase()}. No further changes.</p>}
              </div>
              <div className="card space-y-3">
                <h2 className="font-semibold">Manual payment verification</h2>
                {o.payment_status !== 'refunded' && !(o.status === 'cancelled' && o.payment_status === 'unpaid') ? <>
                  <Select label="Method" value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })}>{['UPI', 'WhatsApp Pay', 'Cash on Delivery', 'Bank transfer'].map((m) => <option key={m}>{m}</option>)}</Select>
                  <Field label="Transaction reference (UTR)" value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} />
                  <Field label="Note" value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} />
                  <div className="flex flex-wrap gap-2">
                    {o.payment_status === 'unpaid' ? <button type="button" disabled={busy} className="btn-dark btn-sm" onClick={() => void payment('paid')}>Mark as PAID</button>
                      : <><button type="button" disabled={busy} className="btn-line btn-sm" onClick={() => void payment('refunded')}>Record refund</button><button type="button" disabled={busy} className="btn-line btn-sm text-alert" onClick={() => void payment('unpaid')}>Reverse to unpaid</button></>}
                  </div>
                </> : <p className="text-sm text-mute">No payment action available.</p>}
                {sorted(o.payment_records).map((r: any) => <p key={r.id} className="border-t border-line pt-2 text-xs"><b>{label(r.status)}</b> {inr(r.amount)} · {r.method} {r.reference && `· ${r.reference}`} · {dateTime(r.created_at)}{r.note && ` — ${r.note}`}</p>)}
              </div>
              <div className="card space-y-3">
                <h2 className="font-semibold">Internal notes</h2>
                <form onSubmit={saveNote} className="space-y-2"><Area label="Only admins see this" required maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} /><button className="btn-dark btn-sm" disabled={busy}>Add note</button></form>
                {sorted(o.order_notes).map((n: any) => <div key={n.id} className="border-t border-line pt-2 text-sm"><p className="whitespace-pre-line">{n.note}</p><p className="text-xs text-mute">{dateTime(n.created_at)}</p></div>)}
              </div>
            </div>
          </div>
        )}
      </Guard>
    </>
  );
}
