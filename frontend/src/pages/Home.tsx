import { useEffect, useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { api } from '../lib/api';
import { useAsync } from '../lib/hooks';
import { useSeo, absolute } from '../lib/seo';
import type { ProductSummary } from '../lib/types';
import { useStore } from '../context/Store';
import { Video } from '../components/Video';
import { MEDIA } from '../lib/media';
import { ParallaxImage, Reveal, SplitText, reducedMotion } from '../components/Motion';
import { DarkShowcase, HomeFaq, ImageBand, Numbers, Statement, TwoWays, ZoomIntro } from '../components/Showcase';
import { ProductGrid } from '../components/ProductCard';
import { Newsletter } from '../components/Footer';

const flagged = (flag: string) => () => api<{ items: ProductSummary[] }>(`/products?flag=${flag}&limit=4`).then((r) => r.items);

function Hero() {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (reducedMotion()) return;
    const ctx = gsap.context(() => {
      const scrollTrigger = { trigger: ref.current, start: 'top top', end: 'bottom top', scrub: true };
      gsap.to('[data-bg]', { yPercent: 18, ease: 'none', scrollTrigger });
      gsap.to('[data-copy]', { yPercent: -30, opacity: 0, ease: 'none', scrollTrigger });
    }, ref);
    return () => ctx.revert();
  }, []);
  return (
    <section ref={ref} className="relative h-[100svh] min-h-[600px] overflow-hidden bg-wine text-paper">
      <motion.div data-bg className="absolute inset-0" initial={{ scale: 1.2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 1.8, ease: [0.22, 1, 0.36, 1] }}>
        <img src={MEDIA.hero} alt="" className="h-full w-full object-cover" />
        {/* No poster: until the clip has a frame, or if it fails, the photo underneath shows through */}
        <Video src={MEDIA.heroVideo} label="Woman in white dancing against a purple backdrop" className="absolute inset-0 h-full w-full" />
      </motion.div>
      {/* Darkens the lower left, where the text sits, and the top, behind the header */}
      <div className="absolute inset-0 bg-gradient-to-tr from-ink/75 via-ink/20 to-transparent" />
      <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-ink/50 to-transparent" />
      <div data-copy className="wrap relative flex h-full flex-col items-start justify-end pb-16 md:pb-24">
        <motion.p className="eyebrow mb-4 text-blush" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>The new chapter</motion.p>
        <motion.h1 className="display max-w-2xl" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
          Everyday style, <em className="font-serif font-normal text-blush">written your way</em>
        </motion.h1>
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }}>
          <p className="mt-5 max-w-sm text-sm text-paper/85 md:text-base">Shirts, tees, totes and finishing touches for the days you want to remember.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/new-arrivals" className="btn-light">Shop new arrivals</Link>
            <Link to="/shop" className="btn border border-paper hover:bg-paper hover:text-ink">Explore all</Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

function Shelf({ eyebrow, title, to, flag }: { eyebrow: string; title: string; to: string; flag: string }) {
  const { data, loading, error, reload } = useAsync(flagged(flag), [flag]);
  useEffect(() => { ScrollTrigger.refresh(); }, [data]);
  if (data && !data.length) return null;
  return (
    <section className="wrap py-16 md:py-24">
      <div className="mb-10 flex items-end justify-between gap-4">
        <div><p className="eyebrow mb-3 text-rouge">{eyebrow}</p><h2 className="title"><SplitText text={title} /></h2></div>
        <Link to={to} className="link shrink-0 text-sm">View all</Link>
      </div>
      {error ? <p className="text-sm text-mute">{error} <button type="button" className="link" onClick={() => void reload()}>Retry</button></p>
        : <ProductGrid products={data} loading={loading} />}
    </section>
  );
}

function SubscribeCard() {
  const photo = 'absolute hidden aspect-[4/5] w-[clamp(130px,15vw,220px)] overflow-hidden rounded-2xl border-4 border-paper/90 shadow-2xl shadow-ink/40 xl:block';
  return (
    <section className="wrap py-16 md:py-24">
      <div className="relative isolate overflow-hidden rounded-[2rem] bg-linear-to-br from-rouge via-wine to-ink px-5 py-16 text-center text-paper md:py-24">
        <div className="dot-grid absolute inset-0 -z-10 opacity-60" />
        <div className="absolute -top-40 left-1/2 -z-10 h-80 w-[40rem] -translate-x-1/2 rounded-full bg-blush/25 blur-3xl" />
        <div className={`${photo} left-[5%] top-1/2 -translate-y-[60%] -rotate-6`}><img src={MEDIA.subscribe[0]} alt="" loading="lazy" className="h-full w-full object-cover" /></div>
        <div className={`${photo} right-[5%] top-1/2 -translate-y-[40%] rotate-6`}><img src={MEDIA.subscribe[1]} alt="" loading="lazy" className="h-full w-full object-cover" /></div>
        <p className="eyebrow text-blush">The diary list</p>
        <h2 className="display mx-auto mt-4 max-w-xl">Get the next page <em className="font-serif font-normal text-blush">first</em></h2>
        <p className="mx-auto mb-9 mt-5 max-w-sm text-paper/80">New drops and styling notes, straight to your inbox.</p>
        <Newsletter />
      </div>
    </section>
  );
}

