import { gsap } from '../gsap.js';
import { t } from '../../data/i18n.js';

/* Panel ids have to be unique in the document for aria-controls to resolve, and
   the whole section is rebuilt from scratch on every language switch (see
   mountApp in main.js), so a plain per-render counter would hand the same ids to
   the new markup while the old nodes are still momentarily attached. A
   monotonically increasing render token avoids that without needing to know
   anything about the teardown order. */
let renderToken = 0;

export function renderFaqSection(root) {
  const faq = t('faq');
  const token = renderToken++;

  const section = document.createElement('section');
  section.id = 'faq';
  section.innerHTML = `
    <div class="faq-section">
      <div class="container">
        <div class="faq-list" id="faq-list">
          ${faq.items
            .map((item, i) => {
              const panelId = `faq-panel-${token}-${i}`;
              const btnId = `faq-question-${token}-${i}`;
              return `
            <div class="faq-item" data-open="false" data-index="${i}">
              <button type="button" class="faq-item__question" id="${btnId}" aria-expanded="false" aria-controls="${panelId}">
                <span>${item.q}</span>
                <span class="faq-item__icon" aria-hidden="true"></span>
              </button>
              <div class="faq-item__panel" id="${panelId}" role="region" aria-labelledby="${btnId}">
                <div class="faq-item__panel-inner">${item.a}</div>
              </div>
            </div>`;
            })
            .join('')}
        </div>
      </div>
    </div>
  `;
  root.appendChild(section);

  initAccordion(section);
}

/* Scoped to the section element rather than querying the whole document: during
   a language switch the previous FAQ markup can still be attached while the new
   one is being built, and a document-wide query would wire this render's
   handlers onto the outgoing render's items as well. */
function initAccordion(section) {
  const items = Array.from(section.querySelectorAll('.faq-item'));
  const DURATION = 0.35;
  const EASE = 'power2.inOut';

  function setExpanded(item, open) {
    item.dataset.open = String(open);
    item.querySelector('.faq-item__question').setAttribute('aria-expanded', String(open));
  }

  function closeItem(item) {
    // State flips immediately, not in onComplete. Deferring aria-expanded until
    // the tween finished meant assistive tech was told the panel was still
    // expanded for 350ms after the collapse had visually begun — and if the
    // visitor toggled again inside that window, the two announcements arrived
    // out of order. The tween is presentation; this is the state.
    setExpanded(item, false);
    gsap.to(item.querySelector('.faq-item__panel'), {
      height: 0,
      duration: DURATION,
      ease: EASE,
      overwrite: 'auto',
    });
  }

  function openItem(item) {
    const panel = item.querySelector('.faq-item__panel');
    const inner = item.querySelector('.faq-item__panel-inner');
    setExpanded(item, true);
    gsap.to(panel, {
      height: inner.offsetHeight,
      duration: DURATION,
      ease: EASE,
      overwrite: 'auto',
      // Released to `auto` once the tween lands, so an open panel keeps
      // tracking its content: the measured pixel height is only correct for
      // the width it was measured at, and a rotate/resize that re-wraps the
      // answer used to leave the panel clipped or over-tall until the next
      // toggle.
      onComplete: () => {
        if (item.dataset.open === 'true') panel.style.height = 'auto';
      },
    });
  }

  items.forEach((item) => {
    item.querySelector('.faq-item__question').addEventListener('click', () => {
      const isOpen = item.dataset.open === 'true';

      // Only one open at a time — close any other open item first
      items.forEach((other) => {
        if (other !== item && other.dataset.open === 'true') closeItem(other);
      });

      if (isOpen) closeItem(item);
      else openItem(item);
    });
  });
}
