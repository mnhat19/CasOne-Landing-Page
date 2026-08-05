/* Stylesheet order is load-bearing and matches the cascade the section rules
   assume: tokens -> base -> shared components -> sections, in page order. Several
   section rules deliberately do NOT restate properties owned by
   global-components.css (see .hero__cta and .download-block__cta, which leave
   background/color to .cta-fill) precisely because they are imported later and
   would otherwise win at equal specificity. */
import './styles/tokens.css';
import './styles/base.css';
import './styles/global-components.css';
import './styles/section-hero.css';
import './styles/section-intro.css';
import './styles/section-download-faq.css';
import './styles/section-footer.css';

import { ScrollTrigger } from './js/gsap.js';
import { settleForReducedMotion, watchViewportChanges } from './js/motion.js';
import { setLocale } from './data/i18n.js';

import { renderNavbar } from './js/navbar.js';
import { renderHeroSections } from './js/sections/hero.js';
import { renderIntroSections } from './js/sections/intro.js';
import { renderDownloadSection } from './js/sections/download.js';
import { renderFaqSection } from './js/sections/faq.js';
import { renderFooterSection } from './js/sections/footer.js';

const app = document.getElementById('app');
let navEl = null;

/* Several components (the hero marquee, MoneyDrop/VoicePay/ResLink's live
   screen loops, the navbar's window scroll listener) start GSAP tweens with
   `repeat: -1`, recursive onComplete loops, or `window`/document-level
   listeners that run for the lifetime of the page BY DEFAULT — none of that
   stops on its own just because the DOM node it targets gets removed. Every
   such component marks its own root element with a `.destroy` method (see
   moneyDropScreen.js, voicePayScreen.js, resLinkScreen.js, hero.js,
   navbar.js) specifically so this function can find and call it before
   tearing the DOM down. Confirmed without this: 4 language toggles left 5
   permanently-running copies of MoneyDrop's recipient-notification loop
   alive at once (resize listener, MutationObserver and all), because
   app.innerHTML = '' only removes DOM nodes — it does not stop a GSAP
   ticker callback or an event listener from continuing to run against a
   now-detached element. */
function destroyMountedComponents() {
  [app, navEl].forEach((container) => {
    if (!container) return;
    container.querySelectorAll('*').forEach((el) => el.destroy?.());
    container.destroy?.();
  });
}

/* Full app (re)bootstrap — every t() call happens once, at markup-build
   time, so there is no reactive re-render path anywhere in the codebase: a
   language switch genuinely has to tear down and rebuild every section, GSAP
   tween and ScrollTrigger from scratch for the new copy to appear. This is
   the one place that runs every render*Section call, so both the initial
   boot and switchLocale (below) share the exact same construction path —
   there is no separate "first load" vs "re-mount" markup. */
function mountApp() {
  destroyMountedComponents();

  app.innerHTML = '';
  navEl?.remove();

  renderHeroSections(app);
  renderIntroSections(app);
  renderDownloadSection(app);
  renderFaqSection(app);
  renderFooterSection(app);

  navEl = renderNavbar(switchLocale);

  /* Reduced motion: the CSS half of the preference only covers CSS animations and
     transitions, and almost nothing here is either. This snaps every scroll-driven
     reveal to its finished state so the sections are all VISIBLE rather than stuck
     at the opacity:0 their timelines start from — without it, honouring the
     preference would hide the card fan entirely. */
  settleForReducedMotion();
}

/* ---------- Language switch ----------
   Called from the navbar's lang-toggle buttons, which receive this function as
   a callback (see renderNavbar). Preserves the user's READING POSITION, not
   their raw scroll pixel offset: vi and en copy are different lengths, so
   section heights shift a little between locales, and restoring the exact old
   scrollY could land mid-way through a different section than the one the user
   was actually looking at. Instead this captures how far down the page they
   were as a FRACTION of the total scrollable height, then re-applies that same
   fraction once the new locale's layout (and its ScrollTrigger pin-spacers) has
   settled — which lands back in the same relative place regardless of how much
   any individual section grew or shrank.

   Every ScrollTrigger instance is killed before tearing down the DOM: they
   hold references to the OLD elements (pins, scrubbed tweens, the swap
   timeline in intro.js), and rebuilding the markup underneath a still-live
   trigger is exactly the kind of stale-reference bug that caused the
   ResLink misalignment fixed earlier — a killed-and-recreated set of
   triggers is the only way to guarantee nothing is holding onto a detached
   node. */
function switchLocale(locale) {
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  const scrollFraction = scrollable > 0 ? window.scrollY / scrollable : 0;

  setLocale(locale);

  ScrollTrigger.getAll().forEach((st) => st.kill());
  mountApp();

  // Two refreshes: the first lets ScrollTrigger measure the new (possibly
  // different-height) sections and pin-spacers immediately after they're
  // added to the DOM; the second runs after a frame so web-font/image
  // metrics that finish loading a beat later (the same class of layout
  // shift the window 'load' refresh below exists to catch) don't leave the
  // restored scroll position measured against a stale height.
  ScrollTrigger.refresh();
  requestAnimationFrame(() => {
    ScrollTrigger.refresh();
    const newScrollable = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo(0, Math.round(scrollFraction * Math.max(newScrollable, 0)));
  });
}

mountApp();

// Recalculate all pinned/scrubbed triggers after full layout (fonts, images) settles.
window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });

/* Orientation changes and the mobile URL bar leave every pin measured against a
   stale viewport. Registered once for the page's lifetime — it is not per-mount
   state, so it deliberately sits outside mountApp(). */
watchViewportChanges();
