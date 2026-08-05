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
  nav.innerHTML = `
    <div class="navbar__inner">
      <a href="#hero" class="navbar__logo">
        <img src="/assets/images/logo/casone-logo.webp" alt="CasOne" class="navbar__logo-mark" width="1536" height="1024" />
      </a>
      <ul class="navbar__links" role="list">
        <!-- Reassigned targets (each anchor jumps to where that section of
             the page actually STARTS):
               Introduction -> #hero        (top of the page through the marquee)
               Features     -> #intro       (the USP screens, through the ad stack)
               Downloads    -> #download-cta (the download CTA block, following the ad stack directly — the quotes section that used to sit between them has been removed)
               Questions    -> #faq         (last) -->
        <li><a class="navbar__link" href="#hero">${t('nav.intro')}</a></li>
        <li><a class="navbar__link" href="#intro">${t('nav.feature')}</a></li>
        <li><a class="navbar__link" href="#download-cta">${t('nav.download')}</a></li>
        <li><a class="navbar__link" href="#faq">${t('nav.faq')}</a></li>
      </ul>
      <div class="navbar__right">
        <div class="lang-toggle" role="group" aria-label="Language toggle">
          <button type="button" class="lang-toggle__btn" data-lang="vi" aria-pressed="${currentLocale === 'vi'}" lang="vi">Vi</button>
          <button type="button" class="lang-toggle__btn" data-lang="en" aria-pressed="${currentLocale === 'en'}" lang="en">En</button>
        </div>
      </div>
    </div>
  `;

  document.body.prepend(nav);

  // Smooth in-page scrolling for anchor links
  nav.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const targetId = link.getAttribute('href').slice(1);
      const targetEl = document.getElementById(targetId);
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
  const onScroll = () => {
    nav.dataset.scrolled = window.scrollY > 8 ? 'true' : 'false';
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  nav.destroy = () => {
    window.removeEventListener('scroll', onScroll);
  };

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
