import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, message } from '../lib/api';
import { useStore } from '../context/Store';
import { useToast } from '../context/Toast';
import { COLLECTIONS, Logo } from './Header';

export function Newsletter() {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await api('/newsletter', { method: 'POST', body: { email } }); setEmail(''); toast("You're on the list"); }
    catch (err) { toast(message(err), true); }
    finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="flex w-full max-w-md">
      <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" aria-label="Email address"
        className="min-h-12 w-full min-w-0 rounded-l-lg border border-r-0 border-paper/45 bg-transparent px-4 text-base placeholder:text-paper/65 focus:border-paper focus:outline-none md:text-sm" />
      <button className="min-h-12 shrink-0 rounded-r-lg bg-paper px-6 text-sm text-ink transition hover:bg-blush disabled:opacity-50" disabled={busy}>{busy ? 'Signing up…' : 'Sign up'}</button>
    </form>
  );
}

export function Footer() {
  const { settings } = useStore();
  const socials = ([['Instagram', settings?.instagramUrl], ['Facebook', settings?.facebookUrl], ['Pinterest', settings?.pinterestUrl]] as const).filter(([, u]) => u);
  const columns: [string, (readonly [string, string])[]][] = [
    ['Shop', [['New arrivals', '/new-arrivals'], ...COLLECTIONS, ['All products', '/shop']]],
    ['Designer Diary', [['About', '/about'], ['Contact', '/contact'], ['My account', '/account'], ['FAQs', '/faqs']]],
    ['Orders', [['Shipping', '/shipping-policy'], ['Returns & refunds', '/returns-policy'], ['Privacy', '/privacy-policy'], ['Terms', '/terms']]],
  ];
  return (
    <footer className="bg-wine text-paper [&_a]:outline-paper [&_button]:outline-paper">
      <div className="grid gap-12 px-5 py-14 md:grid-cols-2 md:px-10 md:py-20">
        <div>
          <h2 className="max-w-md text-2xl leading-tight md:text-3xl">Order on WhatsApp and talk to a real person before you pay.</h2>
          <ul className="mt-5 space-y-2 text-sm text-paper/80">
            {settings?.whatsappNumber && <li><a href={`https://wa.me/${settings.whatsappNumber}`} target="_blank" rel="noreferrer" className="text-paper underline underline-offset-4 hover:text-blush">Chat on WhatsApp</a></li>}
            {settings?.contactAddress && <li className="max-w-xs whitespace-pre-line">{settings.contactAddress}</li>}
            {settings?.contactEmail && <li><a href={`mailto:${settings.contactEmail}`} className="break-all hover:text-paper">{settings.contactEmail}</a></li>}
            {settings?.contactPhone && <li>{settings.contactPhone}</li>}
            {!settings?.whatsappNumber && <li><Link to="/contact" className="text-paper underline underline-offset-4 hover:text-blush">Contact us</Link></li>}
          </ul>
        </div>
        <div>
          <h2 className="mb-6 max-w-md text-2xl leading-tight md:text-3xl">Hear about new pieces first.</h2>
          <Newsletter />
        </div>
      </div>
      <div className="border-t border-paper/20 px-5 pb-8 pt-12 md:px-10 md:pt-16">
        <div className="flex flex-col justify-between gap-12 md:flex-row">
          <Link to="/" aria-label="Designer Diary home" className="self-start"><Logo light className="h-24 md:h-40" /></Link>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-12 gap-y-10 sm:grid-cols-3 lg:gap-x-20">
            {columns.map(([title, links]) => (
              <div key={title}>
                <h3 className="mb-4 text-xs text-paper/70">{title}</h3>
                <ul className="space-y-3 text-sm">{links.map(([n, to]) => <li key={to}><Link to={to} className="hover:underline">{n}</Link></li>)}</ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="mt-16 flex flex-wrap items-center justify-between gap-4 text-xs text-paper/70">
          <p>© {new Date().getFullYear()} Designer Diary. Prices in INR.</p>
          <ul className="flex gap-5">{socials.map(([n, u]) => <li key={n}><a href={u!} target="_blank" rel="noreferrer" className="hover:underline">{n}</a></li>)}</ul>
        </div>
      </div>
    </footer>
  );
}
