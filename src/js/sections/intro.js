// ScrollToPlugin is what lets a title click scroll the page to that screen's
// scroll offset — see initTitleNavigation. It is registered once, centrally, in
// js/gsap.js.
import { gsap, ScrollTrigger } from '../gsap.js';
import { readRunway, scrubValue } from '../motion.js';
import { t } from '../../data/i18n.js';
import { adsStack, ADS_STACK_IMAGE_WIDTH, ADS_STACK_IMAGE_HEIGHT } from '../../data/adsStack.js';
import {
  CASCARD_VIEWBOX,
  CASCARD_WIDTH,
  CASCARD_HEIGHT,
  CASCARD_RADIUS,
  CASCARD_WORDMARK,
  CASCARD_DOTS,
  CASCARD_EYE,
  CASCARD_QR,
} from '../../data/casCard.js';
import { renderMoneyDropScreen } from '../components/moneyDropScreen.js';
import { renderVoicePayScreen } from '../components/voicePayScreen.js';
import { renderResLinkScreen } from '../components/resLinkScreen.js';
// No audio import: every effect in this file is scroll-driven, passive motion
// (screen swaps, morph fades, card fan unroll, brand-card stacking) which already
// communicates through the animation itself — see soundConfig.js §audit for why
// none of it is sonified in v2.

// Back-to-front render order (index 0 = backmost/most-fanned-out card, last
// index = frontmost fanned card, sitting right behind the branded front card).
// Each entry is a colourway of the CasCard template: a background and the ink
// colour its artwork is drawn in — see the --card-color-N / --card-ink-N pair in
// tokens.css for the reasoning behind this order.
//
// The template specifies 5 colourways total; the green/mint one is reserved for
// the static front card below, so only the other 4 are fanned out.
const CARD_COLORWAYS = [
  { bg: 'var(--card-color-1)', ink: 'var(--card-ink-1)' },
  { bg: 'var(--card-color-2)', ink: 'var(--card-ink-2)' },
  { bg: 'var(--card-color-3)', ink: 'var(--card-ink-3)' },
  { bg: 'var(--card-color-4)', ink: 'var(--card-ink-4)' },
];

// The branded front card is the template's own primary colourway, unchanged:
// brand green with mint artwork.
const FRONT_COLORWAY = { bg: 'var(--cas-green)', ink: 'var(--cas-mint)' };

/* Fanned card deck (ref: cash.app "Cash App Card" section) — one front-facing branded
   card with sibling colourways of the same card fanned out behind it, each at a
   slightly larger angle around the same pivot corner. The front card stays
   flat/unrotated; the back cards are ordered so the fan reads back-to-front. The deck
   has no separate count constant: a card cannot be drawn without a colourway, so
   CARD_COLORWAYS.length is the count.

   FAN_MAX_ANGLE is the total spread in degrees, from the flat front card to the
   backmost one. 56 -> 96 on request for a wider angle; unchanged by the later cut
   from 6 to 4 fanned cards (see CARD_COLORWAYS above), which only widened the
   per-card step (angleStep, below) from 16deg to 96/4 = 24deg.

   96 keeps the step a whole number of degrees regardless of fan-card count, which
   matters because an uneven step shows up as one seam in the fan being wider than
   the others — at this spread each card only shows a narrow slice of itself, so
   the slices being equal is most of what makes it read as a fan rather than a pile.

   Past ~96deg it stops paying: the backmost card is already beyond vertical here, and
   at 110deg the top of the fan leans back the other way while the whole deck needs
   noticeably more room to the left. Room to the left is the scarce resource, because
   the cards pivot at 15% 85% and so open up and to the LEFT out of their box, into the
   column the headline occupies — .card-fan's width and translate are both sized around
   the overhang this constant produces, so changing it means re-checking those. */
const FAN_MAX_ANGLE = 96;

/* ---------- CasCard face ----------
   The card artwork is the supplied template (assets/CasCard.svg) reproduced as
   inline SVG rather than approximated in CSS boxes, which is what the fanned cards
   used to be (a flat rectangle with one chip div) and what the front card used to
   be (chip + hand-written card number + holder block).

   Everything except the two data lines is vector art carried over verbatim from the
   template — see src/data/casCard.js. The wordmark in particular is an outline, not
   text: the template sets it in a geometric sans with a single-storey 'a' that the
   page does not load and Be Vietnam Pro cannot stand in for, so drawing it as
   glyph outlines reproduces it exactly and costs no extra webfont request.

   The whole face is one <svg> in the template's own coordinate space, so every
   position is the template's number and the card scales with no px arithmetic at
   all. viewBox is exactly 16:10, matching .card-fan's aspect-ratio, so the default
   preserveAspectRatio never letterboxes or distorts it. */

// Baselines and left margin of the two text lines, in card coordinates — the
// template's own values (its glyph origins at y=195.478/207.523, x=37.684, less the
// card origin). The three bottom-left lines share one origin x; the masked row's
// mark is part of the vector art, so only these two are live text.
const CASCARD_TEXT_X = 25.23;
const CASCARD_NAME_BASELINE = 171.64;
const CASCARD_PHONE_BASELINE = 183.68;

// One <defs> for the whole deck. Seven cards reference the same four paths, which are
// ~13KB of coordinates between them, so inlining the art per card would put ~80KB of
// duplicate geometry in the DOM. `fill` is left unset on every path so it resolves to
// the currentColor of whichever <use> pulls it in — that is what lets a single copy of
// the art render in a different ink on each colourway.
const casCardDefs = () => `
  <svg class="cascard-defs" aria-hidden="true" focusable="false" width="0" height="0">
    <defs>
      <path id="cascard-wordmark" d="${CASCARD_WORDMARK}" />
      <path id="cascard-dots" d="${CASCARD_DOTS}" />
      <path id="cascard-eye" d="${CASCARD_EYE}" />
      <path id="cascard-qr" d="${CASCARD_QR}" />
    </defs>
  </svg>`;

