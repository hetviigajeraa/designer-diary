import { withStockPhotos } from './media';
import { adminSupabase, supabase } from './supabase';

const BASE = ((import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:4000').replace(/\/$/, '') + '/api';

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string, public fields?: Record<string, string>) { super(message); }
}

interface Options { method?: string; body?: unknown; auth?: 'customer' | 'admin'; headers?: Record<string, string> }

export async function api<T = unknown>(path: string, { method = 'GET', body, auth, headers = {} }: Options = {}): Promise<T> {
  if (auth) {
    const client = auth === 'admin' ? adminSupabase : supabase;
    const { data } = await client.auth.getSession();
    if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
  }
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  let res: Response;
  try {
    res = await fetch(BASE + path, { method, headers, body: isForm ? body : body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError('Could not reach the store. Check your connection and try again.', 0, 'NETWORK');
  }
  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(json.error ?? 'Request failed', res.status, json.code, json.fields);
  // The admin must see and save the stored URLs, so only the storefront gets stock photos
  return (auth === 'admin' ? json : withStockPhotos(json)) as T;
}
export const adminApi = <T = unknown>(path: string, options: Options = {}) => api<T>('/admin' + path, { ...options, auth: 'admin' });
export const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');
