import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Link } from 'react-router-dom';

type Base = { label: string; error?: string; className?: string };
function Wrap({ id, label, error, className, children }: Base & { id: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      {children}
      {error && <p id={`${id}-err`} role="alert" className="mt-1 text-xs text-alert">{error}</p>}
    </div>
  );
}
export function Field({ label, error, className, ...p }: Base & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return <Wrap {...{ id, label, error, className }}><input id={id} className="input" aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} {...p} /></Wrap>;
}
export function Area({ label, error, className, ...p }: Base & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return <Wrap {...{ id, label, error, className }}><textarea id={id} className="input min-h-24" aria-invalid={!!error} {...p} /></Wrap>;
}
export function Select({ label, error, className, children, ...p }: Base & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return <Wrap {...{ id, label, error, className }}><select id={id} className="input" aria-invalid={!!error} {...p}>{children}</select></Wrap>;
}
export const Loader = ({ text = 'Loading' }: { text?: string }) => (
  <div role="status" className="flex min-h-[40vh] flex-col items-center justify-center gap-4">
    <span className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-wine" />
    <span className="eyebrow text-mute">{text}</span>
  </div>
);
export function Empty({ title, text, to, action, onAction }: { title: string; text?: string; to?: string; action?: string; onAction?: () => void }) {
  return (
    <div className="flex min-h-[35vh] flex-col items-center justify-center gap-4 px-6 text-center">
      <h2 className="font-serif text-3xl italic">{title}</h2>
      {text && <p className="max-w-md text-sm text-mute">{text}</p>}
      {to && <Link to={to} className="btn-dark">{action}</Link>}
      {onAction && <button type="button" onClick={onAction} className="btn-dark">{action}</button>}
    </div>
  );
}
export const PageHead = ({ eyebrow, title, text }: { eyebrow?: string; title: string; text?: string | null }) => (
  <header className="wrap pb-8 pt-32 md:pt-40">
    {eyebrow && <p className="eyebrow mb-3 text-rouge">{eyebrow}</p>}
    <h1 className="display">{title}</h1>
    {text && <p className="mt-4 max-w-xl text-mute">{text}</p>}
  </header>
);
export const Quantity = ({ value, max = 10, onChange, disabled }: { value: number; max?: number; onChange: (n: number) => void; disabled?: boolean }) => (
  <div className="inline-flex items-center rounded-full border border-line">
    <button type="button" aria-label="Decrease quantity" className="h-10 w-10" disabled={disabled || value <= 1} onClick={() => onChange(value - 1)}>−</button>
    <span className="w-8 text-center text-sm tabular-nums" aria-live="polite">{value}</span>
    <button type="button" aria-label="Increase quantity" className="h-10 w-10 disabled:opacity-30" disabled={disabled || value >= Math.min(max, 10)} onClick={() => onChange(value + 1)}>+</button>
  </div>
);
