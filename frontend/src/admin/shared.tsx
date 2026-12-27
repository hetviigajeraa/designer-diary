import type { ReactNode } from 'react';
import { Empty, Loader } from '../components/ui';

export const Title = ({ children, actions }: { children: ReactNode; actions?: ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold md:text-3xl">{children}</h1>{actions}</div>
);
export function Guard({ error, loading, retry, children }: { error?: string; loading: boolean; retry: () => unknown; children: ReactNode }) {
  if (error) return <Empty title="Couldn’t load" text={error} action="Retry" onAction={() => void retry()} />;
  if (loading) return <Loader />;
  return <>{children}</>;
}
export const Scroll = ({ children }: { children: ReactNode }) => <div className="overflow-x-auto rounded-2xl border border-line bg-white p-2">{children}</div>;
export function Pager({ page, total, size, onChange }: { page: number; total: number; size: number; onChange: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / size));
  return (
    <div className="mt-4 flex items-center justify-between text-sm">
      <span className="text-mute">{total} total · page {page} of {pages}</span>
      <span className="flex gap-2"><button type="button" className="chip bg-white disabled:opacity-40" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button><button type="button" className="chip bg-white disabled:opacity-40" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button></span>
    </div>
  );
}
