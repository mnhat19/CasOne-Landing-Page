import { gsap } from '../gsap.js';
import { readRunway, scrubValue, allowDecorativeLoops } from '../motion.js';
import { t } from '../../data/i18n.js';
import { bankLogos } from '../../data/banks.js';
import { detectPlatform } from '../platform.js';
import { triggerPlatformDownload, TESTFLIGHT_URL } from '../downloadAction.js';

export function renderHeroSections(root) {
  /* The hero CTA adapts to the visitor's device: Android downloads the APK
     directly, iOS opens the TestFlight invite, and anything else (including any
     device the heuristic could not classify — see platform.js) falls back to
     scrolling to the download section where both options are shown.

     The href is set to a REAL destination per platform rather than "#" so the
     link still works with JS disabled, is meaningful on middle-click/"copy link
     address", and exposes the true target to assistive tech. Android and desktop
     share the #download fallback href: for Android the click handler below takes
     over with the async-resolved APK URL, and for desktop it upgrades the jump to
     a smooth scroll. iOS needs neither, so its href is the whole behaviour. */
  const platform = detectPlatform();
  const heroCtaHref = platform === 'ios' ? TESTFLIGHT_URL : '#download';

  const section = document.createElement('section');
  section.id = 'hero';
  section.innerHTML = `
    <div class="hero">
      <h1 class="hero__headline">${t('hero.headline')}</h1>
      <a href="${heroCtaHref}" class="hero__cta cta-fill" data-platform="${platform}">${t('hero.cta')}</a>
    </div>

    <div class="hero-imagegrow" id="hero-imagegrow">
      <!-- __frame is the sticky layout box (sized to the card's visible height at
           start scale); __card inside it is the 100vw x 100vh box that scales.
           They are separate because position:sticky ignores transform — see the
           CSS for why merging them broke the stick point. There is deliberately
           no wrapper between #hero-imagegrow and __frame: a sticky element
           resolves against its PARENT, so any extra box (especially a
           display:contents one) changes which container provides its travel. -->
      <div class="hero-imagegrow__frame" id="hero-imagegrow-frame">
        <div class="hero-imagegrow__card" id="hero-imagegrow-card">
          <div class="hero-imagegrow__tag" id="hero-imagegrow-tag">${t('stack.title')}</div>
          <div class="hero-imagegrow__media">
            <!-- LCP element, and the heaviest asset on the page: the source
                 photograph is 4651px wide, while the card it fills is 100vw.
                 Served as a width set so each device fetches only the variant
                 its own device pixels can resolve — a 1440px viewport at 1x
                 takes 100KB instead of the 2.4MB full-resolution original, with
                 no difference at display size, because the pixels it would have
                 thrown away are simply never sent.

                 sizes="100vw" describes the card at FULL scale. It starts at
                 scale 0.35 and grows, so this deliberately declares the largest
                 size it reaches, not its initial one — an under-declared sizes
                 would pick a variant that goes soft as the card finishes growing.

                 Preloaded from index.html (with a matching imagesrcset, so the
                 preload and this element resolve to the same candidate) because
                 this markup is built by JS and cannot be found by the preload
                 scanner; fetchpriority reinforces the ordering once the element
                 exists. -->
            <img
              src="/assets/images/hero/fullview-hook-2160.webp"
              srcset="
                /assets/images/hero/fullview-hook-1440.webp 1440w,
                /assets/images/hero/fullview-hook-1920.webp 1920w,
                /assets/images/hero/fullview-hook-2160.webp 2160w,
                /assets/images/hero/fullview-hook-2880.webp 2880w,
                /assets/images/hero/fullview-hook-4651.webp 4651w
              "
              sizes="100vw"
              alt="CasOne preview"
              width="4651"
              height="3101"
              fetchpriority="high"
            />
            <div class="hero-imagegrow__overlay-text" id="hero-imagegrow-overlay" aria-hidden="true">
              <span class="hero-imagegrow__word hero-imagegrow__word--left">${t('stack.overlayLeft')}</span>
              <span class="hero-imagegrow__word hero-imagegrow__word--right">${t('stack.overlayRight')}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <section class="marquee-section" id="bank-marquee">
      <div class="marquee">
        <div class="marquee__track" id="marquee-track"></div>
      </div>
    </section>
  `;
  root.appendChild(section);

  /* iOS is deliberately NOT handled here — its href already points at the
     TestFlight invite, so letting the browser follow it natively is both
     simpler and more robust than intercepting it. Only Android (needs the APK
     URL resolved over the network first) and desktop (needs smooth scroll
     instead of a jump) require JS. */
  if (platform !== 'ios') {
    section.querySelector('.hero__cta').addEventListener('click', (e) => {
      e.preventDefault();
      // triggerPlatformDownload already logs the failure and scrolls the
      // visitor to the download section; this only stops the rejection
      // surfacing as an unhandled one.
      triggerPlatformDownload(platform).catch(() => {});
    });
  }

  // The marquee's gsap.ticker.add callback runs on every animation frame,
  // forever, for as long as it's registered — confirmed the same class of
  // bug as MoneyDrop's leaked recipient notification: nothing ever called
  // gsap.ticker.remove(), so every remount (see main.js's mountApp(), called
  // on each language switch) left the OLD callback still running against a
  // detached #marquee-track, permanently, on top of the new one. destroy()
  // is picked up by mountApp() before the next remount clears this section.
  section.destroy = renderMarquee(section);
  initHeroAnimations();
}

