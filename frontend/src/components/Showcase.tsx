import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { inr } from '../lib/format';
import { useStore } from '../context/Store';
import { useFaqs } from '../lib/faqs';
import { MEDIA } from '../lib/media';
import { ParallaxImage, Reveal, ScrollWords, SplitText } from './Motion';
import { Video } from './Video';

const MOTION = '(prefers-reduced-motion: no-preference)';
/* public/logo.png: its size, and the solid block (the stem of the "D") the camera flies into, as fractions. */
const MARK = { ratio: 1000 / 545, x: 0.192, y: 0.792, w: 0.04, h: 0.23 };

/** Pinned section: the mark grows until the whole screen turns dark. */
export function ZoomIntro() {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const mm = gsap.matchMedia(ref);
    mm.add(MOTION, () => {
      const mark = ref.current!.querySelector<HTMLElement>('[data-mark]')!;
      const width = () => mark.offsetWidth;
      const height = () => width() / MARK.ratio;
      const scale = () => 1.2 * Math.max(window.innerWidth / (MARK.w * width()), window.innerHeight / (MARK.h * height()));
      gsap.timeline({ scrollTrigger: { trigger: ref.current, start: 'top top', end: '+=180%', scrub: 0.5, pin: true, invalidateOnRefresh: true } })
        .to(mark, { scale, x: () => (0.5 - MARK.x) * width(), y: () => (0.5 - MARK.y) * height(), ease: 'power2.in', duration: 1 }, 0)
        .to('[data-left]', { xPercent: -140, opacity: 0, duration: 0.55 }, 0.1)
        .to('[data-right]', { xPercent: 140, opacity: 0, duration: 0.55 }, 0.1)
        .to('[data-cover]', { opacity: 1, duration: 0.15 }, 0.88);
    });
    return () => mm.revert();
  }, []);
  return (
    <section ref={ref} aria-label="Dressed for every page" className="relative h-screen min-h-[520px] overflow-hidden bg-paper">
      <div className="grid h-full grid-rows-[1fr_auto_1fr] items-center justify-items-center gap-6 px-5 md:grid-cols-[1fr_auto_1fr] md:grid-rows-1 md:gap-10">
        <p data-left className="self-end text-3xl font-medium tracking-tight md:self-center md:justify-self-end md:text-5xl">Dressed for</p>
        <div data-mark className="w-[min(72vw,460px)] md:w-[min(38vw,560px)]" style={{ transformOrigin: `${MARK.x * 100}% ${MARK.y * 100}%` }}>
          <img src="/logo.png" alt="Designer Diary" width={1000} height={545} className="block h-auto w-full max-w-none" />
        </div>
        <p data-right className="self-start text-3xl font-medium tracking-tight md:self-center md:justify-self-start md:text-5xl">every page.</p>
      </div>
      <div data-cover aria-hidden className="dot-grid pointer-events-none absolute inset-0 bg-ink opacity-0" />
    </section>
  );
}

