import { gsap, ScrollTrigger } from './gsap.js';

/* Motion policy in one place.

   Two problems this solves.

   1. `prefers-reduced-motion` was only honoured by CSS (see base.css), but almost
      every moving thing on this page is GSAP, which reads no media query. A
      visitor with the OS preference set still got the full scrub, the marquee and
      three infinite phone-screen loops. That is the exact population the setting
      exists for (vestibular triggers, and it is also what iOS Low Power Mode
      users often have on).

   2. The section runways live in CSS custom properties so one token controls both
      the reserved page height and the timeline mapped across it. The JS needs to
      read them rather than re-declare the numbers.

   Nothing here changes desktop defaults: with no preference set, readRunway()
   returns the same values the code used to hardcode. */

/* Reads a unitless numeric custom property off :root.

   Falls back to the desktop literal if the property is missing or unparseable —
   a stylesheet that failed to load should degrade to the old behaviour, not to
   NaN section lengths (which would collapse every pin at once). */
export function readRunway(name, fallback) {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name);
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const reduceQuery =
  typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

export const prefersReducedMotion = () => Boolean(reduceQuery?.matches);

/* Coarse "is this a phone" test, used only to pick cheaper visual settings — never
   to change layout, which is the stylesheet's job via width media queries.
   `pointer: coarse` rather than a width threshold so a narrow desktop window keeps
   the full-fidelity treatment it can afford. */
export const isTouchDevice = () =>
  typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/* Scrub smoothing. GSAP's `scrub: 0.6` means the tween chases the scroll position
   over 0.6s, which is what makes the desktop scroll feel weighted.

   On a touch device that lag fights momentum scrolling: the finger has already
   left the glass and the deck is still catching up, which reads as the page being
   behind the gesture. A shorter catch-up tracks the flick instead. Reduced motion
   gets 0 — the animation still resolves to the correct frame for the scroll
   position, it just stops easing toward it. */
export function scrubValue() {
  if (prefersReducedMotion()) return 0;
  return isTouchDevice() ? 0.3 : 0.6;
}

/* Decorative, self-looping animations (the marquee, the three live phone screens)
   are suppressed entirely under reduced motion: they convey no information that
   the static frame does not, and they are the page's only continuous CPU load. */
export const allowDecorativeLoops = () => !prefersReducedMotion();

/* A reduced-motion visitor should still SEE every section — the scroll-driven
   reveals must land in their finished state rather than never firing. Calling this
   after mount snaps all triggers to their end values instead of animating to them.
   Without it, opacity-from-0 reveals would leave the card fan and its copy
   permanently invisible. */
export function settleForReducedMotion() {
  if (!prefersReducedMotion()) return;
  gsap.globalTimeline.timeScale(200);
  ScrollTrigger.getAll().forEach((st) => {
    if (st.animation) st.animation.progress(1);
  });
  ScrollTrigger.refresh();
}

/* Re-run layout-dependent measurement after an orientation change.

   iOS fires `orientationchange` before the new viewport metrics are readable, and
   Chrome Android fires `resize` several times mid-rotation. Both leave
   ScrollTrigger's pin measurements stale, which shows up as a pinned section
   released at the wrong scroll offset. Debouncing to the far side of the rotation
   and refreshing once is what keeps the pins honest.

   ScrollTrigger already listens for `resize`; this exists for the iOS case where
   the useful signal arrives on `visualViewport` instead, and to coalesce Android's
   burst into a single refresh. */
