import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useParams } from 'react-router-dom';
import { api, message } from '../lib/api';
import { supabase } from '../lib/supabase';
import { useAsync } from '../lib/hooks';
import { useSeo } from '../lib/seo';
import { day, inr } from '../lib/format';
import type { Address, Order } from '../lib/types';
import { useAuth } from '../context/Auth';
import { useToast } from '../context/Toast';
import { AddressFields, emptyAddress } from '../components/AddressFields';
import { Badge, OrderView } from '../components/OrderView';
import { Empty, Field, Loader, PageHead } from '../components/ui';

type OrderRow = { order_number: string; created_at: string; status: string; payment_status: string; total: number; order_items: { product_name: string; image_url: string | null; quantity: number }[] };
type Profile = { full_name: string | null; email: string | null; phone: string | null };
const mine = <T,>(path: string) => api<T>('/account' + path, { auth: 'customer' });
const Failed = ({ error, retry }: { error: string; retry: () => void }) => <Empty title="Couldn’t load this" text={error} action="Retry" onAction={retry} />;

export function AccountLayout() {
  const { signOut } = useAuth();
  useSeo({ title: 'My Account', noindex: true });
  const links = [['Overview', '/account'], ['My Orders', '/account/orders'], ['Saved Addresses', '/account/addresses'], ['Wishlist', '/account/wishlist'], ['Profile Settings', '/account/profile']] as const;
  return (
    <>
      <PageHead title="My account" />
      <div className="wrap grid gap-8 pb-24 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Account" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col">
          {links.map(([n, to]) => <NavLink key={to} to={to} end={to === '/account'} className={({ isActive }) => `chip whitespace-nowrap ${isActive ? 'chip-on' : ''}`}>{n}</NavLink>)}
          <button type="button" className="chip whitespace-nowrap text-rouge" onClick={() => void signOut()}>Sign out</button>
        </nav>
        <div className="min-w-0"><Outlet /></div>
      </div>
    </>
  );
}

