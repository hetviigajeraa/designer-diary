import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../context/Store';
import { useAuth } from '../context/Auth';
import { useScrollLock } from './Motion';

export const COLLECTIONS = [
  ['Hoodies', '/collections/hoodies'], ['Jackets', '/collections/jackets'],
  ['T-Shirts', '/collections/t-shirts'], ['Shirts', '/collections/shirts'],
  ['Tote Bags', '/collections/tote-bags'], ['Accessories', '/collections/accessories'],
] as const;

/** The brand logo (files in frontend/public). Use `light` over photos and dark backgrounds. */
export const Logo = ({ light, className = '' }: { light?: boolean; className?: string }) => (
  <img src={light ? '/logo-white.png' : '/logo.png'} alt="Designer Diary" width={1000} height={545} className={`w-auto object-contain ${className}`} />
);

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" className="h-[22px] w-[22px] fill-none stroke-current" strokeWidth="1.5" aria-hidden><path d={d} /></svg>;

export function Header() {
  const { settings, categories, count, wishlist, setDrawer } = useStore();
  const { session } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [panel, setPanel] = useState<'mega' | 'menu' | 'search' | null>(null);
  const [q, setQ] = useState('');
  useScrollLock(panel === 'menu');

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => setPanel(null), [pathname]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setPanel(null);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);

  const search = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) { navigate(`/search?q=${encodeURIComponent(q.trim())}`); setPanel(null); }
  };
  const clear = pathname === '/' && !scrolled && !panel;
  const nav = 'text-xs font-medium uppercase tracking-[0.08em] hover:opacity-60';

  return (
    <header className="fixed inset-x-0 top-0 z-50" onMouseLeave={() => panel === 'mega' && setPanel(null)}>
      {settings?.announcement && <p className="eyebrow truncate bg-wine px-4 py-2 text-center text-paper">{settings.announcement}</p>}
      <div className={`transition-colors duration-500 ${clear ? 'text-ink' : 'border-b border-line bg-paper/95 text-ink backdrop-blur'}`}>
        <div className="wrap grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-3 md:h-[72px]">
          <div className="flex items-center">
            <button type="button" className="p-1 lg:hidden" aria-label="Menu" aria-expanded={panel === 'menu'} onClick={() => setPanel(panel === 'menu' ? null : 'menu')}>
              <Icon d={panel === 'menu' ? 'M5 5l14 14M19 5 5 19' : 'M3 8h18M3 16h18'} />
            </button>
            <nav className="hidden items-center gap-7 lg:flex" aria-label="Main">
              <button type="button" className={nav} aria-expanded={panel === 'mega'} onMouseEnter={() => setPanel('mega')} onClick={() => setPanel(panel === 'mega' ? null : 'mega')}>Shop ▾</button>
              <NavLink to="/new-arrivals" className={nav}>New In</NavLink>
              <NavLink to="/about" className={nav}>Our Diary</NavLink>
              <NavLink to="/contact" className={nav}>Contact</NavLink>
            </nav>
          </div>
          <Link to="/" aria-label="Designer Diary home"><Logo className="h-[52px] md:h-[62px]" /></Link>
          <div className="flex items-center justify-end gap-3 md:gap-5">
            <button type="button" aria-label="Search" onClick={() => setPanel(panel === 'search' ? null : 'search')}><Icon d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 5 5" /></button>
            <Link to={session ? '/account' : '/login'} aria-label="Account" className="hidden sm:block"><Icon d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9c1-4 4-6 8-6s7 2 8 6" /></Link>
            <Link to="/wishlist" aria-label={`Wishlist, ${wishlist.length} items`} className="relative hidden sm:block"><Icon d="M12 20s-7.5-4.6-9-9.4C2 7.2 4.2 4.5 7.3 4.5c2 0 3.6 1.1 4.7 2.8 1.1-1.7 2.7-2.8 4.7-2.8 3.1 0 5.3 2.7 4.3 6.1C19.5 15.4 12 20 12 20Z" /></Link>
            <button type="button" aria-label={`Bag, ${count} items`} className="relative" onClick={() => setDrawer(true)}>
              <Icon d="M5 8h14l1 13H4L5 8Zm4 2V7a3 3 0 0 1 6 0v3" />
              {count > 0 && <motion.span key={count} initial={{ scale: 0.4 }} animate={{ scale: 1 }} className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-alert px-1 text-[10px] text-white">{count}</motion.span>}
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {panel === 'mega' && (
          <motion.div key="mega" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="hidden border-b border-line bg-paper lg:block">
            <div className="wrap grid grid-cols-[200px_1fr] gap-10 py-8">
              <ul className="space-y-3 text-lg">
                <li><Link to="/shop" className="hover:text-rouge">Shop all</Link></li>
                {COLLECTIONS.map(([n, to]) => <li key={to}><Link to={to} className="hover:text-rouge">{n}</Link></li>)}
              </ul>
              <div className="grid grid-cols-4 gap-4">
                {categories.slice(0, 4).map((c, i) => (
                  <motion.div key={c.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
                    <Link to={`/collections/${c.slug}`} className="group block">
                      <div className="aspect-[4/3] overflow-hidden rounded-xl bg-cream">{c.image_url && <img src={c.image_url} alt="" className="h-full w-full object-cover transition duration-700 group-hover:scale-110" />}</div>
                      <span className="mt-2 block text-sm">{c.name}</span>
                    </Link>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
        {panel === 'search' && (
          <motion.form key="search" role="search" onSubmit={search} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="border-b border-line bg-paper">
            <div className="wrap flex gap-3 py-4">
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} maxLength={80} placeholder="Search hoodies, tees, totes…" aria-label="Search products" className="input" />
              <button className="btn-dark">Search</button>
            </div>
          </motion.form>
        )}
        {panel === 'menu' && (
          <motion.nav key="menu" data-lenis-prevent aria-label="Mobile" initial={{ opacity: 0, x: '-100%' }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: '-100%' }} transition={{ ease: [0.22, 1, 0.36, 1], duration: 0.5 }}
            className="h-[calc(100dvh-6rem)] overflow-y-auto bg-paper px-6 py-6 text-ink lg:hidden">
            {[['Shop All', '/shop'], ['New Arrivals', '/new-arrivals'], ...COLLECTIONS, ['Wishlist', '/wishlist'], [session ? 'My Account' : 'Sign in', session ? '/account' : '/login'], ['Our Diary', '/about'], ['Contact', '/contact'], ['FAQs', '/faqs']].map(([n, to], i) => (
              <motion.div key={to} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.035 }}>
                <Link to={to!} className="block border-b border-line py-3.5 font-serif text-2xl">{n}</Link>
              </motion.div>
            ))}
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