export function watchViewportChanges() {
  let timer = null;
  let lastWidth = window.innerWidth;

  /* Rotating a phone changes the page's total height substantially — the mobile
     token overrides retune every section runway and portrait/landscape lay the intro
     grid out differently. Keeping the raw pixel offset therefore lands the visitor
     somewhere unrelated: measured, rotating while reading the brand deck put the
     hero back at the viewport centre.

     So the READING POSITION is restored instead, as a fraction of scrollable height
     — the same approach switchLocale() uses, for the same reason.

     The position has to be tracked CONTINUOUSLY rather than read when the resize
     arrives. Measured: the browser has already reset scrollY to 0 by the time the
     resize event fires (scrollY=4751 before rotation, 0 in the first resize
     handler), and the document height is still in flux for another ~100ms after
     that. So both are cached here off a passive scroll listener and off each
     refresh, which is the only point at which the pre-rotation values still exist.

     `scrollY` is free to read in a scroll handler — it is the scroll offset, not a
     layout query — so this adds no per-frame reflow. The document height is cached
     at refresh time, where ScrollTrigger has just measured layout anyway. */
  let lastScrollY = window.scrollY;
  let cachedScrollable = 0;
  let cachedWidth = window.innerWidth;

  /* Both values are refreshed on every scroll tick, together. Caching the height
     only at load/refresh time was not enough: the pinned sections' spacers change
     the document height as they are created, so a value cached before that is the
     wrong denominator, and pairing the two here guarantees the fraction is always
     computed from one consistent measurement.

     `scrollHeight` IS a layout read, so it is taken at most once per animation frame
     rather than per event — a flick fires dozens of scroll events and an unthrottled
     reflow in that handler is exactly the mobile scroll jank this whole pass is
     trying to remove. */
  let sampling = false;
  const sampleScroll = () => {
    if (sampling) return;
    sampling = true;
    requestAnimationFrame(() => {
      sampling = false;
      /* The width guard has to cover the scrollY read too, not just the height
         read. Rotating fires a scroll event (the browser zeroes scrollY before it
         fires the resize), so an unguarded assignment here overwrote the good
         pre-rotation sample with 0 — measured: the sample correctly held 4751,
         then rotation's own scroll event reset it to 0 microseconds before
         settle() needed it, and the restore computed a fraction of zero.

         Comparing against the width cached alongside the last good sample is what
         distinguishes "the visitor scrolled" from "the viewport changed underneath
         us". Only the former should move the sample. */
      if (window.innerWidth !== cachedWidth) return;
      cachedScrollable = document.documentElement.scrollHeight - window.innerHeight;
      lastScrollY = window.scrollY;
    });
  };

  const cacheMetrics = () => {
    cachedWidth = window.innerWidth;
    cachedScrollable = document.documentElement.scrollHeight - window.innerHeight;
  };

  window.addEventListener('scroll', sampleScroll, { passive: true });

  /* Restoring is gated to touch devices and real orientation changes. On desktop,
     dragging a window edge is a continuous stream of width changes and re-anchoring
     the scroll through it would fight the drag — desktop keeps its existing
     behaviour of simply staying put. */
  const coarse = typeof matchMedia === 'function' ? matchMedia('(pointer: coarse)') : null;
  let sawOrientationChange = false;

  const settle = () => {
    const widthChanged = window.innerWidth !== lastWidth;
    const shouldRestore = widthChanged && (sawOrientationChange || Boolean(coarse?.matches));
    const fraction = shouldRestore && cachedScrollable > 0 ? lastScrollY / cachedScrollable : null;

    lastWidth = window.innerWidth;
    sawOrientationChange = false;
    ScrollTrigger.refresh();
    cacheMetrics();

    if (fraction === null) return;
    // After the refresh, so the restored offset is measured against the NEW
    // pin-spacer heights rather than the pre-rotation ones.
    window.scrollTo(0, Math.round(Math.min(Math.max(fraction, 0), 1) * cachedScrollable));
    lastScrollY = window.scrollY;
    cacheMetrics();
  };

  const schedule = () => {
    clearTimeout(timer);
    // iOS reports stale viewport metrics until after the rotation animation and
    // Chrome Android fires a burst of resizes mid-rotation; one debounced pass on
    // the far side of both is what measures a settled layout.
    timer = setTimeout(settle, 250);
  };

  const onOrientation = () => {
    sawOrientationChange = true;
    schedule();
  };

  window.addEventListener('orientationchange', onOrientation);
  window.addEventListener('resize', schedule);
  // visualViewport catches the iOS cases that never reach `resize` (URL bar,
  // keyboard). Those are height-only, so settle() refreshes without moving scroll.
  window.visualViewport?.addEventListener('resize', schedule);

  cacheMetrics();
  // The load event is where images and web fonts have finally settled the height.
  window.addEventListener('load', cacheMetrics, { once: true });

  return () => {
    clearTimeout(timer);
    window.removeEventListener('scroll', sampleScroll);
    window.removeEventListener('orientationchange', onOrientation);
    window.removeEventListener('resize', schedule);
    window.visualViewport?.removeEventListener('resize', schedule);
  };
}