function Orbit() {
  const ring = (size: string, seconds: number, items: string[]) => (
    <div className={`orbit absolute rounded-full border border-white/10 ${size}`} style={{ animationDuration: `${seconds}s` }}>
      {items.map((t, i) => {
        const a = (i / items.length) * Math.PI * 2;
        return (
          <span key={t} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${50 + 50 * Math.cos(a)}%`, top: `${50 + 50 * Math.sin(a)}%` }}>
            <span className="orbit-back block whitespace-nowrap rounded-full border border-white/15 bg-ink px-3 py-1.5 text-[11px]" style={{ animationDuration: `${seconds}s` }}>{t}</span>
          </span>
        );
      })}
    </div>
  );
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-white/[0.04]">
      {ring('h-[44%] aspect-square', 22, ['Bag', 'WhatsApp'])}
      {ring('h-[76%] aspect-square', 34, ['Order ID', 'Confirm', 'Delivery'])}
      <img src="/apple-touch-icon.png" alt="Designer Diary" className="h-16 w-16 rounded-2xl" />
    </div>
  );
}

/** Dark chapter: one piece grows into view, then three reasons to shop. */
export function DarkShowcase() {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const mm = gsap.matchMedia(ref);
    mm.add(MOTION, () => {
      gsap.fromTo('[data-card]', { scale: 0.25, opacity: 0, yPercent: 40 }, { scale: 1, opacity: 1, yPercent: 0, ease: 'none',
        scrollTrigger: { trigger: '[data-stage]', start: 'top 90%', end: 'center 50%', scrub: true } });
    });
    return () => mm.revert();
  }, []);
  const columns = [
    ['Made to mix.', 'Shirts, tees and totes that layer together, so one new piece goes a long way.',
      <img src={MEDIA.detail} alt="Neutral-toned clothes on hangers" loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-125" />],
    ['One shop. Every mood.', 'Soft colour for slow days, sharp styling for the loud ones.',
      <div className="grid h-full grid-cols-2 grid-rows-2 gap-px">{MEDIA.looks.map((s) => <img key={s} src={s} alt="" loading="lazy" className="h-full min-h-0 w-full object-cover" />)}</div>],
    ['Order on WhatsApp.', 'Send your bag in one message. We confirm it and share the payment details.', <Orbit />],
  ] as const;
  return (
    <section ref={ref} className="dot-grid overflow-hidden bg-ink text-paper">
      <div data-stage className="flex min-h-[85vh] items-center justify-center">
        <Link data-card to="/shop" aria-label="Shop all" className="block w-[min(46vw,300px)] border-4 border-white/20">
          <Video {...MEDIA.videos.portrait} label="Woman in white smiling against a purple backdrop" className="aspect-[3/4] w-full" />
        </Link>
      </div>
      <div className="wrap pb-28">
        <div className="grid gap-12 md:grid-cols-3 md:gap-8">
          {columns.map(([title, text, visual], i) => (
            <Reveal key={title} delay={i * 0.12} className="group">
              <h2 className="mb-5 text-2xl font-medium lg:text-3xl">{title}</h2>
              <div className="aspect-square overflow-hidden border border-white/10">{visual}</div>
              <p className="mt-5 max-w-sm text-sm text-paper/60">{text}</p>
            </Reveal>
          ))}
        </div>
        <div className="mt-16 text-center"><Link to="/shop" className="btn-light">Shop everything <span aria-hidden>→</span></Link></div>
      </div>
    </section>
  );
}

export function ImageBand() {
  return (
    <section className="relative h-[90vh] min-h-[480px] text-paper">
      <ParallaxImage src={MEDIA.editorial} alt="Clothing rails with neutral-toned pieces" className="absolute inset-0" eager />
      <div className="absolute inset-0 bg-ink/35" />
      <h2 className="relative flex h-full items-center justify-center px-5 text-center text-3xl font-medium md:text-6xl"><SplitText text="From wishlist to wardrobe. Styled your way." /></h2>
    </section>
  );
}

export function TwoWays() {
  const cards = [
    ['browse', 'video', 'You build the look.', 'Filter by size, colour and price, save favourites and add them to your bag.', 'Start shopping', '/shop'],
    ['order', MEDIA.order, 'We confirm it with you.', 'Place the order on WhatsApp and talk to a real person before you pay.', 'How ordering works', '/faqs'],
  ] as const;
  return (
    <section className="wrap py-24 md:py-32">
      <h2 className="display"><SplitText text="Shop it yourself." className="block" /><SplitText text="Or ask us anything." className="block" delay={0.2} /></h2>
      <p className="mt-5 max-w-sm text-sm text-mute">One store, two easy steps: pick your pieces here, then finish the conversation on WhatsApp.</p>
      <div className="mt-14 grid gap-14 md:grid-cols-2 md:gap-8">
        {cards.map(([tag, img, title, text, cta, to], i) => (
          <article key={tag}>
            <Link to={to} aria-label={cta} className="block">
              {img === 'video' ? <Video {...MEDIA.videos.street} label="Women in pastel outfits taking selfies" className="aspect-[4/5] w-full" />
                : <ParallaxImage src={img} alt="" className="aspect-[4/5]" />}
            </Link>
            <Reveal delay={i * 0.1}>
              <p className="eyebrow mt-6 text-mute">{tag}</p>
              <h3 className="mt-2 text-2xl font-medium md:text-3xl">{title}</h3>
              <p className="mt-3 max-w-md text-sm text-mute">{text}</p>
              <Link to={to} className="link mt-4 inline-block text-sm font-medium">{cta} →</Link>
            </Reveal>
          </article>
        ))}
      </div>
    </section>
  );
}

function CountUp({ value, format = String }: { value: number; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const mm = gsap.matchMedia(ref);
    mm.add(MOTION, () => {
      const el = ref.current!;
      const n = { v: 0 };
      gsap.to(n, { v: value, duration: 1.6, ease: 'power2.out', onUpdate: () => { el.textContent = format(Math.round(n.v)); },
        scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
    });
    return () => mm.revert();
  }, [value, format]);
  return <span ref={ref}>{format(value)}</span>;
}

export function Numbers() {
  const { categories, settings } = useStore();
  const free = settings?.freeShippingThreshold;
  const stats = [
    categories.length ? { value: categories.length, text: 'collections to mix and match' } : null,
    free != null ? { value: free, format: inr, text: 'order value for free shipping' }
      : settings ? { value: settings.shippingFee, format: inr, text: 'shipping per order' } : null,
    { value: 3, text: 'steps: bag, details, WhatsApp' },
  ].filter((s) => s !== null);
  return (
    <section className="wrap pb-24">
      <h2 className="display"><SplitText text="The look you love." className="block" /><SplitText text="A price that fits." className="block" delay={0.2} /></h2>
      <dl className="mt-14 grid gap-8 md:grid-cols-3">
        {stats.map((s) => (
          <div key={s.text} className="flex flex-col border-t border-ink/30 pt-5">
            <dt className="order-2 mt-1 text-sm text-mute">{s.text}</dt>
            <dd className="text-4xl font-medium md:text-5xl"><CountUp value={s.value} format={s.format} /></dd>
          </div>
        ))}
      </dl>
      <div className="mt-12 flex flex-wrap items-center justify-between gap-5">
        <p className="max-w-md text-sm text-mute">Contemporary pieces made for real wardrobes, with a person to talk to before you pay.</p>
        <Link to="/shop" className="btn-dark">Shop now</Link>
      </div>
    </section>
  );
}

export function Statement() {
  return (
    <section className="wrap py-24 md:py-36">
      <ScrollWords text="Your wardrobe is a diary. Every shirt, tee and tote is a page, and you decide what it says." className="max-w-4xl text-3xl font-medium leading-tight tracking-tight md:text-5xl" />
      <p className="mt-6 text-sm text-mute">Designer Diary</p>
    </section>
  );
}

export function HomeFaq() {
  const faqs = useFaqs();
  const notes = [
    ['Shipping', 'See charges, free shipping and how your parcel reaches you.', '/shipping-policy'],
    ['Returns', 'Read how returns and refunds work before you order.', '/returns-policy'],
    ['Talk to us', 'Sizing or styling doubt? Send us your question.', '/contact'],
  ] as const;
  return (
    <section className="wrap py-24">
      <div className="grid gap-10 md:grid-cols-[1fr_1.2fr] md:gap-20">
        <div>
          <h2 className="display"><SplitText text="Women’s shirts, tees, totes and accessories" /></h2>
          <p className="mt-5 max-w-sm text-sm text-mute">Affordable, contemporary fashion for everyday dressing, ordered simply on WhatsApp.</p>
        </div>
        <div className="divide-y divide-line self-start border-y border-line">
          {faqs.map(([q, a]) => (
            <details key={q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium md:text-base [&::-webkit-details-marker]:hidden">
                {q}<span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-full border border-line transition group-open:rotate-45">+</span>
              </summary>
              <p className="faq-answer mt-3 pr-10 text-sm text-mute">{a}</p>
            </details>
          ))}
        </div>
      </div>
      <div className="mt-20 grid gap-8 border-t border-line pt-10 md:grid-cols-3">
        {notes.map(([title, text, to]) => (
          <Reveal key={title}>
            <h3 className="text-2xl font-medium">{title}</h3>
            <p className="mt-3 max-w-xs text-sm text-mute">{text}</p>
            <Link to={to} className="link mt-3 inline-block text-sm">Learn more</Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