/* `labelled` marks the ONE card that carries the accessible name. The other six are
   the same card in another colour, so labelling all seven would read out seven
   identical images; they are aria-hidden instead. */
const casCardFace = ({ bg, ink, holder, phone, label, labelled = false }) => `
  <svg class="cascard" viewBox="${CASCARD_VIEWBOX}" style="--cascard-ink:${ink}"
       ${labelled ? `role="img" aria-label="${label}"` : 'aria-hidden="true" focusable="false"'}>
    <rect width="${CASCARD_WIDTH}" height="${CASCARD_HEIGHT}" rx="${CASCARD_RADIUS}" fill="${bg}" />
    <g fill="currentColor">
      <use href="#cascard-wordmark" />
      <text class="cascard__name" x="${CASCARD_TEXT_X}" y="${CASCARD_NAME_BASELINE}">${holder}</text>
      <text class="cascard__phone" x="${CASCARD_TEXT_X}" y="${CASCARD_PHONE_BASELINE}">${phone}</text>
      <use href="#cascard-dots" />
      <use href="#cascard-eye" />
      <use href="#cascard-qr" />
    </g>
  </svg>`;

// All three Section 2 phone-mockup slides are now live, looping DOM+GSAP
// reproductions of the real app screens rather than static screenshots (see
// renderMoneyDropScreen/renderVoicePayScreen/renderResLinkScreen) — a
// screen-recording substitute that stays crisp at any size, scales with the
// mockup instead of the root font-size, and costs no image request.
const LIVE_SCREEN_SLOTS = {
  scanner: { attr: 'data-moneydrop-slot', render: renderMoneyDropScreen },
  account: { attr: 'data-voicepay-slot', render: renderVoicePayScreen },
  contact: { attr: 'data-reslink-slot', render: renderResLinkScreen },
};

export function renderIntroSections(root) {
  const introTitles = t('intro.titles');
  const adsItems = t('adsStack.items');
  const cardFanCopy = t('cardFan');

  const section = document.createElement('section');
  section.id = 'intro';
  section.innerHTML = `
    <div class="intro" id="intro-scroll">
      <div class="intro__grid">
        <div class="intro__titles" id="intro-titles">
          ${introTitles
            .map(
              (item, i) => `
            <div class="intro__title-item" data-index="${i}" data-active="${i === 0}" aria-current="${i === 0}">
              <h3>${item.label}</h3>
            </div>`
            )
            .join('')}
        </div>
        <div class="intro__phone-col">
          <div class="phone-mockup" id="phone-mockup">
            <div class="phone-mockup__screen" id="phone-mockup-screen">
              ${introTitles
                .map(
                  (item, i) => `
                <div class="phone-mockup__slide" data-index="${i}" style="z-index:${i + 1}">
                  <div ${LIVE_SCREEN_SLOTS[item.key].attr}></div>
                </div>`
                )
                .join('')}
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="morph-stage" id="morph-stage-1"></div>

    <section class="card-fan-section" id="card-fan-section">
      <div class="card-fan-section__pin">
        <div class="card-fan-section__copy">
          <h2>${cardFanCopy.title}</h2>
        </div>
        <div class="card-fan" id="card-fan">
          ${casCardDefs()}
          ${CARD_COLORWAYS.map(
            (way, i) => `
            <div class="card-fan__card" data-index="${i}" style="z-index:${i}">
              ${casCardFace({ ...way, holder: cardFanCopy.holder, phone: cardFanCopy.phone })}
            </div>`
          ).join('')}
          <div class="card-fan__front" id="card-fan-front">
            ${casCardFace({
              ...FRONT_COLORWAY,
              holder: cardFanCopy.holder,
              phone: cardFanCopy.phone,
              label: cardFanCopy.cardAlt,
              labelled: true,
            })}
          </div>
        </div>
      </div>
    </section>

    <section class="brand-stack-section" id="brand-stack-section">
      <div class="brand-stack-section__pin">
        <div id="brand-stack-cards">
          ${adsStack
            .map(
              (ad, i) => `
            <div class="brand-card" data-index="${i}" style="z-index:${i}; background:${ad.bg}; color:${ad.fg}">
              <div class="brand-card__copy">
                <h3>${adsItems[i].headline}</h3>
                <p>${adsItems[i].sub}</p>
              </div>
              <div class="brand-card__media">
                <!-- The media column is 40% of a <=920px card on desktop (~368px)
                     but the FULL card width once the card stacks to one column on
                     mobile (<=860px, see section-intro.css). A single 941px file
                     therefore over-served desktop by ~2.5x and under-described
                     mobile entirely. The sizes attribute states both cases so a
                     1x desktop takes the 480w variant (~60KB) and a 2x phone the
                     720w, instead of every visitor taking the 941w original. -->
                <img
                  src="${ad.src}"
                  srcset="${ad.srcset}"
                  sizes="(max-width: 860px) 92vw, min(368px, 36.8vw)"
                  alt="${adsItems[i].headline}"
                  width="${ADS_STACK_IMAGE_WIDTH}"
                  height="${ADS_STACK_IMAGE_HEIGHT}"
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </div>`
            )
            .join('')}
        </div>
      </div>
    </section>
  `;
  root.appendChild(section);

  initIntroPhoneAnimation(introTitles.length);
  initMorphTransition1();
  initCardFan();
  init2dAdsStack(adsStack.length);

  // Picked up by mountApp() in main.js on the next remount, alongside each live
  // screen's own destroy().
  section.destroy = watchLiveScreens(section);
}

