import { dateTime, inr, label } from '../lib/format';
import type { Order } from '../lib/types';
import { Row } from './CartDrawer';

export const Badge = ({ value }: { value: string }) => {
  const tone = ['paid', 'delivered'].includes(value) ? 'bg-emerald-100 text-emerald-900'
    : ['cancelled', 'refunded'].includes(value) ? 'bg-red-100 text-red-900'
    : ['unpaid', 'pending_confirmation'].includes(value) ? 'bg-amber-100 text-amber-900' : 'bg-sky-100 text-sky-900';
  return <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${tone}`}>{label(value)}</span>;
};

export function PaymentNotice({ order }: { order: Order }) {
  if (order.status === 'cancelled') return <p className="card">This order was cancelled.</p>;
  if (order.paymentStatus === 'paid') return <p className="card">Payment verified. Thank you!</p>;
  if (order.paymentStatus === 'refunded') return <p className="card">This payment has been refunded.</p>;
  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">
      <p className="font-semibold">Payment status: Unpaid</p>
      <p className="mt-1">{order.paymentMethod === 'cod' ? `Cash on Delivery: pay ${inr(order.total)} when your order arrives. We confirm it on WhatsApp first.` : order.paymentInstructions}</p>
    </div>
  );
}

export function OrderView({ order }: { order: Order }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2"><Badge value={order.status} /><Badge value={order.paymentStatus} /><span className="text-sm text-mute">Placed {dateTime(order.createdAt)}</span></div>
      <PaymentNotice order={order} />
      <div className="card">
        <ul className="divide-y divide-line">
          {order.items.map((i, n) => (
            <li key={n} className="flex gap-4 py-3 text-sm first:pt-0">
              {i.image && <img src={i.image} alt="" className="h-20 w-16 rounded-lg object-cover" />}
              <div className="flex-1"><p className="font-medium">{i.name}</p>{i.variant && <p className="text-mute">{i.variant}</p>}<p className="text-mute">Qty {i.quantity} × {inr(i.unitPrice)}</p></div>
              <p className="tabular-nums">{inr(i.lineTotal)}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
          <Row k="Subtotal" v={inr(order.subtotal)} />
          {order.discount > 0 && <Row k="Discount" v={`−${inr(order.discount)}`} />}
          <Row k="Shipping" v={order.shipping ? inr(order.shipping) : 'Free'} />
          <div className="flex justify-between text-lg font-medium"><dt>Total</dt><dd>{inr(order.total)}</dd></div>
        </dl>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="card text-sm"><h3 className="eyebrow mb-3">Delivery to</h3><p className="font-medium">{order.customerName}</p><p>{order.phone}</p><p className="text-mute">{order.address}</p>{order.instructions && <p className="mt-2">Note: {order.instructions}</p>}</div>
        <div className="card text-sm"><h3 className="eyebrow mb-3">Timeline</h3><ol className="space-y-2">{order.timeline.map((t, i) => <li key={i} className="flex justify-between gap-3"><span>{label(t.event)}</span><span className="text-mute">{dateTime(t.at)}</span></li>)}</ol></div>
      </div>
    </div>
  );
}
