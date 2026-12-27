import { useEffect, useRef } from 'react';
import { reducedMotion } from './Motion';

/** Silent looping clip. Downloads and plays only while on screen; shows its poster otherwise. */
export function Video({ src, poster, label, className = '' }: { src: string; poster?: string; label: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video || reducedMotion()) return;
    video.muted = true; // required for autoplay
    const watcher = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) void video.play().catch(() => {});
      else video.pause();
    }, { rootMargin: '200px' });
    watcher.observe(video);
    return () => watcher.disconnect();
  }, [src]);
  return <video ref={ref} src={src} poster={poster} aria-label={label} muted loop playsInline preload="none" className={`object-cover ${className}`} />;
}
