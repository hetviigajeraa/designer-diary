import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api, ApiError, message } from '../lib/api';
import { storage, useAsync } from '../lib/hooks';
import { useSeo } from '../lib/seo';
import { inr } from '../lib/format';
import type { Address, Order } from '../lib/types';
import { useAuth } from '../context/Auth';
import { useStore } from '../context/Store';
import { useToast } from '../context/Toast';
import { Totals } from '../components/CartDrawer';
import { AddressFields, emptyAddress } from '../components/AddressFields';
import { OrderView, PaymentNotice } from '../components/OrderView';
import { Area, Empty, Field, Loader, PageHead } from '../components/ui';

const TOKENS = 'dd-order-tokens';

export function Checkout() {
  const { items, quote, settings, clearOrdered, refreshCart } = useStore();
  const { session } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [customer, setCustomer] = useState({ fullName: '', phone: '', email: '' });
  const [address, setAddress] = useState(emptyAddress);
  const [instructions, setInstructions] = useState('');
  const [method, setMethod] = useState<'whatsapp_upi' | 'cod'>('whatsapp_upi');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const attempt = useRef({ signature: '', key: '' });
  const saved = useAsync(() => (session ? api<Address[]>('/account/addresses', { auth: 'customer' }) : Promise.resolve([])), [session?.user.id]);
  useSeo({ title: 'Checkout', noindex: true });
  useEffect(() => { void refreshCart(); }, [refreshCart]);
  useEffect(() => { if (session?.user.email) setCustomer((c) => ({ ...c, email: c.email || session.user.email! })); }, [session]);

  const fill = (a: Address) => {
    setCustomer((c) => ({ ...c, fullName: a.full_name, phone: a.phone }));
    setAddress({ line1: a.line1, line2: a.line2 ?? '', city: a.city, state: a.state, pincode: a.pincode });
  };
  useEffect(() => { const d = saved.data?.find((a) => a.is_default); if (d && !address.line1) fill(d); }, [saved.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!quote?.valid || busy) return;
    setBusy(true); setError(''); setErrors({});
    const body = { customer, address, instructions, paymentMethod: method, items, expectedTotal: quote.total };
    // Reuse the key when retrying the same submission so a dropped connection cannot create two orders
    const signature = JSON.stringify([items, customer.phone]);
    if (attempt.current.signature !== signature) attempt.current = { signature, key: crypto.randomUUID() };
    // Open the tab during the click, otherwise browsers block it after the network request
    const tab = window.open('', '_blank');
    try {
      const result = await api<{ accessToken: string; order: Order }>('/checkout', { method: 'POST', body: { ...body, idempotencyKey: attempt.current.key }, auth: 'customer' });
      const number = result.order.orderNumber;
      storage.set(TOKENS, { ...storage.get<Record<string, string>>(TOKENS, {}), [number]: result.accessToken });
      if (tab && result.order.whatsappUrl) { tab.opener = null; tab.location.href = result.order.whatsappUrl; }
      else tab?.close();
      navigate(`/order/handoff/${number}`);
      clearOrdered(items.map((i) => i.variantId));
    } catch (err) {
      tab?.close();
      if (err instanceof ApiError && err.fields) {
        setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, v]) => [k.split('.').pop()!, v])));
      }
      setError(message(err));
      toast(message(err), true);
      void refreshCart();
      setBusy(false);
    }
  };

  if (!items.length && !busy) return <div className="pt-32"><Empty title="Your bag is empty" to="/shop" action="Start shopping" /></div>;
  const c = (k: keyof typeof customer) => ({ value: customer[k], error: errors[k], onChange: (e: { target: { value: string } }) => setCustomer({ ...customer, [k]: e.target.value }) });

  return (
    <>
      <PageHead eyebrow="Bag → Details → WhatsApp" title="Checkout" />
      <form onSubmit={submit} className="wrap grid gap-8 pb-24 lg:grid-cols-[1fr_440px]">
        <div className="space-y-6">
          {!session && <p className="text-sm text-mute">Have an account? <Link to="/login" state={{ from: '/checkout' }} className="link">Sign in</Link> to track this order. Guest checkout works too.</p>}
          {!!saved.data?.length && (
            <div className="flex flex-wrap gap-2">{saved.data.map((a) => <button type="button" key={a.id} className="chip" onClick={() => fill(a)}>{a.full_name} · {a.city} {a.pincode}</button>)}</div>
          )}
          <fieldset className="card grid gap-4 sm:grid-cols-2">
            <legend className="eyebrow">Contact</legend>
            <Field className="sm:col-span-2" label="Full name *" autoComplete="name" required minLength={2} maxLength={120} {...c('fullName')} />
            <Field label="Mobile number *" type="tel" autoComplete="tel" required placeholder="10-digit mobile" maxLength={16} {...c('phone')} />
            <Field label="Email (optional)" type="email" autoComplete="email" maxLength={200} {...c('email')} />
          </fieldset>
          <fieldset className="card grid gap-4 sm:grid-cols-2">
            <legend className="eyebrow">Delivery address</legend>
            <AddressFields value={address} errors={errors} onChange={(p) => setAddress({ ...address, ...p })} />
            <Area className="sm:col-span-2" label="Delivery instructions (optional)" maxLength={400} value={instructions} error={errors.instructions} onChange={(e) => setInstructions(e.target.value)} />
          </fieldset>
          <fieldset className="card space-y-3 text-sm">
            <legend className="eyebrow">Payment</legend>
            <label className="flex gap-3"><input type="radio" name="method" checked={method === 'whatsapp_upi'} onChange={() => setMethod('whatsapp_upi')} /><span><b>WhatsApp Pay / UPI</b><br /><span className="text-mute">{settings?.paymentInstructions}</span></span></label>
            {settings?.codEnabled && <label className="flex gap-3"><input type="radio" name="method" checked={method === 'cod'} onChange={() => setMethod('cod')} /><span><b>Cash on Delivery</b><br /><span className="text-mute">Pay when your order arrives.</span></span></label>}
          </fieldset>
        </div>
        <aside className="card h-fit space-y-4 lg:sticky lg:top-32">
          <h2 className="text-xl font-medium">Order summary</h2>
          <ul className="max-h-72 divide-y divide-line overflow-y-auto" data-lenis-prevent>
            {quote?.lines.map((l) => (
              <li key={l.variantId} className="flex gap-3 py-3 text-sm">
                {l.image && <img src={l.image} alt="" className="h-16 w-13 rounded-md object-cover" />}
                <div className="flex-1"><p className="font-medium">{l.name ?? 'Unavailable item'}</p><p className="text-mute">{[l.variant, `Qty ${l.quantity}`].filter(Boolean).join(' · ')}</p>{l.issue && <p className="text-alert">{l.issue}</p>}</div>
                {l.unitPrice !== undefined && <p className="tabular-nums">{inr(l.unitPrice * l.quantity)}</p>}
              </li>
            ))}
          </ul>
          <Totals />
          {quote && !quote.valid && <p role="alert" className="text-sm text-alert">Please <Link to="/cart" className="link">fix your bag</Link> before ordering.</p>}
          {error && <p role="alert" className="text-sm text-alert">{error}</p>}
          <button className="btn w-full bg-[#1f7a4d] py-4 text-white hover:bg-[#175f3c]" disabled={busy || !quote?.valid}>{busy ? 'Placing your order…' : 'Place order via WhatsApp'}</button>
          <p className="text-xs text-mute">No money is taken on this website. Your order is saved as unpaid until our team verifies payment.</p>
        </aside>
      </form>
    </>
  );
}