function renderMarquee(section) {
  const track = section.querySelector('#marquee-track');
  // 3x, not 2x: with only one duplicated half, a tween restart (repeat: -1) or any
  // pixel-width rounding at the loop seam is visible as a hitch. Wrapping the actual
  // pixel x-position (not xPercent) across 3 copies via a ticker-driven tick
  // means the loop point never coincides with a GSAP repeat restart, so there is no
  // seam to stutter at all — the visual just keeps scrolling through duplicate content.
  //
  // Only the FIRST copy carries alt text. The other two are the same logos again
  // for the wrap, so labelling all three read the fifteen bank names out three
  // times over; they are hidden from assistive tech instead.
  const COPIES = 3;
  track.innerHTML = Array.from({ length: COPIES }, (_, copy) =>
    bankLogos
      .map((b) =>
        copy === 0
          ? `<img class="marquee__logo" src="${b.src}" alt="${b.name}" loading="eager" decoding="async" />`
          : `<img class="marquee__logo" src="${b.src}" alt="" aria-hidden="true" loading="eager" decoding="async" />`
      )
      .join('')
  ).join('');

  const SPEED = 40; // px/sec
  let x = 0;
  let setWidth = 0;

  const measure = () => {
    setWidth = track.scrollWidth / COPIES;
  };

  // Re-measure once every logo has actually loaded — images resolve async and each
  // one changes track.scrollWidth, so measuring before that point bakes in a wrong
  // wrap width and the loop jumps once real widths land.
  const imgs = Array.from(track.querySelectorAll('img'));
  let pending = imgs.length;
  const onOneLoaded = () => {
    pending -= 1;
    if (pending <= 0) measure();
  };
  imgs.forEach((img) => {
    if (img.complete) onOneLoaded();
    else img.addEventListener('load', onOneLoaded, { once: true });
  });
  measure();

  /* Purely decorative: the same fifteen logos scroll past forever and convey
     nothing the static row does not. Under reduced motion the row is left
     stationary rather than animated slowly — a per-frame transform is also this
     section's only continuous main-thread work, so skipping registration (rather
     than registering a no-op tick) is what actually returns the frame budget. */
  if (!allowDecorativeLoops()) return () => {};

  const tick = (_time, deltaMs) => {
    if (!setWidth) return;
    x -= (SPEED * deltaMs) / 1000;
    if (x <= -setWidth) x += setWidth;
    gsap.set(track, { x });
  };
  gsap.ticker.add(tick);

  return () => gsap.ticker.remove(tick);
}

