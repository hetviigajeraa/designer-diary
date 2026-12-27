import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let lenis: Lenis | null = null;
export function SmoothScroll() {
  useEffect(() => {
    if (reducedMotion()) return;
    lenis = new Lenis({ lerp: 0.1 });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis?.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(tick); lenis?.destroy(); lenis = null; };
  }, []);
  return null;
}
export function scrollTop() {
  if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
  window.scrollTo(0, 0);
}
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    lenis?.stop();
    document.body.style.overflow = 'hidden';
    return () => { lenis?.start(); document.body.style.overflow = ''; };
  }, [active]);
}

export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const still = useReducedMotion();
  return (
    <motion.div className={className} initial={still ? false : { opacity: 0, y: 36 }} whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -10% 0px' }} transition={{ duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  );
}

/** Staggered word-by-word headline reveal. */
export function SplitText({ text, className, delay = 0 }: { text: string; className?: string; delay?: number }) {
  const still = useReducedMotion();
  return (
    <span className={className} aria-label={text} role="text">
      {/* The mask is what gets observed: a word starts fully clipped, so observing the word itself would never fire. */}
      {text.split(' ').map((word, i) => (
        <motion.span key={i} aria-hidden initial={still ? false : 'hidden'} whileInView="shown" viewport={{ once: true }}
          className="-mx-[0.08em] -mb-[0.16em] inline-block overflow-hidden px-[0.08em] pb-[0.28em] align-bottom">
          <motion.span className="inline-block" variants={{ hidden: { y: '150%' }, shown: { y: 0 } }}
            transition={{ duration: 0.9, delay: delay + i * 0.07, ease: [0.22, 1, 0.36, 1] }}>
            {word}&nbsp;
          </motion.span>
        </motion.span>
      ))}
    </span>
  );
}

/** Words darken one by one as the reader scrolls. */
export function ScrollWords({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    if (reducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo('span', { opacity: 0.12 }, { opacity: 1, stagger: 0.1, ease: 'none',
        scrollTrigger: { trigger: ref.current, start: 'top 80%', end: 'bottom 45%', scrub: true } });
    }, ref);
    return () => ctx.revert();
  }, [text]);
  return <p ref={ref} className={className}>{text.split(' ').map((w, i) => <span key={i}>{w} </span>)}</p>;
}

/** Image that unmasks on entry and drifts slower than the page. */
export function ParallaxImage({ src, alt, className = '', eager }: { src: string; alt: string; className?: string; eager?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (reducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo('img', { yPercent: -7, scale: 1.16 }, { yPercent: 7, scale: 1.16, ease: 'none',
        scrollTrigger: { trigger: ref.current, start: 'top bottom', end: 'bottom top', scrub: true } });
      if (!eager) gsap.fromTo(ref.current, { clipPath: 'inset(14% 8% 14% 8%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'power3.out',
        scrollTrigger: { trigger: ref.current, start: 'top 85%', once: true } });
    }, ref);
    return () => ctx.revert();
  }, [src, eager]);
  return (
    <div ref={ref} className={`overflow-hidden ${className}`}>
      <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" className="h-full w-full object-cover" />
    </div>
  );
}
