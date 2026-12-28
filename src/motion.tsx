// Selos motion system (Sam, 2026-12-28: "add animations, on scroll, scroll
// trigger, on active, on focus, everything"). CSS-first, no animation
// library: these two small hooks cover what CSS alone cannot —
// IntersectionObserver scroll reveals and number count-ups.
// Rules: 150–350ms, never block input, prefers-reduced-motion wins.
import { useEffect, useRef, useState } from 'react';

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Elements that fade+rise (staggered) when they enter the viewport.
// A MutationObserver picks up nodes added later (cart lines, rows after a
// search, cards after a screen switch) so no screen needs reveal markup.
const REVEAL_SELECTOR = [
  '.dash-greet', '.page-head', '.dash-card', '.panel-flat', '.order',
  '.card', '.product-row', '.customer-row', '.top-row', '.last-row',
  '.login-card', '.login-brand-panel', '.choice-card', '.empty-inline',
].join(',');

/** Call once in the app root. Safe to call in auth screens too. */
export function useScrollReveals() {
  useEffect(() => {
    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') return;
    document.documentElement.classList.add('js-motion');
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('revealed');
            io.unobserve(e.target);
            // Clean up after the reveal so hover/press transitions on the
            // element return to their fast interactive timing.
            window.setTimeout(() => { e.target.classList.remove('reveal-init', 'revealed'); (e.target as HTMLElement).dataset.revealedOnce = '1'; }, 800);
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -4% 0px' },
    );
    const scan = (root: ParentNode) => {
      root.querySelectorAll(REVEAL_SELECTOR).forEach((el, i) => {
        if (el.classList.contains('reveal-init') || (el as HTMLElement).dataset.revealedOnce) return;
        el.classList.add('reveal-init');
        // Stagger siblings a touch; cap so late items never feel slow.
        (el as HTMLElement).style.setProperty('--reveal-delay', `${Math.min(i % 8, 7) * 45}ms`);
        io.observe(el);
      });
    };
    scan(document);
    const mo = new MutationObserver((muts) => {
      for (const mut of muts)
        mut.addedNodes.forEach((n) => {
          if (n instanceof HTMLElement) {
            if (n.matches(REVEAL_SELECTOR)) scan(n.parentNode ?? document);
            else scan(n);
          }
        });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, []);
}

/**
 * Animated number: counts from the previous value to the next with an
 * ease-out curve. First mount counts up from 0 (dashboard stats); later
 * changes tick quickly (till total). Reduced motion renders instantly.
 */
export function CountUp({ value, format, duration = 750 }: {
  value: number;
  format: (n: number) => string;
  duration?: number;
}) {
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? value : 0));
  const from = useRef(prefersReducedMotion() ? value : 0);
  const raf = useRef(0);
  useEffect(() => {
    if (prefersReducedMotion()) { setShown(value); from.current = value; return; }
    const start = performance.now();
    const a = from.current;
    const b = value;
    if (a === b) { setShown(b); return; }
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const v = a + (b - a) * eased;
      setShown(v);
      from.current = v;
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [value, duration]);
  return <>{format(shown)}</>;
}

/**
 * Modal close animation: call `close()` instead of unmounting directly;
 * `closing` adds the exit class and the real unmount happens after the
 * 180ms exit finishes. Input is never blocked longer than that.
 */
export function useClosing(onDone: () => void) {
  const [closing, setClosing] = useState(false);
  const close = () => {
    if (prefersReducedMotion()) { onDone(); return; }
    setClosing(true);
    window.setTimeout(() => { onDone(); setClosing(false); }, 180);
  };
  return { closing, close };
}
