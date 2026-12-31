// Writes public/robots.txt and public/sitemap.xml before each build.
import fs from 'node:fs';

for (const file of ['.env', '.env.production']) {
  if (!fs.existsSync(file)) continue;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
const site = (process.env.VITE_SITE_URL || 'http://localhost:5173').replace(/\/$/, '');
const api = process.env.VITE_API_URL?.replace(/\/$/, '');
const paths = ['/', '/shop', '/new-arrivals', '/collections/hoodies', '/collections/jackets', '/collections/shirts', '/collections/t-shirts', '/collections/tote-bags',
  '/collections/accessories', '/about', '/contact', '/faqs', '/shipping-policy', '/returns-policy', '/privacy-policy', '/terms'];

try {
  if (api) {
    for (let page = 1; page <= 100; page++) {
      const res = await fetch(`${api}/api/products?limit=48&page=${page}`, { signal: AbortSignal.timeout(10000) });
      if (!res.ok) break;
      const { items } = await res.json();
      paths.push(...items.map((p) => `/product/${p.slug}`));
      if (items.length < 48) break;
    }
  }
} catch {
  console.warn('Sitemap: API not reachable, writing static pages only.');
}
fs.writeFileSync('public/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `  <url><loc>${site}${p}</loc></url>`).join('\n')}
</urlset>
`);
fs.writeFileSync('public/robots.txt', `User-agent: *
Disallow: /admin
Disallow: /account
Disallow: /checkout
Disallow: /order
Disallow: /cart

Sitemap: ${site}/sitemap.xml
`);
console.log(`SEO files written (${paths.length} URLs)`);
