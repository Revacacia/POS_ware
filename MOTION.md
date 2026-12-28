# Selos motion system

Sam's direction (2026-12-28): *"add animations, on scroll, scroll trigger,
on active, on focus, everything."*

CSS-first, no animation library. `src/motion.tsx` holds the only JS:
an IntersectionObserver reveal hook, a `CountUp` number component, and a
modal close-animation hook. Everything else is tokens + keyframes at the
end of `src/styles.css`.

## Tokens

| Token | Value | Used for |
|---|---|---|
| `--t-fast` | 150ms | hover, press, focus, input glow |
| `--t-med` | 240ms | tabs, chips, modals, cart lines, toast |
| `--t-slow` | 350ms | screen transitions, scroll reveals |
| `--ease-out` | `cubic-bezier(.22,.9,.28,1)` | default |
| `--ease-pop` | `cubic-bezier(.2,1.4,.36,1)` | rail pill, badges, PIN dots, qty |

Data-viz runs longer on purpose (bars 650ms, gauge 900ms, count-ups
750ms) because it plays once on arrival, never during checkout. The till
total ticks in 260ms.

## What animates

- **Scroll trigger:** cards, rows, tiles, page heads fade + rise 16px as
  they enter the viewport, staggered 45ms per sibling (capped). A
  MutationObserver arms new nodes (search results, cart lines, screen
  switches) automatically; classes clean up after the reveal so hover
  timing stays fast.
- **Screens:** fade + rise on every rail switch and auth view.
- **Dashboard numbers:** revenue / profit / sales / avg basket / margin /
  payment-mix % count up; hourly bars grow staggered; margin gauge
  sweeps; mix, credit-limit and top-seller bars fill left to right.
- **Rail:** the white active pill slides between icons (vertically on
  desktop, horizontally in the mobile bottom dock); active icon scales.
- **Interactive states:** buttons lift on hover, press to 0.97 on active;
  focus-visible gets an animated amber ring + soft halo; inputs glow on
  focus; category/method/segmented tabs scale when selected; product
  tiles lift with monogram pop; rows tint on hover.
- **Till:** cart lines slide in, collapse out on remove, quantity pops on
  change, grand total ticks to its new value.
- **Modals:** backdrop fades, panel scales/rises in and reverses on close
  (180ms exit, input never blocked longer). Receipt prints in top-down.
- **Feedback:** toast rises with a tick pop; PIN dots pop per digit;
  numpad/PIN keys press-scale; error and variance banners fade in;
  syncing chip and `.skeleton` use a flat opacity pulse (no gradient
  shimmer — the zero-gradients rule still holds).

## Cashier-speed rules

1. Nothing animates longer than 350ms on an interactive path.
2. Animations never block input; modal exits unmount after 180ms.
3. `prefers-reduced-motion` disables all animation/transition, count-ups
   render instantly, and reveal targets are never hidden (the
   `.js-motion` gate means content is visible even if JS/IO fails).
4. Transform/opacity only — no layout animation, no jank.