/* ---------- Suspend the live screens while they are off-viewport ----------
   All three phone-mockup slides are mounted simultaneously (they are stacked and
   swapped by transform, not created on demand), and every one of them runs
   animations with `repeat: -1` or a self-rescheduling onComplete loop — so
   without this they animate for the entire lifetime of the page, including the
   whole hero, the card fan, the ad stack, the FAQ and the footer, where none of
   them is on screen.

   That is not a theoretical cost: VoicePay alone keeps three stacked
   Gaussian-blurred stroke layers and two blurred glows repainting every frame
   (see the will-change notes in section-intro.css), and it does so in parallel
   with every scroll-driven ScrollTrigger scrub on the page. Pausing on exit and
   resuming on entry removes that work from exactly the frames where it cannot
   be seen.

   GSAP's pause()/resume() hold and continue a timeline at its current playhead,
   so nothing restarts, re-triggers, or jumps: the screens simply carry on from
   where they left off. The 15% margin means they are already running by the time
   any part of the grid is actually visible. */
/* The screens are also BUILT lazily, not just paused, because constructing them is
   the single most expensive thing the page does on the main thread.

   Measured on a 4x-CPU-throttled phone profile: a full synchronous mount costs
   ~3365ms, and first paint (which is also LCP here — the LCP element is the hero
   <h1>, not the photo) does not happen until that finishes. These three screens are
   the bulk of it: ResLink alone emits a 25x25 QR grid as ~400 <rect> elements, and
   VoicePay builds three Gaussian-blur filter chains. None of it is above the fold —
   the mockup sits a full viewport down inside a pinned section.

   The phone frame is a fixed-size box and the slots are absolutely positioned
   inside it, so a slide that is briefly empty cannot shift any layout — CLS is
   unaffected (measured 0.0015 either way).

   BUILDING and PAUSING need different margins, so they get an observer each.
   Sharing one was a real regression: a margin generous enough to build ahead of
   arrival (200%) also reports "visible" while the visitor is still at the top of
   the page, which resumed all three loops there and gave back the CPU saving that
   the pausing exists for.

     build  — 150%, one-shot, then disconnects. Construction finishes well before
              the mockup is on screen, and it never runs again.
     pause  — 15%, for the page's lifetime. Unchanged from before: the loops run
              only when the grid is genuinely close to view. */
function watchLiveScreens(section) {
  const grid = section.querySelector('.intro__grid');
  const screens = [];
  let built = false;
  // Whether the loops SHOULD be running right now, tracked independently of whether
  // the screens exist yet — the pause observer can fire before the build one, and a
  // screen built while off-viewport must start paused rather than running.
  let shouldRun = false;

  const build = () => {
    if (built) return;
    built = true;
    Object.values(LIVE_SCREEN_SLOTS).forEach(({ attr, render }) => {
      const slot = section.querySelector(`[${attr}]`);
      if (!slot) return;
      const screen = render();
      /* These are reproductions of app chrome: they contain <button>s and labelled
         rows that look interactive but do nothing. `inert` takes the whole subtree
         out of the accessibility tree AND out of hit testing, so a screen-reader
         user swiping through the page no longer walks into a fake payment form, and
         a stray tap cannot focus anything inside the mockup. The tabindex="-1" on
         those controls stays as the fallback for browsers without inert. */
      screen.inert = true;
      slot.replaceWith(screen);
      screens.push(screen);
    });
    // Apply the current visibility state to the screens that just appeared, so one
    // built while the grid is still far off-viewport starts held rather than
    // animating unseen.
    setPaused(!shouldRun);
  };

  const setPaused = (paused) => screens.forEach((el) => el.setPaused?.(paused));

  const teardown = () => {
    // The screens are inside #app, so mountApp()'s walk calls each one's own
    // destroy(); this only has to release what THIS function owns. Screens that
    // were never built simply have nothing to release.
    setPaused(false);
  };

  // No IntersectionObserver (or no grid): build immediately. Degrading to the old
  // eager behaviour is correct — never building would leave three blank slides.
  if (!grid || typeof IntersectionObserver !== 'function') {
    shouldRun = true;
    build();
    return teardown;
  }

  const buildObserver = new IntersectionObserver(
    (entries) => {
      if (!entries[entries.length - 1].isIntersecting) return;
      build();
      // One-shot: construction can only happen once, so stop observing rather than
      // re-checking on every subsequent crossing.
      buildObserver.disconnect();
    },
    { rootMargin: '150% 0px' }
  );
  buildObserver.observe(grid);

  const pauseObserver = new IntersectionObserver(
    (entries) => {
      // One observed element, so the last entry is the current state.
      shouldRun = entries[entries.length - 1].isIntersecting;
      // A no-op while the list is still empty; build() re-applies it on arrival.
      setPaused(!shouldRun);
    },
    { rootMargin: '15% 0px' }
  );
  pauseObserver.observe(grid);

  return () => {
    buildObserver.disconnect();
    pauseObserver.disconnect();
    // Leave nothing paused behind: the screens' own destroy() runs separately
    // and a paused timeline that is about to be killed should not be the state
    // anything else observes.
    teardown();
  };
}

/* How long the grid stays pinned, in px of scroll. Single source of truth shared
   by the pin, the screen-swap scrub and the morph fade, so all three stay in step —
   any mismatch shows up as the grid drifting while an animation is still running
   (or vice versa), which reads as jerking.

   The grid is pinned WITH spacing (see initIntroPhoneAnimation), so ScrollTrigger
   inserts this exact distance as real page height. The section element itself then
   only has to supply the one viewport the grid physically occupies — .intro is
   100vh in CSS and this pin distance is the scroll runway added on top of it.

   Deriving it from the viewport rather than the element's own offsetHeight avoids a
   feedback loop: with spacing enabled the pin's spacer becomes part of that
   offsetHeight, so reading the height to size the pin would grow the section on
   every ScrollTrigger.refresh().

   2.2 viewports covers two screen swaps, a dwell on the last one, and the fade.

   Raised from 1.2. At 1.2 the two swaps shared 0.744 viewports and each one's
   MOTION occupied only SWAP_DUR of its slot — measured, a screen travelled its
   full height in ~0.075 of the pin (about 80px of scroll on a 900px viewport),
   separated by dead zones of ~216px where scrolling moved nothing at all. That
   is the reported "screening isn't smooth / gets stuck halfway, requiring
   another swipe": an 80px motion window is easy to stop inside, and the long
   stalls either side read as the page having jammed.

   The runway is deliberately generous rather than minimal. Pinned distance that
   the animation actually uses is not dead space — it is the scroll the user
   spends watching a screen change — and the handoff gap is governed by the
   FADE ending at the pin's end (see INTRO_FADE_END_FRACTION), not by the pin's
   total length. */