function OrderList({ orders }: { orders: OrderRow[] }) {
  if (!orders.length) return <Empty title="No orders yet" to="/shop" action="Shop now" />;
  return (
    <ul className="space-y-3">
      {orders.map((o) => (
        <li key={o.order_number}>
          <Link to={`/account/orders/${o.order_number}`} className="card flex flex-wrap items-center gap-4 hover:border-ink">
            {o.order_items[0]?.image_url && <img src={o.order_items[0].image_url} alt="" className="h-16 w-13 rounded-md object-cover" />}
            <div className="flex-1"><p className="font-medium">{o.order_number}</p><p className="text-sm text-mute">{day(o.created_at)} · {o.order_items.reduce((s, i) => s + i.quantity, 0)} items</p></div>
            <Badge value={o.status} /><Badge value={o.payment_status} /><p className="font-medium tabular-nums">{inr(o.total)}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Overview() {
  const profile = useAsync(() => mine<Profile>('/profile'), []);
  const orders = useAsync(() => mine<OrderRow[]>('/orders'), []);
  if (orders.error) return <Failed error={orders.error} retry={() => void orders.reload()} />;
  return (
    <div className="space-y-6">
      <h2 className="font-serif text-3xl italic">Hello{profile.data?.full_name ? `, ${profile.data.full_name.split(' ')[0]}` : ''}</h2>
      <p className="text-sm text-mute">{profile.data?.email ?? profile.data?.phone}</p>
      <h3 className="eyebrow">Recent orders</h3>
      {orders.data ? <OrderList orders={orders.data.slice(0, 3)} /> : <Loader />}
    </div>
  );
}
export function Orders() {
  const { data, error, reload } = useAsync(() => mine<OrderRow[]>('/orders'), []);
  return <><h2 className="mb-6 text-2xl font-medium">My orders</h2>{error ? <Failed error={error} retry={() => void reload()} /> : data ? <OrderList orders={data} /> : <Loader />}</>;
}
export function OrderDetail() {
  const { orderNumber } = useParams();
  const { data, error, reload } = useAsync(() => mine<Order>(`/orders/${orderNumber}`), [orderNumber]);
  if (error) return <Failed error={error} retry={() => void reload()} />;
  if (!data) return <Loader />;
  return (
    <div className="space-y-5">
      <Link to="/account/orders" className="link text-sm">← All orders</Link>
      <h2 className="text-2xl font-medium">{data.orderNumber}</h2>
      <OrderView order={data} />
      {data.whatsappUrl && data.status === 'pending_confirmation' && <a href={data.whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn-dark">Confirm on WhatsApp</a>}
    </div>
  );
}

const blank = { ...emptyAddress, id: '', fullName: '', phone: '', isDefault: false };
export function Addresses() {
  const toast = useToast();
  const { data, error, reload } = useAsync(() => mine<Address[]>('/addresses'), []);
  const [form, setForm] = useState<typeof blank | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const { id, ...body } = form!;
    try {
      await api(`/account/addresses${id ? `/${id}` : ''}`, { method: id ? 'PUT' : 'POST', body, auth: 'customer' });
      setForm(null); setErrors({}); toast('Address saved'); void reload();
    } catch (err) { setErrors((err as { fields?: Record<string, string> }).fields ?? {}); toast(message(err), true); }
  };
  const remove = async (id: string) => {
    if (!window.confirm('Delete this address?')) return;
    try { await api(`/account/addresses/${id}`, { method: 'DELETE', auth: 'customer' }); void reload(); } catch (e) { toast(message(e), true); }
  };
  if (error) return <Failed error={error} retry={() => void reload()} />;
  if (!data) return <Loader />;
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between"><h2 className="text-2xl font-medium">Saved addresses</h2>{!form && <button type="button" className="btn-dark btn-sm" onClick={() => setForm(blank)}>Add address</button>}</div>
      {form ? (
        <form onSubmit={save} className="card grid gap-4 sm:grid-cols-2">
          <Field label="Full name *" required value={form.fullName} error={errors.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          <Field label="Mobile number *" type="tel" required value={form.phone} error={errors.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <AddressFields value={form} errors={errors} onChange={(p) => setForm({ ...form, ...p })} />
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })} /> Use as default</label>
          <div className="flex gap-3"><button className="btn-dark">Save</button><button type="button" className="btn-line" onClick={() => setForm(null)}>Cancel</button></div>
        </form>
      ) : !data.length ? <p className="text-sm text-mute">No saved addresses yet.</p> : (
        <ul className="grid gap-4 md:grid-cols-2">
          {data.map((a) => (
            <li key={a.id} className="card text-sm">
              <p className="font-medium">{a.full_name} {a.is_default && <span className="eyebrow ml-2 text-rouge">Default</span>}</p>
              <p>{a.phone}</p><p className="text-mute">{[a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean).join(', ')}</p>
              <div className="mt-3 flex gap-4">
                <button type="button" className="link" onClick={() => setForm({ id: a.id, fullName: a.full_name, phone: a.phone, line1: a.line1, line2: a.line2 ?? '', city: a.city, state: a.state, pincode: a.pincode, isDefault: a.is_default })}>Edit</button>
                <button type="button" className="link text-alert" onClick={() => void remove(a.id)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ProfileSettings() {
  const toast = useToast();
  const { data, error, reload } = useAsync(() => mine<Profile>('/profile'), []);
  const [form, setForm] = useState({ fullName: '', phone: '' });
  const [password, setPassword] = useState('');
  useEffect(() => { if (data) setForm({ fullName: data.full_name ?? '', phone: data.phone?.replace(/^\+?91(?=\d{10}$)/, '') ?? '' }); }, [data]);
  if (error) return <Failed error={error} retry={() => void reload()} />;
  return (
    <div className="max-w-lg space-y-8">
      <form className="card space-y-4" onSubmit={async (e) => { e.preventDefault(); try { await api('/account/profile', { method: 'PATCH', body: form, auth: 'customer' }); toast('Profile updated'); } catch (err) { toast(message(err), true); } }}>
        <h2 className="text-xl font-medium">Profile</h2>
        <Field label="Full name" required minLength={2} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
        <Field label="Mobile number" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <button className="btn-dark">Save changes</button>
      </form>
      <form className="card space-y-4" onSubmit={async (e) => { e.preventDefault(); const r = await supabase.auth.updateUser({ password }); if (r.error) toast(r.error.message, true); else { setPassword(''); toast('Password updated'); } }}>
        <h2 className="text-xl font-medium">Change password</h2>
        <Field label="New password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="btn-line">Update password</button>
      </form>
    </div>
  );
}
