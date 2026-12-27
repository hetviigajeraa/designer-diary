import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, message } from '../lib/api';
import { useStore } from '../context/Store';
import { MEDIA } from '../lib/media';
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
    <form onSubmit={submit} className="mx-auto flex w-full max-w-lg flex-col gap-2 sm:flex-row sm:rounded-full sm:bg-paper sm:p-1.5 sm:shadow-2xl sm:shadow-ink/30 sm:focus-within:ring-4 sm:focus-within:ring-blush/50">
      <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email address" aria-label="Email address"
        className="min-h-13 w-full min-w-0 rounded-full bg-paper px-6 text-base text-ink placeholder:text-mute/70 focus:outline-none focus-visible:outline-2 focus-visible:outline-blush sm:min-h-12 sm:bg-transparent sm:focus-visible:outline-none md:text-sm" />
      <button className="btn min-h-13 shrink-0 bg-ink px-8 text-paper hover:bg-rouge sm:min-h-12" disabled={busy}>{busy ? 'Joining…' : <>Subscribe <span aria-hidden>→</span></>}</button>
    </form>
  );
}

export function Footer() {
  const { settings } = useStore();
  const socials = [['Instagram', settings?.instagramUrl], ['Facebook', settings?.facebookUrl], ['Pinterest', settings?.pinterestUrl]].filter(([, u]) => u);
  const links: (readonly [string, string])[] = [
    ['Shop all', '/shop'], ['New arrivals', '/new-arrivals'], ...COLLECTIONS, ['About', '/about'], ['My account', '/account'],
    ['Contact', '/contact'], ['FAQs', '/faqs'], ['Shipping', '/shipping-policy'], ['Returns & refunds', '/returns-policy'],
    ['Privacy', '/privacy-policy'], ['Terms', '/terms'],
  ];
  return (
    <footer className="relative flex min-h-[60vh] overflow-hidden bg-wine text-paper">
      <img src={MEDIA.footer} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-ink/30" />
      <div className="wrap relative flex flex-col items-center justify-center pb-8 pt-16 text-center">
        <Logo light className="h-auto w-40 md:w-48" />
        <p className="mt-5 text-sm text-paper/85">Everyday style, written your way.</p>
        <Link to="/shop" className="btn mt-8 bg-ink/80 text-paper hover:bg-paper hover:text-ink">Shop the collection</Link>
        <nav aria-label="Footer" className="mt-12">
          <ul className="flex max-w-4xl flex-wrap justify-center gap-x-7 gap-y-3 text-sm">
            {links.map(([n, to]) => <li key={to}><Link to={to} className="hover:underline">{n}</Link></li>)}
          </ul>
        </nav>
        <ul className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-paper/85">
          {settings?.whatsappNumber && <li><a href={`https://wa.me/${settings.whatsappNumber}`} target="_blank" rel="noreferrer" className="underline">Chat on WhatsApp</a></li>}
          {settings?.contactEmail && <li><a href={`mailto:${settings.contactEmail}`} className="break-all hover:underline">{settings.contactEmail}</a></li>}
          {settings?.contactPhone && <li>{settings.contactPhone}</li>}
          {socials.map(([n, u]) => <li key={n}><a href={u!} target="_blank" rel="noreferrer" className="hover:underline">{n}</a></li>)}
        </ul>
        <p className="mt-12 text-xs text-paper/70">© {new Date().getFullYear()} Designer Diary. Prices in INR.</p>
      </div>
    </footer>
  );
}
