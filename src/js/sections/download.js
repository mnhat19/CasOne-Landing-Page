import { t } from '../../data/i18n.js';
import { attachAndroidDownload, TESTFLIGHT_URL } from '../downloadAction.js';

export function renderDownloadSection(root) {
  const d = t('download');

  const section = document.createElement('section');
  section.id = 'download';

  section.innerHTML = `
    <div class="download-section" id="download-cta">
      <div class="container">
        <!-- The panel photo is set in CSS (see .download-hero) rather than as an
             inline style attribute, so every asset URL in this section lives in
             one place and the markup carries no presentation. -->
        <div class="download-hero">
          <div class="download-hero__scrim"></div>
          <h2 class="download-hero__headline">${d.heroHeadline}</h2>
          <div class="download-grid">
            <a class="download-block__cta cta-fill" href="#" data-store="android">
              <img class="download-block__cta-icon" src="/assets/images/store-badges/android.png" alt="" aria-hidden="true" width="250" height="250" />
              <span class="download-block__cta-text">
                <span class="download-block__cta-line1">${d.android.ctaLine1}</span>
                <span class="download-block__cta-line2">${d.android.ctaLine2}</span>
              </span>
            </a>
            <a
              class="download-block__cta cta-fill"
              href="${TESTFLIGHT_URL}"
              target="_blank"
              rel="noopener noreferrer"
              data-store="ios"
            >
              <img class="download-block__cta-icon" src="/assets/images/store-badges/ios.png" alt="" aria-hidden="true" width="250" height="250" />
              <span class="download-block__cta-text">
                <span class="download-block__cta-line1">${d.ios.ctaLine1}</span>
                <span class="download-block__cta-line2">${d.ios.ctaLine2}</span>
              </span>
            </a>
          </div>
        </div>
      </div>
    </div>
  `;
  root.appendChild(section);

  /* Android only. Wiring BOTH store anchors and then early-returning for iOS —
     which is what this did — meant preventDefault() had already run by the time
     the iOS branch bailed out, so the iOS button did nothing at all: no
     navigation, no TestFlight. Leaving that anchor unwired lets the browser
     follow its href (and its target="_blank") natively, which is what the
     footer's equivalent pair has always done. */
  attachAndroidDownload(section.querySelector('[data-store="android"]'));
}
