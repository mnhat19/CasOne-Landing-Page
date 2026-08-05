import { t } from '../../data/i18n.js';
/* Shared with the hero and download section so the TestFlight invite URL and the
   Android APK click behaviour each exist in exactly one place. iOS is a real
   outbound href rather than a click-time API lookup like Android's, whose APK
   filename changes every release (see androidRelease.js) — which is why only
   that one button is wired up in JS at all. */
import { attachAndroidDownload, TESTFLIGHT_URL } from '../downloadAction.js';

const CONTACT_EMAIL = 'support@casso.vn';
const CASSO_URL = 'https://casso.vn';
const AWWWARDS_URL = 'https://www.awwwards.com/';

const SOCIALS = [
  { key: 'facebook', label: 'Facebook', href: 'https://www.facebook.com/casso.vn' },
  { key: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/casso.vn' },
  { key: 'youtube', label: 'YouTube', href: 'https://www.youtube.com/@casso.vn' },
  { key: 'linkedin', label: 'LinkedIn', href: 'https://www.linkedin.com/company/casso-vn' },
];

export function renderFooterSection(root) {
  const f = t('footer');

  const section = document.createElement('footer');
  section.id = 'footer';
  section.className = 'site-footer';

  /* The portrait is built from TWO stacked copies of the same photo, not one:
     `--sharp` is the untouched image and `--blur` is a heavily blurred copy
     sitting on top of it. Both are masked, but with INVERSE horizontal
     gradients — so moving leftward (inward, away from the right edge) the
     sharp layer fades out exactly as the blurred layer fades in, and then the
     blurred layer itself fades to nothing. That produces a single continuous
     "gets blurrier the further in it goes, until it disappears" transition.
     A single element with one blur cannot do this: filter: blur() applies
     uniformly to the whole element, so a lone layer can fade out across the
     width but cannot also get progressively softer across it. */
  section.innerHTML = `
    <div class="site-footer__portrait" aria-hidden="true">
      <div class="site-footer__portrait-layer site-footer__portrait-layer--sharp"></div>
      <div class="site-footer__portrait-layer site-footer__portrait-layer--blur"></div>
    </div>

    <div class="container site-footer__inner">
      <div class="site-footer__main">
        <div class="site-footer__brand">
          <img class="site-footer__logo" src="/assets/images/logo/casone-logo.webp" alt="CasOne" width="1536" height="1024" />
          <p class="site-footer__tagline">${f.tagline}</p>
        </div>

        <div class="site-footer__cols">
          <div class="site-footer__col site-footer__col--cta">
            <h2 class="site-footer__col-title">${f.ctaLabel}</h2>
            <div class="site-footer__stores">
              <a class="site-footer__store" href="#" data-store="android">
                <img src="/assets/images/store-badges/android.png" alt="" aria-hidden="true" width="250" height="250" />
                <span>
                  <span class="site-footer__store-line1">${f.ctaLine1}</span>
                  <span class="site-footer__store-line2">${f.androidCta}</span>
                </span>
              </a>
              <a
                class="site-footer__store"
                href="${TESTFLIGHT_URL}"
                target="_blank"
                rel="noopener noreferrer"
                data-store="ios"
              >
                <img src="/assets/images/store-badges/ios.png" alt="" aria-hidden="true" width="250" height="250" />
                <span>
                  <span class="site-footer__store-line1">${f.ctaLine1}</span>
                  <span class="site-footer__store-line2">${f.iosCta}</span>
                </span>
              </a>
            </div>
          </div>

          <div class="site-footer__col">
            <h2 class="site-footer__col-title">${f.contactLabel}</h2>
            <a class="site-footer__email link-underline" href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>

            <h2 class="site-footer__col-title site-footer__col-title--spaced">${f.followLabel}</h2>
            <ul class="site-footer__socials" role="list">
              ${SOCIALS.map(
                (s) => `
                <li>
                  <a
                    class="site-footer__social"
                    href="${s.href}"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="${s.label}"
                  >
                    <img src="/assets/images/social/${s.key}.png" alt="" aria-hidden="true" width="512" height="512" loading="lazy" />
                  </a>
                </li>`
              ).join('')}
            </ul>
          </div>

          <div class="site-footer__col">
            <h2 class="site-footer__col-title">${f.ecosystemLabel}</h2>
            <a
              class="site-footer__ecosystem link-underline"
              href="${CASSO_URL}"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>${f.ecosystemLink}</span>
              <svg class="site-footer__arrow" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                <path d="M4 12L12 4M12 4H6M12 4v6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </a>

            <a
              class="site-footer__award"
              href="${AWWWARDS_URL}"
              target="_blank"
              rel="noopener noreferrer"
            >
              <img src="/assets/images/badges/awwwards.webp" alt="${f.awardAlt}" width="1344" height="569" loading="lazy" />
            </a>
          </div>
        </div>
      </div>

      <div class="site-footer__legal">
        <p class="site-footer__parent">${f.parentNote}</p>
        <p class="site-footer__copyright">${f.copyright.replace('{year}', new Date().getFullYear())}</p>
      </div>
    </div>
  `;

  root.appendChild(section);

  // Android only — see the note on the TESTFLIGHT_URL import above.
  attachAndroidDownload(section.querySelector('[data-store="android"]'));
}