const introPinDistance = () => window.innerHeight * readRunway('--intro-pin', 2.2);

/* Where the screen-swap scrub ends. The swap and the morph fade MUST NOT overlap:
   the morph fades the mockup, and while a swap was still running that half-faded
   frame let two screens show through each other — the double-exposure "ghosting"
   (measured: the incoming slide sat at opacity 0.20 with the older screen fully
   visible underneath).

   The swap ends at 0.70 of the pinned range. The remaining 30% is not slack: it
   is a dwell on the finished ResLink screen followed by the fade, both of which
   have to complete BEFORE the pin releases so the last title/image pair is seen
   settled rather than being carried off mid-transition by Section 2.1.

   Raised from 0.62 alongside the pin growing to 2.2 viewports. The two changes
   compound deliberately: the swaps now own 1.54 viewports of scroll instead of
   0.744, which is what turns each transition from an ~80px jump-cut into
   continuous, wheel-tracked motion. */
const INTRO_SWAP_FRACTION = 0.7;
const introSwapDistance = () => introPinDistance() * INTRO_SWAP_FRACTION;

/* Where the mockup's fade-out ENDS, as a fraction of the pinned range.
   Deliberately < 1: the fade used to finish exactly at the pin release, so the
   last screen (ResLink) went from fully opaque to gone on the same frame the
   grid unpinned and Section 2.1 began pushing the page up. The reported symptom
   was ResLink and its image "not scrolled up before the bottom part is pulled
   up" — the title/image pair never got a settled beat at full opacity; it was
   still mid-fade when the fan took the screen.

   Budget across the pin: swaps 0 -> 0.70, a DWELL on the completed ResLink screen
   0.70 -> 0.84, then the fade 0.84 -> 1.00.

   The fade now runs to the very end of the pin (was 0.94). Section 2.1 no longer
   overlaps this section — it waits for the pin to release — so any pinned distance
   left after the mockup has vanished is dead scroll: the faded-out grid simply
   scrolls away with nothing replacing it. Ending the fade exactly at the release
   means the last thing the pin holds is the final frame of the animation, and the
   fan arrives immediately after. */
const INTRO_FADE_START_FRACTION = 0.84;
const INTRO_FADE_END_FRACTION = 1.0;
const introFadeStartDistance = () => introPinDistance() * INTRO_FADE_START_FRACTION;
const introFadeEndDistance = () => introPinDistance() * INTRO_FADE_END_FRACTION;

/* Each swap runs over the first SWAP_DUR of its one-unit slot and then holds
   for the remainder — see the long note at its use site. Declared at module
   scope because initTitleNavigation needs it to work out where each slide has
   finished arriving.

   Widened from 0.55. The old value compressed the motion into just over half a
   slot on an already-short pin, which put the whole travel inside ~80px of
   scroll; combined with the 45% dead hold, scrolling alternated between "does
   nothing" and "whips past". 0.78 spends most of each slot moving, so the
   screen tracks the wheel continuously and the remaining 22% is a brief settle
   rather than a stall. */
const SWAP_DUR = 0.78;

/* The swap scrub's ScrollTrigger, captured so title clicks can map a slide
   index onto a real scroll offset from the trigger's own start/end. */
let swapScrollTrigger = null;