export function Home() {
  const { categories, settings } = useStore();
  useSeo({
    title: "Designer Diary — Women's Shirts, Tees, Totes & Accessories",
    description: "Contemporary, affordable women's fashion. Shop shirts, T-shirts, tote bags and accessories, and order on WhatsApp.",
    jsonLd: { '@context': 'https://schema.org', '@type': 'Organization', name: 'Designer Diary', url: absolute('/'), logo: absolute('/logo.png') },
  });
  useEffect(() => { ScrollTrigger.refresh(); }, [categories.length]);

  return (
    <>
      <Hero />
      <Shelf eyebrow="Just in" title="New Arrivals" to="/new-arrivals" flag="new" />

      <section className="wrap py-16">
        <h2 className="title mb-10"><SplitText text="Shop by category" /></h2>
        <div className="grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4">
          {categories.map((c, i) => (
            <Reveal key={c.id} delay={i * 0.08} className={i % 2 ? 'lg:mt-14' : ''}>
              <Link to={`/collections/${c.slug}`} className="group relative block aspect-[3/4] overflow-hidden rounded-2xl bg-cream">
                {c.image_url && <img src={c.image_url} alt="" loading="lazy" className="h-full w-full object-cover transition duration-1000 group-hover:scale-110" />}
                <span className="absolute inset-0 bg-gradient-to-t from-ink/60 to-transparent" />
                <span className="absolute inset-x-5 bottom-5 flex items-end justify-between text-paper">
                  <span className="font-serif text-2xl italic md:text-4xl">{c.name}</span><span aria-hidden className="transition group-hover:translate-x-2">→</span>
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <Shelf eyebrow="Most loved" title="Bestsellers" to="/shop" flag="bestseller" />
      <Shelf eyebrow="Our picks" title="Featured pieces" to="/shop" flag="featured" />

      <section className="bg-cream py-20 md:py-32">
        <div className="wrap grid items-center gap-12 md:grid-cols-2 md:gap-20">
          <ParallaxImage src={MEDIA.story} alt="Person holding a cream tote bag against a pink backdrop" className="aspect-[4/5] rounded-2xl" />
          <Reveal>
            <p className="eyebrow text-rouge">Our diary</p>
            <h2 className="display mt-4">Trendy shouldn’t mean out of reach.</h2>
            <p className="mt-6 max-w-md text-mute">Designer Diary is built around modern everyday dressing: statement pieces, easy layers and accessories that work hard, at prices made for real wardrobes.</p>
            <Link to="/about" className="btn-line mt-8">Read our story</Link>
          </Reveal>
        </div>
      </section>

      <section className="py-20" aria-label="Gallery">
        <div className="wrap mb-8 text-center">
          <h2 className="title font-serif italic">From the diary</h2>
          {settings?.instagramUrl && <a href={settings.instagramUrl} target="_blank" rel="noreferrer" className="link mt-3 inline-block text-sm">Follow us on Instagram</a>}
        </div>
        <div className="grid grid-cols-3 gap-1 lg:grid-cols-6">
          {MEDIA.gallery.map((src, i) => (
            <Reveal key={src} delay={i * 0.06}>
              <a href={settings?.instagramUrl || '/shop'} {...(settings?.instagramUrl ? { target: '_blank', rel: 'noreferrer' } : {})} aria-label="Open gallery image" className="block aspect-square overflow-hidden">
                <img src={src} alt="" loading="lazy" className="h-full w-full object-cover transition duration-700 hover:scale-110" />
              </a>
            </Reveal>
          ))}
        </div>
      </section>

      <ZoomIntro />
      <DarkShowcase />
      <ImageBand />
      <TwoWays />
      <Numbers />
      <Statement />

      <SubscribeCard />

      <HomeFaq />
    </>
  );
}
