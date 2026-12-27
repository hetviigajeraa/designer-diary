import { useEffect, useState, type FormEvent } from 'react';
import { adminApi, message } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { useToast } from '../context/Toast';
import { Area, Field } from '../components/ui';
import { Guard, Title } from './shared';

const FIELDS = {
  whatsappNumber: 'whatsapp_number', whatsappName: 'whatsapp_name', shippingFee: 'shipping_fee', freeShippingThreshold: 'free_shipping_threshold',
  codEnabled: 'cod_enabled', reservationHours: 'reservation_hours', lowStockThreshold: 'low_stock_threshold', announcement: 'announcement',
  paymentInstructions: 'payment_instructions', contactEmail: 'contact_email', contactPhone: 'contact_phone', contactAddress: 'contact_address',
  instagramUrl: 'instagram_url', facebookUrl: 'facebook_url', pinterestUrl: 'pinterest_url', returnPolicy: 'return_policy',
} as const;
type Key = keyof typeof FIELDS;
type Form = Record<Exclude<Key, 'codEnabled'>, string> & { codEnabled: boolean };
const NUMERIC: Key[] = ['shippingFee', 'reservationHours', 'lowStockThreshold'];

export function Settings() {
  const toast = useToast();
  const { data, error, reload } = useAsync(() => adminApi<Record<string, unknown>>('/settings'), []);
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    if (data) setForm(Object.fromEntries(Object.entries(FIELDS).map(([k, c]) => [k, k === 'codEnabled' ? Boolean(data[c]) : String(data[c] ?? '')])) as unknown as Form);
  }, [data]);

  const save = async (e: FormEvent) => {
    e.preventDefault(); setErrors({});
    const body: Record<string, unknown> = { ...form };
    for (const k of NUMERIC) body[k] = Number(form![k]);
    body.freeShippingThreshold = form!.freeShippingThreshold === '' ? null : Number(form!.freeShippingThreshold);
    try { await adminApi('/settings', { method: 'PUT', body }); toast('Settings saved. Refresh the store to see changes.'); }
    catch (err) { setErrors((err as { fields?: Record<string, string> }).fields ?? {}); toast(message(err), true); }
  };
  const bind = (k: Exclude<Key, 'codEnabled'>) => ({ value: form?.[k] ?? '', error: errors[k], onChange: (e: { target: { value: string } }) => setForm({ ...form!, [k]: e.target.value }) });

  return (
    <>
      <Title>Store settings</Title>
      <Guard error={error} loading={!form} retry={reload}>
        <form onSubmit={save} className="max-w-4xl space-y-5">
          <fieldset className="card grid gap-4 md:grid-cols-2"><legend className="font-semibold">WhatsApp ordering</legend>
            <Field label="Business number with country code (blank = server environment value)" inputMode="tel" {...bind('whatsappNumber')} />
            <Field label="Business name used in messages" {...bind('whatsappName')} />
            <Area className="md:col-span-2" label="Payment instructions shown to customers" required {...bind('paymentInstructions')} />
            <label className="flex items-center gap-2 text-sm md:col-span-2"><input type="checkbox" checked={!!form?.codEnabled} onChange={(e) => setForm({ ...form!, codEnabled: e.target.checked })} />Allow Cash on Delivery</label>
          </fieldset>
          <fieldset className="card grid gap-4 md:grid-cols-2"><legend className="font-semibold">Shipping and stock</legend>
            <Field label="Shipping charge (₹)" type="number" min="0" required {...bind('shippingFee')} />
            <Field label="Free shipping from (₹, blank = never)" type="number" min="0" {...bind('freeShippingThreshold')} />
            <Field label="Hold stock for unpaid, unconfirmed orders (hours, 0 = no expiry)" type="number" min="0" max="720" required {...bind('reservationHours')} />
            <Field label="Low-stock alert at or below" type="number" min="0" required {...bind('lowStockThreshold')} />
          </fieldset>
          <fieldset className="card grid gap-4 md:grid-cols-2"><legend className="font-semibold">Store information</legend>
            <Field className="md:col-span-2" label="Announcement bar (blank = hidden)" maxLength={200} {...bind('announcement')} />
            <Field label="Contact email" type="email" {...bind('contactEmail')} />
            <Field label="Contact phone" {...bind('contactPhone')} />
            <Area className="md:col-span-2" label="Business address" {...bind('contactAddress')} />
            <Field label="Instagram URL" type="url" {...bind('instagramUrl')} />
            <Field label="Facebook URL" type="url" {...bind('facebookUrl')} />
            <Field label="Pinterest URL" type="url" {...bind('pinterestUrl')} />
            <Area className="md:col-span-2" label="Returns and refund policy text" maxLength={8000} {...bind('returnPolicy')} />
          </fieldset>
          <button className="btn-dark">Save settings</button>
        </form>
      </Guard>
    </>
  );
}
