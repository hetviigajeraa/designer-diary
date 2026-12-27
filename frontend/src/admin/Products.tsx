import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { adminApi, message } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { inr, slugify } from '../lib/format';
import { useToast } from '../context/Toast';
import { withStockPhotos } from '../lib/media';
import { Area, Field, Select } from '../components/ui';
import { Guard, Pager, Scroll, Title } from './shared';

interface Row {
  id: string; name: string; sku: string; price: number; sale_price: number | null; is_active: boolean;
  is_featured: boolean; is_new_arrival: boolean; is_bestseller: boolean; categories: { name: string };
  product_images: { url: string; sort_order: number }[]; product_variants: { stock: number; is_active: boolean }[];
}
interface Category { id: string; name: string; slug: string; description: string | null; image_url: string | null; sort_order: number; is_active: boolean }

export function Products() {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { data, error, reload } = useAsync(() => adminApi<{ items: Row[]; total: number; pageSize: number }>(`/products?q=${encodeURIComponent(search)}&page=${page}`), [search, page]);
  const remove = async (p: Row) => {
    if (!window.confirm(`Delete “${p.name}”? Products that appear on orders are archived so history is kept.`)) return;
    try {
      const r = await adminApi<{ result: string }>(`/products/${p.id}`, { method: 'DELETE' });
      toast(`Product ${r.result}`); void reload();
    } catch (e) { toast(message(e), true); }
  };
  return (
    <>
      <Title actions={<Link to="/admin/products/new" className="btn-dark btn-sm">Add product</Link>}>Products</Title>
      <form className="mb-4 flex max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); setPage(1); setSearch(q); }}>
        <input className="input" placeholder="Search name or SKU" aria-label="Search products" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn-dark btn-sm">Search</button>
      </form>
      <Guard error={error} loading={!data} retry={reload}>
        <Scroll><table className="table"><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Flags</th><th /></tr></thead>
          <tbody>{data?.items.map((p) => (
            <tr key={p.id}>
              <td><div className="flex items-center gap-3">{p.product_images.length > 0 && <img alt="" className="h-12 w-10 rounded object-cover" src={withStockPhotos([...p.product_images].sort((a, b) => a.sort_order - b.sort_order)[0]!.url)} />}<div><Link className="link font-medium" to={`/admin/products/${p.id}`}>{p.name}</Link><p className="text-xs text-mute">{p.sku}</p></div></div></td>
              <td>{p.categories?.name}</td>
              <td>{inr(p.sale_price ?? p.price)}{p.sale_price && <s className="ml-1 text-xs text-mute">{inr(p.price)}</s>}</td>
              <td>{p.product_variants.filter((v) => v.is_active).reduce((s, v) => s + v.stock, 0)}</td>
              <td className="text-xs">{[!p.is_active && 'Hidden', p.is_featured && 'Featured', p.is_new_arrival && 'New', p.is_bestseller && 'Bestseller'].filter(Boolean).join(', ') || '—'}</td>
              <td><button type="button" className="link text-alert" onClick={() => void remove(p)}>Delete</button></td>
            </tr>
          ))}</tbody></table></Scroll>
        {data && <Pager page={page} total={data.total} size={data.pageSize} onChange={setPage} />}
      </Guard>
    </>
  );
}

type Image = { url: string; storagePath?: string | null; alt?: string | null; color?: string | null };
type VariantRow = { key: string; id?: string | null; sku: string; size: string; color: string; colorHex: string; stock: number; originalStock?: number | null; isActive: boolean };
const isSample = (url: string) => url.startsWith('/art/');
const skuFrom = (s: string) => slugify(s).toUpperCase().slice(0, 40);
const newVariant = (): VariantRow => ({ key: crypto.randomUUID(), sku: '', size: '', color: '', colorHex: '', stock: 0, isActive: true });
const emptyProduct = { name: '', slug: '', description: '', categoryId: '', price: '', salePrice: '', sku: '', isActive: true, isFeatured: false, isNewArrival: true, isBestseller: false };

