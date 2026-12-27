import { useEffect } from 'react';

const SITE = ((import.meta.env.VITE_SITE_URL as string | undefined) ?? '').replace(/\/$/, '');

function meta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.content = content;
}

export const absolute = (url: string) => (url.startsWith('/') ? (SITE || window.location.origin) + url : url);

export function useSeo({ title, description, image, jsonLd, noindex }: {
  title: string; description?: string; image?: string | null; jsonLd?: object; noindex?: boolean;
}) {
  const ld = jsonLd ? JSON.stringify(jsonLd) : '';
  useEffect(() => {
    const full = title.includes('Designer Diary') ? title : `${title} | Designer Diary`;
    const desc = (description || "Contemporary, affordable women's fashion by Designer Diary.").slice(0, 160);
    const url = (SITE || window.location.origin) + window.location.pathname;
    document.title = full;
    meta('name', 'description', desc);
    meta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');
    meta('property', 'og:title', full);
    meta('property', 'og:description', desc);
    meta('property', 'og:url', url);
    meta('property', 'og:image', absolute(image || '/logo.png'));
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) { canonical = document.createElement('link'); canonical.rel = 'canonical'; document.head.appendChild(canonical); }
    canonical.href = url;
    if (!ld) return;
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = ld;
    document.head.appendChild(script);
    return () => script.remove();
  }, [title, description, image, ld, noindex]);
}