/* ---------- Section 2: phone screen swap + active title bold ---------- */
function initIntroPhoneAnimation(count) {
  const slides = gsap.utils.toArray('.phone-mockup__slide');
  const titles = gsap.utils.toArray('.intro__title-item');

  gsap.set(slides.slice(1), { yPercent: 100 });

  // Pin and scrub as two triggers, same pattern as the card fan. The pin spans
  // the section's FULL height so the grid stays locked at top:0 right up to the
  // moment Section 2.1 arrives (CSS sticky could not do this — it unstuck after
  // height-100vh and then drifted upward for the rest of the section, which was
  // the reported jerking). The scrub finishes earlier so the last screen swap has
  // a beat to read before the handoff.
  //
  // pinSpacing MUST be true here. With it false the pin reserved no layout height,
  // so Section 2.1 — the next element in normal flow — began scrolling up over the
  // pinned grid immediately: measured, the dark fan panel covered 10% of the screen
  // by 40% of this section and 69% of it by 79%, all while the grid was still fully
  // visible and the mockup fully opaque. That is the reported bug (ResLink and its
  // image still on screen while the CardFan had already been pulled up over them).
  // With spacing on, the pinned duration occupies real page height and nothing can
  // enter the viewport until this section has genuinely finished.
  const introEnd = () => `+=${introPinDistance()}`;

  // One tween per screen swap, filled in below. onUpdate reads their eased
  // progress to decide which title is bold — see the comment there.
  const swapTweens = [];

  ScrollTrigger.create({
    trigger: '#intro-scroll',
    start: 'top top',
    end: introEnd,
    pin: '.intro__grid',
    pinSpacing: true,
  });

  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: '#intro-scroll',
      start: 'top top',
      // Ends before the morph fade starts (introSwapDistance), not at the pin's
      // end — otherwise the two overlap and the fading slide ghosts.
      end: () => `+=${introSwapDistance()}`,
      scrub: scrubValue(),
      onUpdate: () => {
        // Read off each slide tween's own EASED progress, so the bold title can
        // only change once the screen it names has really taken over the frame.
        // Slide k+1 is in front once its tween passes halfway; slides stack by
        // z-index, so the visible screen is the highest such index.
        //
        // Every version computed from raw timeline position desynced, because the
        // swap is eased (power2.inOut) and fills only part of its slot — early in a
        // slot the slide has barely moved, so a fixed positional threshold flipped
        // the title while the previous screen still covered the whole frame
        // (measured: title switched at scroll 1912, but the slide did not start
        // moving until ~1937). Math.round had the mirror-image problem, flipping at
        // the slot midpoint while the incoming screen was only halfway up.
        // Reading DOM transforms here fails too: onUpdate runs BEFORE GSAP writes
        // the current frame, so those values are always one frame stale.
        let activeIndex = 0;
        swapTweens.forEach((tw, k) => {
          if (tw.progress() > 0.5) activeIndex = k + 1;
        });

        titles.forEach((el, i) => {
          const isActive = String(i === activeIndex);
          // Guarded so the common case (nothing changed this frame) does no DOM
          // writes at all — onUpdate runs on every scroll tick of the scrub.
          // aria-current is written from the same guard so assistive tech sees
          // the same state the bold styling shows; data-active alone was
          // invisible to it.
          if (el.dataset.active !== isActive) {
            el.dataset.active = isActive;
            el.setAttribute('aria-current', isActive);
          }
        });
      },
    },
  });

  // Pure overlay reveal: the incoming slide slides up over the one below it and
  // the outgoing slide NEVER moves. Because each slide has a higher z-index than
  // the last (set in the markup), sliding slide i to 0 covers slide i-1 exactly,
  // so the frame is filled at every instant of the transition.
  //
  // Moving both slides was the bug behind the blank/misaligned mockup. Tweening
  // the outgoing slide to -30% left it partly off-screen, and the next transition
  // re-tweened that same element from the new offset, so offsets compounded until
  // all three slides sat at ~-100% and the frame was empty. Parking it at -100%
  // instead fixed the compounding but still left a one-frame gap mid-swap, because
  // for a moment the old slide had left the top while the new one had not yet
  // reached it (measured frame coverage 0.71). Not moving it at all removes the
  // gap by construction — there is nothing to out-run.
  // Each swap runs over the first SWAP_DUR of its one-unit slot and then holds for
  // the remainder. With snap removed the page can come to rest at ANY scroll
  // position, so a transition that occupied its whole slot could be left frozen
  // half-open — a screen stopped mid-frame with the previous one showing beneath
  // it (measured: slides resting at 24% and 48%). Compressing the motion into 55%
  // of the slot and holding for the other 45% means most resting positions land on
  // a settled screen, and any partial state is passed through quickly rather than
  // being a place the page naturally stops.
  //
  // ease 'power1.inOut', not 'power2.inOut'. A strong in-out curve spends most
  // of the slot's scroll on the two ends and rushes the middle, so equal wheel
  // movement produced very unequal screen movement — the transition read as a
  // lurch even once it had enough runway. power1 is gentle enough to still
  // settle softly at each end while keeping the mapping from scroll to travel
  // close to linear through the middle, which is what makes it feel tracked to
  // the wheel rather than triggered by it.
  for (let i = 1; i < count; i++) {
    swapTweens.push(
      tl.to(slides[i], { yPercent: 0, ease: 'power1.inOut', duration: SWAP_DUR }, i - 1).recent()
    );
  }

  swapScrollTrigger = tl.scrollTrigger;
  initTitleNavigation(titles, count);
}

/* ---------- Clicking a title jumps to its screen ----------
   The slides are scroll-scrubbed, so the honest way to "show slide N" is to
   move the PAGE to the scroll offset where that slide is settled, and let the
   existing scrub play into it. Driving the slides directly would desync them
   from the scroll position and they would snap back on the next wheel event.

   The offset is derived from the swap ScrollTrigger's OWN start/end rather
   than re-deriving the geometry here — an earlier version recomputed it from
   the section's rect and got the mapping wrong, because the timeline is
   (count-1) units long and slide i lands at unit (i-1)+SWAP_DUR, not at unit
   i, and because the section's rect already includes ScrollTrigger's
   pin-spacer. Reading the trigger keeps this correct by construction.

   PROGRESS_FOR(i) is where slide i has finished arriving, as a fraction of
   the trigger's range, plus a small bias into the dwell that follows so the
   page rests on a settled screen rather than on the exact completion frame. */
/* Fraction of the whole range to land PAST the swap's completion, so a click
   rests in the dwell rather than on the exact frame the swap finishes.
   Trimmed from 0.12 because SWAP_DUR grew to 0.78: the dwell after each swap is
   now only 0.22 of a slot (0.11 of a 2-unit range), so the old bias overshot
   past the next swap's start and a click on title 1 could settle part-way into
   title 2's transition. Half the remaining dwell keeps it comfortably inside. */
const SETTLE_BIAS = 0.05;