async function upload(file: File) {
  const form = new FormData();
  form.append('file', file);
  return adminApi<{ url: string; storagePath: string }>('/uploads', { method: 'POST', body: form });
}

export function ProductEditor() {
  const { id } = useParams();
  const isNew = id === 'new';
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState(emptyProduct);
  const [images, setImages] = useState<Image[]>([]);
  const [variants, setVariants] = useState<VariantRow[]>([newVariant()]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const categories = useAsync(() => adminApi<Category[]>('/categories'), []);
  const existing = useAsync(() => (isNew ? Promise.resolve(null) : adminApi<any>(`/products/${id}`)), [id]);

  useEffect(() => {
    const p = existing.data;
    if (p === undefined || (p && p.id !== id)) return;
    if (p) {
      setForm({ name: p.name, slug: p.slug, description: p.description, categoryId: p.category_id, price: String(p.price), salePrice: p.sale_price === null ? '' : String(p.sale_price), sku: p.sku, isActive: p.is_active, isFeatured: p.is_featured, isNewArrival: p.is_new_arrival, isBestseller: p.is_bestseller });
      setImages([...p.product_images].sort((a, b) => a.sort_order - b.sort_order).map((i) => ({ url: i.url, storagePath: i.storage_path, alt: i.alt, color: i.color })));
      setVariants(p.product_variants.map((v: any) => ({ key: v.id, id: v.id, sku: v.sku, size: v.size ?? '', color: v.color ?? '', colorHex: v.color_hex ?? '', stock: v.stock, originalStock: v.stock, isActive: v.is_active })));
    }
    setLoaded(true);
  }, [existing.data, id]);

  const text = (k: 'name' | 'slug' | 'sku' | 'price' | 'salePrice') => ({ value: form[k], error: errors[k], onChange: (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value }) });
  const patch = (key: string, p: Partial<VariantRow>) => setVariants((list) => list.map((v) => (v.key === key ? { ...v, ...p } : v)));
  const move = (i: number, by: number) => setImages((list) => { const next = [...list]; const [x] = next.splice(i, 1); next.splice(i + by, 0, x!); return next; });

  const addFiles = async (files: FileList) => {
    setBusy(true);
    for (const file of Array.from(files)) {
      // The first real photo replaces the sample ones. Nothing changes in the store until Save.
      try { const r = await upload(file); setImages((list) => [...list.filter((i) => !isSample(i.url)), { ...r, alt: form.name }]); }
      catch (e) { toast(`${file.name}: ${message(e)}`, true); }
    }
    setBusy(false);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErrors({});
    const body = { ...form, price: Number(form.price), salePrice: form.salePrice === '' ? null : Number(form.salePrice), images,
      variants: variants.map(({ key: _key, ...v }, i) => ({ ...v, sku: v.sku.trim() || `${form.sku}-${skuFrom(`${v.color} ${v.size}`) || i + 1}`, colorHex: v.colorHex || null })) };
    try {
      await adminApi(isNew ? '/products' : `/products/${id}`, { method: isNew ? 'POST' : 'PUT', body });
      toast('Product saved'); navigate('/admin/products');
    } catch (err) { setErrors((err as { fields?: Record<string, string> }).fields ?? {}); toast(message(err), true); setBusy(false); }
  };

  return (
    <>
      <Title actions={<Link to="/admin/products" className="link text-sm">← Products</Link>}>{isNew ? 'Add product' : 'Edit product'}</Title>
      <Guard error={existing.error ?? categories.error} loading={!loaded || !categories.data} retry={() => { void existing.reload(); void categories.reload(); }}>
        <form onSubmit={submit} className="max-w-5xl space-y-5">
          <section className="card grid gap-4 md:grid-cols-2">
            <Field label="Name *" required {...text('name')} onChange={(e) => setForm({ ...form, name: e.target.value, slug: isNew ? slugify(e.target.value) : form.slug, sku: isNew && form.sku === skuFrom(form.name) ? skuFrom(e.target.value) : form.sku })} />
            <Field label="Slug (URL) *" required {...text('slug')} />
            <Select label="Category *" required value={form.categoryId} error={errors.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
              <option value="">Choose</option>{categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Field label="Product SKU *" required {...text('sku')} />
            <Field label="Price (₹) *" type="number" min="1" step="0.01" required {...text('price')} />
            <Field label="Sale price (₹)" type="number" min="1" step="0.01" {...text('salePrice')} />
            <Area className="md:col-span-2" label="Description" maxLength={5000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <div className="flex flex-wrap gap-5 text-sm md:col-span-2">
              {([['isActive', 'Available in store'], ['isFeatured', 'Featured'], ['isNewArrival', 'New arrival'], ['isBestseller', 'Bestseller']] as const).map(([k, n]) => (
                <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.checked })} />{n}</label>
              ))}
            </div>
          </section>

          <section className="card">
            <h2 className="font-semibold">Images</h2>
            <p className="mb-4 text-xs text-mute">First image is the cover; second shows on hover. JPG, PNG, WebP or AVIF up to 5 MB. Around 1200 × 1500 px works best. Set a colour to show an image only for that colour. Photos marked “Sample” are stock placeholders; your own upload replaces them once you save.</p>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {images.map((img, i) => (
                <div key={img.url} className="relative rounded-xl border border-line p-2">
                  <img src={withStockPhotos(img.url)} alt={img.alt ?? ''} className="aspect-[4/5] w-full rounded-lg object-cover" />
                  {isSample(img.url) && <span className="eyebrow absolute left-4 top-4 rounded-full bg-ink/80 px-3 py-1 text-paper">Sample</span>}
                  <input className="input mt-2 py-2" placeholder="Colour (optional)" aria-label="Image colour" value={img.color ?? ''} onChange={(e) => setImages((l) => l.map((x, n) => (n === i ? { ...x, color: e.target.value } : x)))} />
                  <div className="mt-2 flex justify-between text-xs">
                    <span className="flex gap-3"><button type="button" aria-label="Move earlier" disabled={!i} onClick={() => move(i, -1)}>←</button><button type="button" aria-label="Move later" disabled={i === images.length - 1} onClick={() => move(i, 1)}>→</button></span>
                    <button type="button" className="text-alert" onClick={() => setImages((l) => l.filter((_, n) => n !== i))}>Remove</button>
                  </div>
                </div>
              ))}
              <label className="flex aspect-[4/5] cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-line text-sm text-mute">
                {busy ? 'Working…' : '+ Upload images'}
                <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple className="sr-only" disabled={busy} onChange={(e) => { if (e.target.files?.length) void addFiles(e.target.files); e.target.value = ''; }} />
              </label>
            </div>
          </section>

          <section className="card">
            <h2 className="font-semibold">Variants and stock</h2>
            <p className="mb-4 text-xs text-mute">One row per size and colour combination. Leave size blank for totes and accessories.</p>
            <div className="space-y-3">
              {variants.map((v) => (
                <div key={v.key} className="grid grid-cols-2 items-end gap-2 border-b border-line pb-3 md:grid-cols-[1.5fr_0.7fr_1fr_0.8fr_0.7fr_auto]">
                  <Field label="Variant SKU" placeholder="Automatic" value={v.sku} onChange={(e) => patch(v.key, { sku: e.target.value })} />
                  <Field label="Size" value={v.size} onChange={(e) => patch(v.key, { size: e.target.value })} />
                  <Field label="Colour" value={v.color} onChange={(e) => patch(v.key, { color: e.target.value })} />
                  <Field label="Swatch #hex" pattern="#[0-9A-Fa-f]{6}" placeholder="#000000" value={v.colorHex} onChange={(e) => patch(v.key, { colorHex: e.target.value })} />
                  <Field label="Stock" type="number" min="0" required value={v.stock} onChange={(e) => patch(v.key, { stock: Math.max(0, Math.floor(Number(e.target.value))) })} />
                  <div className="flex items-center gap-3 pb-3 text-xs">
                    <label className="flex items-center gap-1"><input type="checkbox" checked={v.isActive} onChange={(e) => patch(v.key, { isActive: e.target.checked })} />Active</label>
                    <button type="button" className="text-alert disabled:opacity-30" disabled={variants.length === 1} onClick={() => setVariants((l) => l.filter((x) => x.key !== v.key))}>Remove</button>
                  </div>
                </div>
              ))}
            </div>
            <button type="button" className="btn-line btn-sm mt-4" onClick={() => setVariants((l) => [...l, newVariant()])}>Add variant</button>
          </section>
          {Object.keys(errors).length > 0 && <ul role="alert" className="text-sm text-alert">{Object.entries(errors).map(([k, v]) => <li key={k}>{k}: {v}</li>)}</ul>}
          <button className="btn-dark" disabled={busy}>{busy ? 'Please wait…' : 'Save product'}</button>
        </form>
      </Guard>
    </>
  );
}