// ref: paypal.com/us/home, measured from their live DOM at 1440x900.
// Their card is a 100vw x 100vh box (504/0.35 = 1440, 315/0.35 = 900) with
// transform-origin "720px 900px" — i.e. bottom center — scaled 0.35 -> 1.
const IMAGEGROW_SCALE_START = 0.35;

/* Hero -> 1.1 image-grow, reproducing PayPal's measured behaviour exactly.
   Their scroll->geometry curve (card's viewport-relative bottom edge, scale):

     scrollY    0 : bottom 1038, scale 0.350   <- below the fold, scrolling normally
     scrollY  100 : bottom  938, scale 0.350   <- still just scrolling up
     scrollY  200 : bottom  900, scale 0.356   <- bottom edge REACHES viewport bottom: sticks
     scrollY  500 : bottom  900, scale 0.568   <- stuck, growing upward
     scrollY 1000 : bottom  900, scale 0.998   <- stuck, nearly full size
     scrollY 1100 : bottom  838, scale 1.000   <- released, scrolling away again

   Three distinct phases, and the previous implementation collapsed them into one:
     1. approach — card sits in normal flow below the fold with only its header
        peeking in, and scrolls up with the page. No scaling at all.
     2. stuck    — the instant its bottom edge meets the viewport bottom it locks
        there and the scale runs 0.35 -> 1, growing upward from that fixed edge.
     3. release  — at full size the lock ends and it scrolls away normally.

   The mechanism for phase 2 is plain CSS `position: sticky` on the card plus
   `transform-origin: bottom center`, NOT a GSAP pin. That matters: sticky keeps
   the element in normal document flow, so phases 1 and 3 are simply "what the
   browser already does" and need no code. The old GSAP pin had to fake phase 1
   with a measured y-translate (applyInitialOffset) that fought the layout, and
   could not express phase 3 at all — which is why the peek and the release point
   kept needing adjustment. Sticky + a scrub that only drives `scale` removes both
   problems: nothing here touches position, so there is nothing left to drift. */
function initHeroAnimations() {
  const card = document.getElementById('hero-imagegrow-card');

  gsap.set(card, { scale: IMAGEGROW_SCALE_START });
  gsap.set('.hero-imagegrow__word--left', { xPercent: -160 });
  gsap.set('.hero-imagegrow__word--right', { xPercent: 160 });

  // Scrub starts when the sticky wrapper's bottom edge hits the viewport bottom
  // ('bottom bottom' — the exact frame the browser begins holding it, so sticking
  // and scaling start together) and ends one viewport later, matching PayPal's
  // ~900px of stuck scroll. This drives ONLY `scale`: position is entirely the
  // browser's job via sticky, so there is nothing here to fight the layout and
  // nothing that needs re-tuning per viewport.
  gsap
    .timeline({
      scrollTrigger: {
        trigger: '#hero-imagegrow-frame',
        start: 'top top',
        // 0.45 * viewport, sized to the section's stuck budget (.hero-imagegrow is
        // 145vh: 100vh panel + 65vh pull-up cancelled + ~45vh of hold). Ending the
        // scale there means the card finishes growing while still stuck — nothing
        // animates after the panel lets go, and there is no long stall at full
        // size before it does.
        end: () => `+=${window.innerHeight * readRunway('--hero-grow', 0.45)}`,
        scrub: scrubValue(),
      },
    })
    .to(card, { scale: 1, borderRadius: 0, ease: 'none' }, 0)
    // header collapses as the card approaches full size, handing the whole frame
    // over to the image the way PayPal's "PayPal" plate gives way to the photo
    .to('#hero-imagegrow-tag', { height: 0, opacity: 0, ease: 'none' }, 0.45)
    // corner words slide in from outside the card and are clipped by its own
    // overflow:hidden, so they appear to emerge from beyond its edges
    .to('.hero-imagegrow__word--left', { xPercent: 0, ease: 'none' }, 0)
    .to('.hero-imagegrow__word--right', { xPercent: 0, ease: 'none' }, 0);
}