function initTitleNavigation(titles, count) {
  if (count < 2) return;

  // The swap timeline's REAL total duration, not (count - 1). Each tween is
  // inserted at position (i - 1) with its own duration SWAP_DUR (see the loop
  // building swapTweens above), so the LAST tween ends at (count - 2) +
  // SWAP_DUR — e.g. for 3 slides, SWAP_DUR 0.78, that is 1 + 0.78 = 1.78, not
  // 2. A GSAP timeline's own length is exactly the end of its last child
  // tween, so scrub maps scroll progress 0->1 onto 0->1.78, not 0->2.
  //
  // Dividing by (count - 1) here instead of this real length was the bug
  // behind "the last slide never fully settles, and the following slide
  // renders with a residual few-percent leftover offset": for the LAST
  // slide's own tween, progress was computed as
  // ((count-2)+SWAP_DUR)/(count-1) = 1.78/2 = 0.89 of the assumed range, but
  // the tween itself only reaches its own end at TIMELINE position 1.78 out
  // of the timeline's REAL total 1.78 — i.e. exactly 1.0, not 0.89. Landing a
  // click's target scroll at the wrong (smaller) fraction under-shot the
  // trigger's end and froze the tween a few percent short of yPercent:0,
  // which is what left a visible gap at the top of the settled screen
  // (measured: 12px on a 600px-tall mockup, ~2%, matching a tween stopped at
  // progress ~0.90 instead of 1 under a power1.inOut ease).
  const timelineTotal = count - 2 + SWAP_DUR;

  const targetScrollFor = (index) => {
    const st = swapScrollTrigger;
    if (!st) return window.scrollY;
    // Slide 0 is already in place at progress 0; slide i completes when its
    // tween ends, at timeline position (i-1) + SWAP_DUR out of timelineTotal.
    const progress = index === 0 ? 0 : (index - 1 + SWAP_DUR) / timelineTotal;
    if (index === 0) return st.start;

    // The LAST slide has no following swap to overshoot into — only the dwell
    // and then the fade — so it can be biased well past its completion point.
    // The intermediate ones must stay inside their own short dwell. Without
    // this split, clicking the last title landed within a scrub-lag of the
    // tween's tail and rested at ~4% instead of fully arrived.
    const isLast = index === count - 1;
    const bias = isLast ? (1 - progress) * 0.6 : SETTLE_BIAS;
    return st.start + (st.end - st.start) * Math.min(progress + bias, 1);
  };

  titles.forEach((el, i) => {
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');

    const go = () => {
      gsap.to(window, {
        scrollTo: { y: targetScrollFor(i), autoKill: false },
        duration: 0.7,
        ease: 'power2.inOut',
      });
    };

    el.addEventListener('click', go);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        go();
      }
    });
  });
}

/* ---------- Morph transition Section 2 -> 2.1 ----------
   Runs on the TAIL of .intro's own scroll range rather than on a separate stage
   of its own. The previous version pinned #phone-mockup across a 35vh
   #morph-stage-1, but .intro's sticky grid unsticks the moment #intro ends, so
   the mockup was visually gone before that stage even began — and those 35vh
   became the empty band between ResLink and the Card Fan.

   Driving the fade from the last 25% of .intro instead means the mockup is still
   held by its own sticky grid while it fades, and Section 2.1 follows with no
   scroll budget in between. #morph-stage-1 is now 0-height and serves only as a
   stable anchor element. */
function initMorphTransition1() {
  gsap
    .timeline({
      scrollTrigger: {
        trigger: '#intro-scroll',
        // Starts AFTER a dwell on the completed last screen (see
        // INTRO_FADE_START_FRACTION) and finishes BEFORE the pin releases. Both are
        // measured from this section's top so they stay aligned at any viewport
        // size or section height.
        //
        // Two separate constraints are being satisfied here. Starting well clear of
        // the swap scrub stops the fade bleeding into a transition and ghosting the
        // mockup. Ending clear of the pin release gives ResLink a settled,
        // fully-faded frame before Section 2.1 pushes the page up, instead of the
        // fan arriving while the screen is still half-visible.
        start: () => `top top-=${introFadeStartDistance()}`,
        end: () => `top top-=${introFadeEndDistance()}`,
        scrub: scrubValue(),
        // Silent — a passive fade, communicated entirely by the visual.
      },
    })
    // No slide movement at all — the mockup simply fades out as one unit.
    //
    // This used to push the last slide to yPercent:-100. Because the swap is an
    // overlay reveal (slides below stay exactly where they are), sliding the top
    // one away just UNCOVERED the previous screen: the frame showed VoicePay again
    // while the title still read ResLink, and the half-departed slide sat frozen
    // mid-frame. Measured across the tail of the section, the visible screen
    // regressed from index 2 back to index 1 for every sample after the push
    // began. Fading the whole #phone-mockup keeps the last screen intact and in
    // place right up to the handoff, which is all this transition needs.
    //
    // Positioned at 0 (not 0.55) so the fade spans this trigger's WHOLE range and
    // therefore finishes exactly where the pin releases. At 0.55 it completed at
    // ~78% of the range, leaving ~300px where the mockup had already vanished, the
    // grid had unpinned and the card fan had not yet begun — measured viewport
    // coverage fell to 0.19 across that band.
    //
    // #phone-mockup is the only frame here — the MoneyDrop recipient
    // notification (see moneyDropScreen.js) is now entirely self-contained
    // INSIDE this same element (an absolutely-positioned sibling within its
    // own slide), so fading this one frame fades it too.
    .to('#phone-mockup', { autoAlpha: 0, ease: 'none' }, 0);
}

/* ---------- Section 2.1: fanned card deck (ref: cash.app "Cash App Card" section) ----------
   cash.app's own fan is a static illustration: every card shares one pivot point (same
   top/left), each rotated further than the last, with a single CSS transition animating
   between a closed/stacked state and the fanned resting state — no 3D, no scrub-driven
   depth, just a simple "unroll" of flat cards. Reproduced here as a short scrub (keeps
   this site's no-autoplay rule) instead of cash.app's on-view CSS transition, over a
   modest scroll range, then holds so the copy/CTA stays readable before Section 2.2. */
