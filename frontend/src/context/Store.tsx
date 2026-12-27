import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, message } from '../lib/api';
import { storage } from '../lib/hooks';
import type { CartItem, Category, Quote, Settings } from '../lib/types';
import { useAuth } from './Auth';
import { useToast } from './Toast';

const CART = 'dd-cart';
const WISH = 'dd-wishlist';

interface Store {
  settings: Settings | null; categories: Category[];
  items: CartItem[]; quote: Quote | null; count: number; busy: boolean; cartError: string | null;
  add: (variantId: string, quantity?: number) => Promise<boolean>;
  setQuantity: (variantId: string, quantity: number) => Promise<void>;
  refreshCart: () => Promise<void>; clearOrdered: (ids: string[]) => void;
  drawer: boolean; setDrawer: (open: boolean) => void;
  wishlist: string[]; toggleWish: (productId: string) => Promise<void>;
}
const Ctx = createContext<Store>(null as unknown as Store);
export const useStore = () => useContext(Ctx);

export function StoreProvider({ children }: { children: ReactNode }) {
  const { session, ready } = useAuth();
  const toast = useToast();
  const userId = session?.user.id ?? null;
  const [settings, setSettings] = useState<Settings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<CartItem[]>(() => storage.get(CART, []));
  const [wishlist, setWishlist] = useState<string[]>(() => storage.get(WISH, []));
  const [quote, setQuote] = useState<Quote | null>(null);
  const [cartError, setCartError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const itemsRef = useRef(items);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const previousUser = useRef<string | null>(null);

  const apply = useCallback((next: CartItem[]) => { itemsRef.current = next; setItems(next); }, []);
  /** Cart writes run one at a time so rapid clicks cannot overwrite each other. */
  const serial = useCallback(<T,>(job: () => Promise<T>): Promise<T> => {
    const next = queue.current.then(job, job);
    queue.current = next.catch(() => {});
    return next;
  }, []);

  useEffect(() => {
    api<Settings>('/settings').then(setSettings).catch(() => {});
    api<Category[]>('/categories').then(setCategories).catch(() => {});
  }, []);

  // Guest data lives in this browser; signed-in data lives in the database. Merge once on sign-in.
  useEffect(() => {
    if (!ready) return;
    const before = previousUser.current;
    previousUser.current = userId;
    if (!userId) {
      if (before) { apply([]); setWishlist([]); storage.set(CART, []); storage.set(WISH, []); }
      return;
    }
    void serial(async () => {
      try {
        const guestCart = storage.get<CartItem[]>(CART, []);
        const cart = guestCart.length
          ? await api<CartItem[]>('/account/cart/merge', { method: 'POST', body: { items: guestCart }, auth: 'customer' })
          : await api<CartItem[]>('/account/cart', { auth: 'customer' });
        storage.set(CART, []);
        apply(cart);
        const guestWish = storage.get<string[]>(WISH, []);
        const wish = await api<string[]>('/account/wishlist/merge', { method: 'POST', body: { productIds: guestWish }, auth: 'customer' });
        storage.set(WISH, []);
        setWishlist(wish);
      } catch (e) { toast(message(e), true); }
    });
  }, [ready, userId, apply, serial, toast]);

  const refreshCart = useCallback(async () => {
    const current = itemsRef.current;
    try {
      const q = await api<Quote>('/cart/quote', { method: 'POST', body: { items: current } });
      if (current === itemsRef.current) { setQuote(q); setCartError(null); }
    } catch (e) { setCartError(message(e)); }
  }, []);
  useEffect(() => { void refreshCart(); }, [items, refreshCart]);

  const write = useCallback(async (variantId: string, quantity: number) => {
    if (userId) {
      const cart = await api<CartItem[]>('/account/cart/item', { method: 'PUT', body: { variantId, quantity }, auth: 'customer' });
      apply(cart);
    } else {
      const others = itemsRef.current;
      const exists = others.some((i) => i.variantId === variantId);
      const next = quantity <= 0 ? others.filter((i) => i.variantId !== variantId)
        : exists ? others.map((i) => (i.variantId === variantId ? { variantId, quantity } : i))
        : [...others, { variantId, quantity }];
      apply(next);
      storage.set(CART, next);
    }
  }, [userId, apply]);

  const change = useCallback((variantId: string, target: (current: number) => number) => serial(async () => {
    setBusy(true);
    try {
      const current = itemsRef.current.find((i) => i.variantId === variantId)?.quantity ?? 0;
      const quantity = target(current);
      if (quantity > 10) { toast('You can order up to 10 of each item.', true); return false; }
      if (quantity > current) {
        const check = await api<Quote>('/cart/quote', { method: 'POST', body: { items: [{ variantId, quantity }] } });
        if (check.lines[0]?.issue) { toast(check.lines[0].issue, true); return false; }
        if (!current && itemsRef.current.length >= 30) { toast('Your bag is full.', true); return false; }
      }
      await write(variantId, quantity);
      return true;
    } catch (e) { toast(message(e), true); return false; }
    finally { setBusy(false); }
  }), [serial, write, toast]);

  const add = useCallback(async (variantId: string, quantity = 1) => {
    const ok = await change(variantId, (c) => c + quantity);
    if (ok) setDrawer(true);
    return ok;
  }, [change]);
  const setQuantity = useCallback(async (variantId: string, quantity: number) => { await change(variantId, () => quantity); }, [change]);
  const clearOrdered = useCallback((ids: string[]) => {
    const next = itemsRef.current.filter((i) => !ids.includes(i.variantId));
    apply(next);
    if (!userId) storage.set(CART, next);
  }, [apply, userId]);

  const toggleWish = useCallback(async (productId: string) => {
    const saved = wishlist.includes(productId);
    const next = saved ? wishlist.filter((id) => id !== productId) : [productId, ...wishlist].slice(0, 60);
    setWishlist(next);
    try {
      if (userId) setWishlist(await api<string[]>(`/account/wishlist/${productId}`, { method: saved ? 'DELETE' : 'PUT', auth: 'customer' }));
      else storage.set(WISH, next);
      toast(saved ? 'Removed from wishlist' : 'Saved to wishlist');
    } catch (e) { setWishlist(wishlist); toast(message(e), true); }
  }, [wishlist, userId, toast]);

  const value = useMemo<Store>(() => ({
    settings, categories, items, quote, busy, cartError, add, setQuantity, refreshCart, clearOrdered, drawer, setDrawer,
    wishlist, toggleWish, count: items.reduce((s, i) => s + i.quantity, 0),
  }), [settings, categories, items, quote, busy, cartError, add, setQuantity, refreshCart, clearOrdered, drawer, wishlist, toggleWish]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
