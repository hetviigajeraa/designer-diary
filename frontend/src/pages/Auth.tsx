import { MEDIA } from '../lib/media';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { phoneOtpEnabled, supabase } from '../lib/supabase';
import { message } from '../lib/api';
import { useSeo } from '../lib/seo';
import { useAuth } from '../context/Auth';
import { Empty, Field } from '../components/ui';

function Shell({ title, children }: { title: string; children: ReactNode }) {
  useSeo({ title, noindex: true });
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:block"><img src={MEDIA.story} alt="" className="absolute inset-0 h-full w-full object-cover" /></div>
      <div className="flex items-center justify-center px-5 pb-16 pt-36">
        <div className="w-full max-w-sm space-y-6"><h1 className="title font-serif italic">{title}</h1>{children}</div>
      </div>
    </div>
  );
}

const useFrom = () => (useLocation().state as { from?: string } | null)?.from ?? '/account';
const toE164 = (raw: string) => {
  const digits = raw.replace(/\D/g, '').replace(/^(91(?=\d{10}$)|0)/, '');
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null;
};

function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const run = async (job: () => Promise<void>) => {
    setBusy(true); setError(''); setNotice('');
    try { await job(); } catch (e) { setError(message(e)); } finally { setBusy(false); }
  };
  const feedback = <>{error && <p role="alert" className="text-sm text-alert">{error}</p>}{notice && <p role="status" className="rounded-lg bg-cream p-3 text-sm">{notice}</p>}</>;
  return { busy, run, setNotice, feedback };
}

export function Login() {
  const { session } = useAuth();
  const from = useFrom();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'email' | 'phone'>('email');
  const [form, setForm] = useState({ email: '', password: '', phone: '' });
  const { busy, run, setNotice, feedback } = useSubmit();
  if (session) return <Navigate to={from} replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      if (mode === 'email') {
        const { error } = await supabase.auth.signInWithPassword({ email: form.email, password: form.password });
        if (error) throw error;
      } else {
        const phone = toE164(form.phone);
        if (!phone) throw new Error('Enter a valid 10-digit Indian mobile number.');
        const { error } = await supabase.auth.signInWithOtp({ phone });
        if (error) throw error;
        navigate('/verify', { state: { phone, from } });
      }
    });
  };
  const reset = () => void run(async () => {
    if (!form.email) throw new Error('Enter your email above first.');
    const { error } = await supabase.auth.resetPasswordForEmail(form.email, { redirectTo: `${window.location.origin}/account/profile` });
    if (error) throw error;
    setNotice('If an account exists for that email, a reset link is on its way.');
  });

  return (
    <Shell title="Welcome back">
      {phoneOtpEnabled && <div className="flex gap-2">{(['email', 'phone'] as const).map((m) => <button key={m} type="button" aria-pressed={mode === m} className={`chip ${mode === m ? 'chip-on' : ''}`} onClick={() => setMode(m)}>{m === 'email' ? 'Email' : 'Phone OTP'}</button>)}</div>}
      <form onSubmit={submit} className="space-y-4">
        {mode === 'email' ? (
          <>
            <Field label="Email" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Field label="Password" type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <button type="button" className="link text-xs" onClick={reset}>Forgot password?</button>
          </>
        ) : <Field label="Mobile number" type="tel" autoComplete="tel" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />}
        {feedback}
        <button className="btn-dark w-full" disabled={busy}>{busy ? 'Please wait…' : mode === 'email' ? 'Sign in' : 'Send code'}</button>
      </form>
      <p className="text-sm">New here? <Link to="/register" state={{ from }} className="link">Create an account</Link></p>
    </Shell>
  );
}

export function Register() {
  const { session } = useAuth();
  const from = useFrom();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const { busy, run, setNotice, feedback } = useSubmit();
  if (session) return <Navigate to={from} replace />;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const { data, error } = await supabase.auth.signUp({ email: form.email, password: form.password,
        options: { data: { full_name: form.name.trim() }, emailRedirectTo: `${window.location.origin}/account` } });
      if (error) throw error;
      if (!data.session) setNotice('Check your email and follow the confirmation link to finish signing up.');
    });
  };
  return (
    <Shell title="Start your diary">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Full name" autoComplete="name" required minLength={2} maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Field label="Email" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Field label="Password (at least 8 characters)" type="password" autoComplete="new-password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        {feedback}
        <button className="btn-dark w-full" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
      </form>
      <p className="text-sm">Already registered? <Link to="/login" state={{ from }} className="link">Sign in</Link></p>
      {phoneOtpEnabled && <p className="text-sm">Prefer your phone? <Link to="/login" state={{ from }} className="link">Use a one-time code</Link></p>}
    </Shell>
  );
}

export function Verify() {
  const { session } = useAuth();
  const state = useLocation().state as { phone?: string; from?: string } | null;
  const [code, setCode] = useState('');
  const { busy, run, setNotice, feedback } = useSubmit();
  if (session) return <Navigate to={state?.from ?? '/account'} replace />;
  if (!phoneOtpEnabled || !state?.phone) return <div className="pt-32"><Empty title="Nothing to verify" text="Start from the sign-in page." to="/login" action="Sign in" /></div>;
  const phone = state.phone;
  return (
    <Shell title="Enter your code">
      <p className="text-sm text-mute">Sent to {phone}</p>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void run(async () => { const { error } = await supabase.auth.verifyOtp({ phone, token: code, type: 'sms' }); if (error) throw error; }); }}>
        <Field label="One-time code" inputMode="numeric" autoComplete="one-time-code" required minLength={4} maxLength={8} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
        {feedback}
        <button className="btn-dark w-full" disabled={busy}>Verify</button>
      </form>
      <button type="button" className="link text-sm" disabled={busy} onClick={() => void run(async () => { const { error } = await supabase.auth.signInWithOtp({ phone }); if (error) throw error; setNotice('A new code is on its way.'); })}>Resend code</button>
    </Shell>
  );
}