function initCardFan() {
  const cards = gsap.utils.toArray('.card-fan__card');
  const front = document.getElementById('card-fan-front');
  const copyEls = gsap.utils.toArray('.card-fan-section__copy > *');
  const angleStep = FAN_MAX_ANGLE / cards.length;

  // closed state: every card stacked flat behind the front card, no rotation yet
  gsap.set(cards, { rotate: 0, opacity: 0, scale: 0.94 });
  gsap.set(front, { y: 24, opacity: 0 });
  gsap.set(copyEls, { y: 16, opacity: 0 });

  // GSAP pin rather than CSS sticky (the CSS deliberately leaves position plain):
  // sticky only stays stuck for (sectionHeight - 100vh) and then scrolls away as a
  // passive side effect of running out of room, so the finished deck drifted up and
  // off while the remainder of the section scrolled by as bare dark background —
  // the "big whitespace between Card Fan and Ads Stack". A GSAP pin instead holds
  // the panel fixed for its whole range and releases in one frame at the end.
  //
  // Pin and scrub are two separate triggers on purpose: the pin spans the section's
  // full height so the deck stays on screen right up until Section 2.2 arrives,
  // while the scrub finishes in the first ~60% of that so the completed fan has a
  // beat to be read before it hands off. Driving both from one trigger would force
  // a choice between "animation too slow" and "panel released early".
  const pinEnd = () => `+=${document.getElementById('card-fan-section').offsetHeight}`;

  ScrollTrigger.create({
    trigger: '#card-fan-section',
    start: 'top top',
    end: pinEnd,
    pin: '.card-fan-section__pin',
    pinSpacing: false,
  });

  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: '#card-fan-section',
      // Starts as this section's top crosses 65% of the viewport height — while it
      // is rising into view, but well after Section 2's pin has released.
      //
      // This was 'top bottom' (a full viewport early), which is the bug being fixed:
      // because Section 2 is PINNED, starting a viewport early meant the dark panel
      // slid up over ResLink and the phone while they were still fully opaque and
      // being read (measured: 69% of the screen covered by the fan at 79% through
      // the intro, with the mockup still at opacity 1.00).
      //
      // 'top 65%' is a different thing: Section 2 has already unpinned and its grid
      // is leaving, so nothing live is being covered. It only means the fan's copy
      // and deck begin reading in during the panel's own approach instead of the
      // panel arriving as an empty dark rectangle — which is what left ~300px at
      // 0.28 viewport coverage in the handoff.
      start: 'top 65%',
      // 0.45 (not 0.6) of the section: with the timeline above finishing at 0.75
      // of the scrub, the fan is fully extended by ~0.34 of the section's scroll
      // and then simply holds, so there is a clear readable beat on the completed
      // deck before the pin releases and the page moves on.
      end: () => `+=${document.getElementById('card-fan-section').offsetHeight * 0.45}`,
      scrub: scrubValue(),
      // Silent — the fan unrolling is a passive scroll effect.
    },
  });

  // Explicit durations and a computed stagger so the deck is provably finished
  // before the scrub ends. Previously each card used GSAP's default 0.5s duration
  // at 0.09 stagger, so the last card started at 0.25 + 5*0.09 = 0.70 and ended at
  // 1.20 — past the end of the timeline. The scrub therefore ran out while the fan
  // was still unrolling: the deck was never fully extended before the section
  // released and pushed the page on (measured: it only reached its resting angles
  // ~30% into the pinned phase, and the last cards were still moving).
  //
  // Budget: copy 0 -> 0.18, front card 0.12 -> 0.42, deck 0.20 -> 0.75, then a
  // 0.25 hold on the completed fan. Everything lands by 0.75 of the scrub, and the
  // scrub itself ends well before the pin releases (see the two triggers above).
  const DECK_START = 0.2;
  const DECK_END = 0.75;
  const CARD_DUR = 0.22;
  const step = (DECK_END - DECK_START - CARD_DUR) / (cards.length - 1);

  tl.to(copyEls, { y: 0, opacity: 1, ease: 'none', duration: 0.18, stagger: 0.04 }, 0);
  tl.to(front, { y: 0, opacity: 1, ease: 'none', duration: 0.3 }, 0.12);

  // unroll: each card fans out to its resting angle and full size, back card first
  cards.forEach((card, i) => {
    const angle = FAN_MAX_ANGLE - i * angleStep;
    tl.to(
      card,
      { rotate: -angle, opacity: 1, scale: 1, ease: 'none', duration: CARD_DUR },
      DECK_START + i * step
    );
  });
}

/* ---------- Section 2.2: 2D stacking ad cards ----------
   Each new card arrives from below and lands in FRONT at full size; every card
   already in the deck simultaneously recedes one layer — it scales DOWN and sits
   BELOW the newcomer. So card 1 ends up below and smaller than card 2, cards 1+2
   below and smaller than card 3, and so on through card 5.

   The layered look needs every receded card to leave a band of its own TOP EDGE
   visible above the card in front of it. Getting that offset right is the whole
   trick, so it is solved directly rather than nudged:

     A card is centred in the pin, then scaled about its BOTTOM edge
     (transform-origin: bottom center, see CSS). Scaling to `scale` therefore
     already raises its top edge by (1 - scale) * height on its own. To place that
     top edge exactly `depth * PEEK` above the front card's top edge, the y offset
     must be:

       y = depth * PEEK - (1 - scale) * height          [negative = upward]

     The scale term is SUBTRACTED. Adding it instead inverts the deck (the free
     lift from scaling outweighs the peek spacing, so the smallest card ends up
     highest), and omitting it entirely buries the back cards behind the front one.

   Because the stack only ever grows upward, its optical centre would drift off the
   top of the pin; DECK_SHIFT pushes every card — front one included — back down by
   half the total peek so the deck stays centred at every stage.

   z-index comes from the markup (card i has z-index i), so a later card always
   paints over an earlier one and nothing needs to animate z-index. */
// Spacing between stacked layers. Raised from 18px: at that value the receded
// cards sat almost flush against the card in front and the deck read as one thick
// slab rather than five distinct layers.
const AD_STACK_PEEK = 30; // px of each receded card's top edge left visible
const AD_STACK_SCALE_STEP = 0.04; // each layer back is 4% smaller than the one in front

// Extra timeline time held after the last card lands, expressed in the same units
// as the per-transition duration (1 unit = one card handoff). Without it the
// timeline ended on the exact frame card 5 arrived, so the pin released and the
// whole deck started scrolling away while that card was still settling — the
// "bottom card scrolled up too early".
//
// The hold is padding at the END of the timeline, so it governs how long the
// COMPLETED deck stays put — it does nothing for the spacing between cards 1-4
// (that is AD_STACK_MOVE's job). Both matter and they are independent.
const AD_STACK_HOLD = 1;

