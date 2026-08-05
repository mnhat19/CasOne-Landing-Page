import { t, currentLocale } from '../data/i18n.js';

/* `onLocaleChange` is injected by main.js rather than imported from it.

   navbar.js used to `import { switchLocale } from '../main.js'` while main.js
   imports this module — a genuine circular dependency between the entry point
   and one of its children. It happened to work, but it made the entry module's
   evaluation order load-bearing for no benefit; passing the callback in removes
   the cycle entirely and leaves this module dependent only on the i18n data. */
export function renderNavbar(onLocaleChange) {
  const nav = document.createElement('nav');
  nav.className = 'navbar';
  nav.setAttribute('aria-label', 'Main navigation');

  /* One link list, rendered once, shown by the desktop bar OR by the mobile
     sheet depending on viewport — not two copies. A duplicated list would put a
     second set of the same four anchors in the accessibility tree and in the tab
     order at every width, and would let the two drift apart. The CSS moves this
     single <ul> between the two presentations. */
  const links = [
    // Each anchor jumps to where that section of the page actually STARTS:
    //   intro    -> #hero         (top of the page through the marquee)
    //   feature  -> #intro        (the USP screens, through the brand stack)
    //   download -> #download-cta (the download CTA block)
    //   faq      -> #faq          (last)
    { href: '#hero', label: t('nav.intro') },
    { href: '#intro', label: t('nav.feature') },
    { href: '#download-cta', label: t('nav.download') },
    { href: '#faq', label: t('nav.faq') },
  ];

  nav.innerHTML = `
    <div class="navbar__inner">
      <a href="#hero" class="navbar__logo" aria-label="CasOne">
        <img src="/assets/images/logo/casone-logo.webp" alt="" aria-hidden="true" class="navbar__logo-mark" width="1536" height="1024" />
      </a>

      <!-- Below the desktop breakpoint the four links were simply hidden with
           nothing replacing them, so mobile visitors had no navigation at all.
           This button reveals the same list in a sheet. CSS gives it
           display:none at desktop widths, which also takes it out of the tab
           order, so the desktop bar is unchanged. -->
      <button
        type="button"
        class="navbar__toggle"
        aria-expanded="false"
        aria-controls="navbar-menu"
        aria-label="${t('nav.menuLabel')}"
      >
        <span class="navbar__toggle-box" aria-hidden="true">
          <span class="navbar__toggle-bar"></span>
          <span class="navbar__toggle-bar"></span>
          <span class="navbar__toggle-bar"></span>
        </span>
      </button>

      <div class="navbar__menu" id="navbar-menu">
        <ul class="navbar__links" role="list">
          ${links.map((l) => `<li><a class="navbar__link" href="${l.href}">${l.label}</a></li>`).join('')}
        </ul>
        <div class="navbar__right">
          <div class="lang-toggle" role="group" aria-label="${t('nav.langLabel')}">
            <button type="button" class="lang-toggle__btn" data-lang="vi" aria-pressed="${currentLocale === 'vi'}" lang="vi">Vi</button>
            <button type="button" class="lang-toggle__btn" data-lang="en" aria-pressed="${currentLocale === 'en'}" lang="en">En</button>
          </div>
        </div>
      </div>
    </div>
    <!-- Tap-outside-to-close surface. A sibling rather than a document-level
         listener so closing costs no work while the menu is shut. -->
    <div class="navbar__scrim" hidden></div>
  `;

  document.body.prepend(nav);

  const toggle = nav.querySelector('.navbar__toggle');
  // The sheet itself needs no JS handle: every visual state it has is driven off
  // `data-menu-open` on `nav` by CSS, which is what keeps the open/close animation
  // off the main thread entirely.
  const scrim = nav.querySelector('.navbar__scrim');
  const cleanups = [];

  /* ---------- Mobile menu ----------
     `data-open` on the nav drives every visual bit of this in CSS. The JS owns
     only state, focus and the Escape/outside-tap affordances. */
  const isMenuMode = () => getComputedStyle(toggle).display !== 'none';

  function setMenu(open) {
    nav.dataset.menuOpen = String(open);
    toggle.setAttribute('aria-expanded', String(open));
    scrim.hidden = !open;
    /* Scroll locking is deliberately NOT done by setting overflow:hidden on
       <html> or <body>. Either one makes the scroll root a scroll container,
       which silently kills `position: sticky` for the hero card — the exact bug
       documented in base.css. The sheet is short, opens over a fixed bar, and
       closes on any navigation, so letting the page scroll behind it is both
       safer and less jarring than a lock that would break the hero. */
  }

  toggle.addEventListener('click', () => setMenu(nav.dataset.menuOpen !== 'true'));

  scrim.addEventListener('click', () => {
    setMenu(false);
    toggle.focus();
  });

  const onKeydown = (e) => {
    if (e.key !== 'Escape' || nav.dataset.menuOpen !== 'true') return;
    setMenu(false);
    toggle.focus();
  };
  document.addEventListener('keydown', onKeydown);
  cleanups.push(() => document.removeEventListener('keydown', onKeydown));

  /* If the viewport grows past the breakpoint while the sheet is open, the sheet
     stops being the presentation and the links return to the bar — leaving
     `data-menu-open` set would keep a stale open state (and a live scrim) on a
     desktop layout. */
  const wide = matchMedia('(min-width: 768px)');
  const onWide = () => {
    if (wide.matches) setMenu(false);
  };
  wide.addEventListener('change', onWide);
  cleanups.push(() => wide.removeEventListener('change', onWide));

  setMenu(false);

  // Smooth in-page scrolling for anchor links
  nav.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const targetId = link.getAttribute('href').slice(1);
      const targetEl = document.getElementById(targetId);
      // Always close first: the sheet overlays the page, so scrolling with it
      // still open would animate to a target the visitor cannot see.
      if (isMenuMode()) setMenu(false);
      if (targetEl) {
        e.preventDefault();
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  // Sticky scrolled-state border. Registered on `window`, not on `nav`
  // itself — unlike this element's own click listeners, which die once
  // main.js's mountApp() removes `nav` from the DOM on the next remount,
  // a window-level listener keeps a permanent reference to THIS render's
  // (soon to be detached) `nav` and keeps firing on every scroll forever if
  // never explicitly removed. destroy() (called by mountApp() before the
  // next remount) is what actually stops it.
  //
  // `passive: true` matters more on touch than on desktop: a non-passive scroll
  // listener forces the compositor to wait for JS before it can scroll, which is
  // exactly the stutter that shows up as poor momentum on mobile.
  let scrolled = null;
  const onScroll = () => {
    const next = window.scrollY > 8;
    // Guarded so a scroll tick that does not cross the threshold does no DOM
    // write at all — this fires on every frame of every flick.
    if (next === scrolled) return;
    scrolled = next;
    nav.dataset.scrolled = String(next);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  cleanups.push(() => window.removeEventListener('scroll', onScroll));

  nav.destroy = () => cleanups.splice(0).forEach((fn) => fn());

  // Language toggle: switching locale rebuilds the ENTIRE app (see
  // switchLocale in main.js) — every piece of copy on the page, including
  // this navbar itself, is regenerated from scratch, so there is no local
  // aria-pressed toggling to do here beyond kicking that off. The button
  // that reflects the NEW locale's pressed state is a fresh element created
  // by the next renderNavbar() call, not this one.
  nav.querySelectorAll('.lang-toggle__btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.lang === currentLocale) return;
      onLocaleChange(btn.dataset.lang);
    });
  });

  return nav;
}