/** Loads an order for its owner (signed in) or for the guest holding the access token. */
function usePlacedOrder() {
  const { orderNumber = '' } = useParams();
  const { session, ready } = useAuth();
  const token = storage.get<Record<string, string>>(TOKENS, {})[orderNumber];
  const state = useAsync(async () => {
    if (!ready) return undefined;
    if (token) return api<Order>(`/orders/lookup/${orderNumber}`, { headers: { 'X-Order-Token': token } });
    if (session) return api<Order>(`/account/orders/${orderNumber}`, { auth: 'customer' });
    throw new Error('Open this page on the device you ordered from, or sign in.');
  }, [orderNumber, ready, session?.user.id]);
  return state;
}

const WhatsAppButton = ({ url, text }: { url: string; text: string }) => (
  <a href={url} target="_blank" rel="noopener noreferrer" className="btn w-full max-w-sm bg-[#1f7a4d] py-4 text-white hover:bg-[#175f3c]">{text}</a>
);

export function Handoff() {
  const { data: order, error, reload } = usePlacedOrder();
  useSeo({ title: 'Confirm on WhatsApp', noindex: true });
  if (error) return <div className="pt-32"><Empty title="Order not available" text={error} to="/contact" action="Contact us" /></div>;
  if (!order) return <div className="pt-32"><Loader text="Preparing your order" /></div>;
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-6 px-5 pb-24 pt-36 text-center">
      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring' }} className="flex h-16 w-16 items-center justify-center rounded-full bg-[#1f7a4d] text-3xl text-white" aria-hidden>→</motion.div>
      <h1 className="title">One last step</h1>
      <p>Order <b>{order.orderNumber}</b> is saved. Send the prepared message on WhatsApp so we can confirm it.</p>
      <p className="rounded-xl bg-cream p-4 text-sm"><b>The order is not confirmed or paid yet.</b> WhatsApp must open and you need to press Send.</p>
      {order.whatsappUrl ? <WhatsAppButton url={order.whatsappUrl} text="Open WhatsApp" />
        : <button type="button" className="btn-dark" onClick={() => void reload()}>Reload order</button>}
      <PaymentNotice order={order} />
      <Link to={`/order/confirmation/${order.orderNumber}`} className="btn-line">I’ve sent the message</Link>
    </div>
  );
}

export function Confirmation() {
  const { data: order, error } = usePlacedOrder();
  useSeo({ title: 'Order Confirmation', noindex: true });
  if (error) return <div className="pt-32"><Empty title="Order not available" text={error} to="/contact" action="Contact us" /></div>;
  if (!order) return <div className="pt-32"><Loader /></div>;
  return (
    <>
      <PageHead eyebrow="Order received" title={order.orderNumber} text={order.status === 'pending_confirmation' ? 'Thank you! We will reply on WhatsApp to confirm your order.' : 'Here is the latest on your order.'} />
      <div className="wrap max-w-4xl space-y-6 pb-24">
        <OrderView order={order} />
        <div className="flex flex-col items-center gap-3">
          {order.whatsappUrl && order.status === 'pending_confirmation' && <WhatsAppButton url={order.whatsappUrl} text="Message us on WhatsApp again" />}
          <Link to="/shop" className="link text-sm">Continue shopping</Link>
        </div>
      </div>
    </>
  );
}
