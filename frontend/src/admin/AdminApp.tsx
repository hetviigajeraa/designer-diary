import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, NavLink, Route, Routes } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { adminSupabase } from '../lib/supabase';
import { adminApi, ApiError, message } from '../lib/api';
import { useSeo } from '../lib/seo';
import { Logo } from '../components/Header';
import { Empty, Field, Loader } from '../components/ui';
import { Dashboard } from './Dashboard';
import { Categories, ProductEditor, Products } from './Products';
import { OrderDetail, Orders } from './Orders';
import { CustomerDetail, Customers } from './Customers';
import { Settings } from './Settings';

type State = { status: 'loading' } | { status: 'out' } | { status: 'in' } | { status: 'denied'; reason: string } | { status: 'offline' };

function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    const r = await adminSupabase.auth.signInWithPassword({ email, password });
    if (r.error) setError(r.error.message);
    setBusy(false);
  };
  return (
    <div className="flex min-h-screen items-center justify-center bg-ink px-5">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4">
        <Logo className="mx-auto h-24" />
        <h1 className="eyebrow text-rouge">Store administration</h1>
        <Field label="Admin email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p role="alert" className="text-sm text-alert">{error}</p>}
        <button className="btn-dark w-full" disabled={busy}>Sign in</button>
        <Link to="/" className="link block text-center text-xs">Back to store</Link>
      </form>
    </div>
  );
}

export default function AdminApp() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useSeo({ title: 'Admin', noindex: true });

  useEffect(() => {
    void adminSupabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = adminSupabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // undefined: still reading the saved session. null: signed out.
  const userId = session === undefined ? undefined : session?.user.id ?? null;

  // The server decides who is an admin. This screen only reflects that decision.
  useEffect(() => {
    if (userId === undefined) return;
    if (userId === null) return setState({ status: 'out' });
    let current = true;
    setState({ status: 'loading' });
    adminApi('/me')
      .then(() => { if (current) setState({ status: 'in' }); })
      .catch((e) => {
        if (current) setState(e instanceof ApiError && e.status === 0 ? { status: 'offline' } : { status: 'denied', reason: message(e) });
      });
    return () => { current = false; };
  }, [userId, attempt]);

  const signOut = () => { void adminSupabase.auth.signOut(); };
  if (state.status === 'loading') return <Loader />;
  if (state.status === 'out') return <AdminLogin />;
  if (state.status === 'offline') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-6">
        <Empty title="The store server is not running" text="Open your project folder and double-click start.bat (or run npm run dev:api in a terminal). Keep that window open, then try again." action="Try again" onAction={() => setAttempt((n) => n + 1)} />
        <button type="button" onClick={signOut} className="link text-xs">Sign out</button>
      </div>
    );
  }
  if (state.status === 'denied') return <Empty title="Access denied" text={state.reason} action="Sign out" onAction={signOut} />;

  const links = [['Overview', '/admin'], ['Orders', '/admin/orders'], ['Products', '/admin/products'], ['Categories', '/admin/categories'], ['Customers', '/admin/customers'], ['Settings', '/admin/settings']] as const;
  return (
    <div className="min-h-screen bg-cream/60 lg:grid lg:grid-cols-[230px_1fr]">
      <aside className="sticky top-0 z-40 bg-ink p-4 text-paper lg:h-screen">
        <div className="flex items-center justify-between lg:block"><Logo light className="h-12 lg:h-auto lg:w-full" /><p className="eyebrow text-paper/50 lg:mt-1">Admin</p></div>
        <nav aria-label="Admin" className="mt-4 flex gap-1 overflow-x-auto lg:mt-8 lg:flex-col">
          {links.map(([n, to]) => <NavLink key={to} to={to} end={to === '/admin'} className={({ isActive }) => `whitespace-nowrap rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-paper text-ink' : 'hover:bg-white/10'}`}>{n}</NavLink>)}
          <Link to="/" className="whitespace-nowrap px-3 py-2 text-sm text-paper/60">View store ↗</Link>
          <button type="button" onClick={signOut} className="whitespace-nowrap px-3 py-2 text-left text-sm text-blush">Sign out</button>
        </nav>
      </aside>
      <main className="min-w-0 p-4 md:p-8">
        <Routes>
          <Route path="/admin" element={<Dashboard />} />
          <Route path="/admin/login" element={<Navigate to="/admin" replace />} />
          <Route path="/admin/orders" element={<Orders />} />
          <Route path="/admin/orders/:id" element={<OrderDetail />} />
          <Route path="/admin/products" element={<Products />} />
          <Route path="/admin/products/:id" element={<ProductEditor />} />
          <Route path="/admin/categories" element={<Categories />} />
          <Route path="/admin/customers" element={<Customers />} />
          <Route path="/admin/customers/:id" element={<CustomerDetail />} />
          <Route path="/admin/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
  );
}