/* One card handoff = 1 timeline unit, of which the MOTION occupies only
   AD_STACK_MOVE and the remaining (1 - AD_STACK_MOVE) is a dwell on the card that
   just landed.

   Previously each transition ran duration:1 at position i-1, i.e. back-to-back
   with no gap: card i+1 started rising on the exact frame card i finished
   arriving, so the next card was already climbing the screen while the current
   one still sat unread at full size in front — the reported "next card pulled up
   before the previous one was fully scrolled up".

   Raising AD_STACK_HOLD alone could not fix this: that pads the END of the
   timeline only, so it holds the FINAL card and leaves cards 1-4 overlapping
   exactly as before. The dwell has to be per-transition, which is what this is.

   The dwell is necessary but was not sufficient on its own — see parkY() for the
   second half of this bug, where the waiting card was never off-screen to begin
   with and so showed a permanent strip below the front card even while dwelling.

   0.55 motion / 0.45 dwell mirrors SWAP_DUR in the intro for the same reason: with
   snap removed the page can rest at any scroll position, so keeping each card
   settled for nearly half its slot means most resting positions land on a
   readable card rather than mid-handoff. */
const AD_STACK_MOVE = 0.55;

function init2dAdsStack(count) {
  const cards = gsap.utils.toArray('.brand-card');
  if (!cards.length) return;

  const cardHeight = () => cards[0].getBoundingClientRect().height || 1;
  const deckShift = () => ((count - 1) * AD_STACK_PEEK) / 2;

  // depth 0 = the front card; depth N = N layers back in the stack.
  const scaleFor = (depth) => 1 - depth * AD_STACK_SCALE_STEP;
  const offsetFor = (depth) =>
    deckShift() - depth * AD_STACK_PEEK - (1 - scaleFor(depth)) * cardHeight();

  // Where a not-yet-arrived card waits: fully below the fold, measured against the
  // VIEWPORT rather than the card's own height.
  //
  // This was `yPercent: 110`, which is only "below the fold" if the card is at
  // least as tall as the viewport. It is not — the card is min(64vh, 520px), so on
  // a 900px screen 110% of its own height moved it to top:762, leaving 138px of it
  // permanently inside the frame. Measured: the waiting card sat at exactly
  // top=762 / 15% visible for EVERY sample of every dwell, so a strip of the next
  // card showed under the front card the whole time — the reported "next card
  // scrolled up before the previous one was fully scrolled up", visible as a green
  // band beneath card 1.
  //
  // Parking a full viewport height below the card's centred rest position puts it
  // genuinely off-screen at any card size or viewport size, so it appears only when
  // its own transition actually starts.
  const parkY = () => window.innerHeight;

  // Card 1 starts as the front card; the rest wait off-screen below at full size
  // and arrive as the new front-most layer.
  gsap.set(cards[0], { yPercent: 0, y: () => offsetFor(0), scale: 1 });
  gsap.set(cards.slice(1), { yPercent: 0, y: parkY, scale: 1 });

  // Clamped to the sticky pin's actual stuck window (see .brand-stack-section CSS).
  // A plain 'bottom bottom' would keep tweening cards after the pin had already
  // released and begun scrolling away, stranding the stack mid-transition in dead
  // space; ending short of that keeps every frame of the animation on a pinned deck.
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: '#brand-stack-section',
      start: 'top top',
      // Explicit px, computed from the section's real height. This was
      // 'bottom bottom-=100vh': ScrollTrigger's start/end offset syntax resolves
      // px and % but NOT vh, so that offset did not land where it read as landing
      // and the timeline's end drifted away from the sticky pin's release point.
      // The deck therefore finished early and then scrolled off the top of the
      // screen while the tail of the section went by (measured at 460vh: all cards
      // landed by 58% of the section, and by 94% the deck sat at top:-512).
      //
      // The sticky pin (see .brand-stack-section__pin) stays stuck for exactly
      // (sectionHeight - 100vh), so ending the scrub there makes the last frame of
      // the animation coincide with the frame the pin lets go.
      end: () =>
        `+=${document.getElementById('brand-stack-section').offsetHeight - window.innerHeight}`,
      scrub: scrubValue(),
      // The timeline is (count-1) transitions + AD_STACK_HOLD units long, and
      // ScrollTrigger maps that whole length across the range above — so the hold
      // consumes real scroll distance at the end, keeping the finished deck pinned
      // instead of letting it drift off as the last card lands.
      invalidateOnRefresh: true,
      // Silent — the brand-card stacking is passive scroll motion.
    },
  });

  // 'power2.inOut', not 'none'. The incoming card starts fully below the fold and
  // is on screen for most of its travel, so a linear ramp spends a long time with
  // two cards competing for the frame. Easing moves it through that ambiguous band
  // quickly and settles it softly into the deck; combined with the dwell below,
  // the card in front is at rest for the majority of each slot.
  const EASE = 'power2.inOut';

  for (let i = 1; i < count; i++) {
    // incoming card rises into the front-of-deck slot at full size
    tl.to(
      cards[i],
      { y: () => offsetFor(0), scale: 1, ease: EASE, duration: AD_STACK_MOVE },
      i - 1
    );
    // everything already in the deck drops one layer further back — in lockstep
    // with the newcomer (same position, same duration, same ease) so the deck
    // recedes as the card lands rather than shifting under a card already in place.
    for (let j = 0; j < i; j++) {
      const depth = i - j;
      tl.to(
        cards[j],
        {
          y: () => offsetFor(depth),
          scale: scaleFor(depth),
          ease: EASE,
          duration: AD_STACK_MOVE,
        },
        i - 1
      );
    }
  }

  // Pad the timeline past the final transition. `set` on an already-correct value
  // is a no-op visually; its only job is to extend the timeline's duration so the
  // trailing hold above actually occupies scroll distance.
  tl.set({}, {}, count - 1 + AD_STACK_HOLD);
}