const emptyCategory = { id: '', name: '', slug: '', description: '', imageUrl: '', sortOrder: 0, isActive: true };
export function Categories() {
  const toast = useToast();
  const { data, error, reload } = useAsync(() => adminApi<Category[]>('/categories'), []);
  const [form, setForm] = useState(emptyCategory);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const { id, ...body } = form;
    try { await adminApi(id ? `/categories/${id}` : '/categories', { method: id ? 'PUT' : 'POST', body }); setForm(emptyCategory); toast('Category saved'); void reload(); }
    catch (err) { toast(message(err), true); }
  };
  const remove = async (c: Category) => {
    if (!window.confirm(`Delete category “${c.name}”?`)) return;
    try { await adminApi(`/categories/${c.id}`, { method: 'DELETE' }); void reload(); } catch (e) { toast(message(e), true); }
  };
  return (
    <>
      <Title>Categories</Title>
      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <Guard error={error} loading={!data} retry={reload}>
          <Scroll><table className="table"><thead><tr><th>Name</th><th>Slug</th><th>Order</th><th>Visible</th><th /></tr></thead><tbody>
            {data?.map((c) => <tr key={c.id}><td>{c.name}</td><td>{c.slug}</td><td>{c.sort_order}</td><td>{c.is_active ? 'Yes' : 'No'}</td>
              <td className="space-x-3"><button type="button" className="link" onClick={() => setForm({ id: c.id, name: c.name, slug: c.slug, description: c.description ?? '', imageUrl: c.image_url ?? '', sortOrder: c.sort_order, isActive: c.is_active })}>Edit</button><button type="button" className="link text-alert" onClick={() => void remove(c)}>Delete</button></td></tr>)}
          </tbody></table></Scroll>
        </Guard>
        <form onSubmit={save} className="card h-fit space-y-3">
          <h2 className="font-semibold">{form.id ? 'Edit category' : 'New category'}</h2>
          <Field label="Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value, slug: form.id ? form.slug : slugify(e.target.value) })} />
          <Field label="Slug" required value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
          <Area label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <Field label="Image URL" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} />
          <label className="block text-xs text-mute">or upload<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="mt-1 block text-sm" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { const r = await upload(f); setForm((x) => ({ ...x, imageUrl: r.url })); } catch (err) { toast(message(err), true); } }} /></label>
          <Field label="Sort order" type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: Math.floor(Number(e.target.value)) })} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />Visible in store</label>
          <div className="flex gap-2"><button className="btn-dark btn-sm">Save</button>{form.id && <button type="button" className="btn-line btn-sm" onClick={() => setForm(emptyCategory)}>Cancel</button>}</div>
        </form>
      </div>
    </>
  );
}
