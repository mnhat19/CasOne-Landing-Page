import { gsap } from '../gsap.js';
import { allowDecorativeLoops } from '../motion.js';
import { initCaretBlink, typeInto } from '../screenLoop.js';
import { t } from '../../data/i18n.js';

/* Live, looping reproduction of the MoneyDrop radar screen (ref:
   assets/usp/moneydrop1-3.jpg), in place of a static screenshot. Self-contained
   DOM + GSAP: no ScrollTrigger, no scroll dependency, no image request.

   Two independent animations run at once, deliberately decoupled:
     - the radar sweep: a wide (~200deg) trailing gradient arc rotating at a
       strictly constant angular velocity, forever, regardless of what the
       amount/confirm UI is doing (a real BLE scan doesn't pause because the
       user is typing an amount). Measured against all three reference
       frames, the shaded region is a wide fading TAIL behind the bright
       leading edge, not a flat-coloured narrow band — moneydrop1.jpg and
       moneydrop3.jpg both show ~200-260deg of visible shading.
     - the amount/confirm sequence: idle -> amount typed character-by-character
       with a blinking caret -> confirm button appears -> confirmed amount
       shown at the dial centre -> back to idle. The recipient's notification
       (see initRecipientNotification) now appears DURING this sequence,
       timed to land just before the confirmed amount shows at the dial
       centre — see the 'reveal' label in initAmountLoop.

   The sweep is rendered with a CSS conic-gradient rotated via `transform`
   rather than an SVG path recomputed every frame: a transform is a
   GPU-composited property the browser can animate smoothly with no layout
   or paint work per tick, which is what a redrawn SVG path was missing (the
   per-frame attribute rewrite was the source of the reported flicker). */
const SWEEP_PERIOD_S = 4; // seconds per full 360deg revolution, constant speed

/* The amount pill's two measured widths, as a share of the screen's width
   (ref: moneydrop1/3.jpg vs moneydrop2.jpg — the pill spans x 220-500 = 39.0%
   at rest and x 38-641 = 83.9% once an amount is entered and the confirm
   button appears). The pill really does resize between these states in the
   app, so the loop tweens between them rather than holding one fixed width. */
/* Measured row total in the entered state is 89.4cqw (x 38-681). The inner
   wrapper already insets 5.3cqw each side, leaving 89.4cqw of usable width, so
   the pill takes that minus the confirm button and the gap between them. */
const PILL_W_IDLE = '39cqw';
const PILL_W_ENTERED = '62cqw';
/* The confirm slot collapses to nothing when idle so the pill stays centred
   on the screen; it opens to the button's own width (plus its gap) when an
   amount is being entered. */
const CONFIRM_SLOT_W_IDLE = '0cqw';
const CONFIRM_SLOT_W_ENTERED = '27cqw';

export function renderMoneyDropScreen() {
  const d = t('moneyDrop');

  const wrap = document.createElement('div');
  wrap.className = 'moneydrop-screen';
  // Every animation this component starts (the radar sweep tween, the
  // caret-blink timeline, the recursive amount-loop, the recipient
  // notification's resize listener/MutationObserver/detached-body element)
  // is designed to run for the lifetime of THIS element and no longer. On a
  // language switch, main.js's mountApp() calls .destroy() on every element
  // under #app that has one (see main.js) before clearing the DOM — without
  // that, this component was confirmed to leak one live, permanently-running
  // copy of everything below per remount (see git history / the reported
  // "MoneyDrop freezes" bug), because none of it was ever explicitly torn
  // down and GSAP does not auto-kill tweens just because their target left
  // the document.
  const cleanups = [];
  wrap.destroy = () => cleanups.splice(0).forEach((fn) => fn());

  /* Everything registered here is held (not killed) while this screen is
     off-viewport — see watchLiveScreenVisibility in sections/intro.js, which
     calls wrap.setPaused(). Only self-contained animations that live INSIDE the
     phone frame are listed: the recipient notification is deliberately excluded
     because it is a `position: fixed` element in viewport space, and freezing it
     mid-flight could leave it parked over unrelated content. It is a short,
     occasional timeline, so leaving it alone costs nothing. */
  const pausables = [];
  wrap.setPaused = (paused) => {
    pausables.forEach((anim) => (paused ? anim.pause() : anim.resume()));
  };

  wrap.innerHTML = `
   <div class="moneydrop-screen__inner">
    <div class="moneydrop-screen__dial">
      <div class="moneydrop-screen__sweep" aria-hidden="true">
        <div class="moneydrop-screen__sweep-spin">
          <!-- The bright green radius at the sweep's leading edge. It lives
               INSIDE the rotating layer so it stays welded to the wash's
               leading edge for free, instead of needing its own synced tween
               (which is what the old per-frame SVG line required). -->
          <span class="moneydrop-screen__sweep-edge"></span>
        </div>
      </div>
      <div class="moneydrop-screen__ring" aria-hidden="true"></div>
      <svg class="moneydrop-screen__bt" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2 L17 6.5 L12.7 10 L17 13.5 L12 18 V13.2 L8.3 16.3 L7 15 L11 11.5 L7 8 L8.3 6.7 L12 9.8 Z" />
      </svg>
      <div class="moneydrop-screen__center-amount">
        <span class="moneydrop-screen__center-value"></span>
        <span class="moneydrop-screen__center-label">${d.receivedLabel}</span>
      </div>
    </div>

    <div class="moneydrop-screen__actions">
      <div class="moneydrop-screen__pill">
        <span class="moneydrop-screen__pill-placeholder">${d.amountPlaceholder}</span>
        <span class="moneydrop-screen__pill-typed">
          <!-- The teardrop handle is a CHILD of the caret so it tracks the
               caret's position as characters are typed, instead of being
               pinned to a fixed offset from the pill's edge. -->
          <span class="moneydrop-screen__pill-value"></span><span class="moneydrop-screen__caret"><span class="moneydrop-screen__pill-drop" aria-hidden="true"></span></span>
        </span>
      </div>
      <div class="moneydrop-screen__confirm-slot">
        <button class="moneydrop-screen__confirm" type="button" tabindex="-1">${d.confirm}</button>
      </div>
    </div>

    <div class="moneydrop-screen__nearby">
      <span class="moneydrop-screen__nearby-title">${d.nearbyTitle}</span>
      <span class="moneydrop-screen__nearby-empty">${d.nearbyEmpty}</span>
    </div>
   </div>
  `;

  /* Decorative and infinite — see allowDecorativeLoops(). The dial, ring, glyph
     and pill all still render statically; only the sweep rotation and the
     type-in/confirm sequence are skipped. */
  const runLoops = allowDecorativeLoops();

  if (runLoops) {
    const sweep = initRadarSweep(wrap);
    cleanups.push(() => sweep.kill());
    pausables.push(sweep);
  }

  // Takes no argument: this screen is created on <body> in viewport space, not
  // inside `wrap` — see the long note on the function itself.
  const { play: revealRecipient, destroy: destroyRecipient } = initRecipientNotification();
  cleanups.push(destroyRecipient);

  if (runLoops) {
    const amountLoop = initAmountLoop(wrap, d.amountValue, revealRecipient);
    cleanups.push(amountLoop.destroy);
    pausables.push(amountLoop);
  }

  return wrap;
}

/* ---------- The recipient's phone (ref: attached notification screenshot) ----------
   OWNED entirely by this component — it is created here, animated here, and
   removed here — but appended as a sibling of #phone-mockup (inside
   .intro__phone-col) rather than nested inside `root` (.moneydrop-screen).
   That placement is necessary, not a shortcut: .moneydrop-screen sits inside
   .phone-mockup__slide inside #phone-mockup, and BOTH of those clip their
   content (`overflow: hidden`), so a sibling positioned "just below" the
   phone at its own size would be invisibly cropped away if it lived inside
   that chain. .intro__phone-col does not clip, so appending there is what
   lets this screen actually be seen below the phone.

   That is the ONLY thing this function touches outside MoneyDrop's own
   slide, and it is additive — a new element, never a mutation of
   #phone-mockup or anything VoicePay/ResLink use. A previous version instead
   rendered this into a SEPARATE phone-mockup frame (#phone-mockup-recipient)
   under a shared .intro__phone-pair wrapper, and shrank #phone-mockup itself
   via `scale` to make room — that DID mutate the shared frame, so whichever
   screen happened to be on top when the notification's internal timer fired
   got shrunk along with it. That is also why the timing looked wrong from
   the outside: the notification ran on its own clock, decoupled from
   intro.js's scroll-driven slide swap, so it could visibly fire while
   VoicePay or ResLink were the active slide. Neither bug is reachable now:
   #phone-mockup is never touched, and this element is explicitly hidden
   whenever MoneyDrop's slide is not the active one (see the visibility guard
   below), regardless of what this component's own loop is doing. */
/* How far past the phone's own right edge the notification's resting
   position sits, and the minimum breathing room kept against the viewport's
   own right edge. Both real px, not cqw — this positioning happens in
   viewport space (via `position: fixed`), outside the phone's own container-
   query context entirely. */
const RECIPIENT_GAP_PX = 24;
const RECIPIENT_VIEWPORT_MARGIN_PX = 16;

function initRecipientNotification() {
  const notif = t('moneyDrop.notification');

  const wrap = document.createElement('div');
  wrap.className = 'moneydrop-recipient';
  // Decorative reproduction of the recipient device — see the inert note in
  // sections/intro.js. This one lives on <body>, so it is set here.
  wrap.inert = true;
  wrap.innerHTML = `
    <div class="moneydrop-recipient__dim" aria-hidden="true"></div>
    <div class="moneydrop-recipient__statusbar" aria-hidden="true">
      <span>${notif.time}</span>
    </div>
    <div class="moneydrop-recipient__card">
      <img class="moneydrop-recipient__bank" src="/assets/images/bidv_square_logo.webp" alt="" aria-hidden="true" width="512" height="512" />
      <div class="moneydrop-recipient__body">
        <span class="moneydrop-recipient__sender">${notif.sender}</span>
        <span class="moneydrop-recipient__message">${notif.message}</span>
      </div>
      <button class="moneydrop-recipient__btn moneydrop-recipient__btn--reject" type="button" tabindex="-1" aria-hidden="true">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="#8a8f98" stroke-width="2" stroke-linecap="round"/></svg>
      </button>
      <button class="moneydrop-recipient__btn moneydrop-recipient__btn--accept" type="button" tabindex="-1" aria-hidden="true">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
    </div>
  `;
  // Appended to <body>, not .intro__phone-col: this element is now
  // `position: fixed` and positioned in raw viewport coordinates (see
  // positionNextToPhone below), so it has no need of — and should not
  // inherit any transform/stacking context from — the phone column at all.
  document.body.appendChild(wrap);

  const notifDim = wrap.querySelector('.moneydrop-recipient__dim');
  const notifCard = wrap.querySelector('.moneydrop-recipient__card');

  // Reads #phone-mockup's REAL on-screen position every time this is called
  // and places the notification just to its right, clamped so it can never
  // extend past the viewport's own right edge regardless of window width —
  // a pure-CSS `left: 100% + gap` offset from the phone's own column had no
  // way to do this clamping and could push the whole card off-screen on
  // narrower windows (the reported bug: the card rendered mostly clipped
  // past the browser's right edge). If the phone can't be found (a
  // standalone embed of this component), falls back to centring in the
  // viewport rather than crashing.
  function positionNextToPhone() {
    const phone = document.getElementById('phone-mockup');
    const cardWidth = wrap.getBoundingClientRect().width || wrap.offsetWidth;
    if (!phone) {
      gsap.set(wrap, { left: (window.innerWidth - cardWidth) / 2, top: 0, xPercent: 0 });
      return;
    }
    const rect = phone.getBoundingClientRect();

    /* Two arrangements, chosen by whether the viewport can actually hold both
       devices side by side.

       Wide: beside the sender's phone, as designed.

       Narrow (phones): there is no "beside" — two 9:19.5 frames need ~492px on a
       390px screen — so it takes the sender phone's own box and slides in over it
       as a device swap. Clamping a beside-position instead (what this used to do)
       put it at left:97 on a 390px screen: overlapping the phone by two thirds,
       covering the radar it is meant to accompany, and 90px taller than it. The
       matching CSS is under .moneydrop-recipient in section-intro.css.

       The test is geometric rather than a width breakpoint so the two agree
       automatically at whatever size the phone resolves to. */
    const fitsBeside =
      rect.right + RECIPIENT_GAP_PX + cardWidth <= window.innerWidth - RECIPIENT_VIEWPORT_MARGIN_PX;

    const left = fitsBeside
      ? rect.right + RECIPIENT_GAP_PX
      : // Same box as the phone, then clamped so a phone hanging off either edge
        // still cannot push the card out of the viewport.
        Math.min(
          Math.max(rect.left, RECIPIENT_VIEWPORT_MARGIN_PX),
          Math.max(window.innerWidth - cardWidth - RECIPIENT_VIEWPORT_MARGIN_PX, 0)
        );
    gsap.set(wrap, { left, top: rect.top });
  }
  positionNextToPhone();
  window.addEventListener('resize', positionNextToPhone);

  // Slides in horizontally from further right of its (already clamped)
  // resting position, so the motion still reads even when the resting spot
  // has been pulled all the way in against the viewport edge — the previous
  // fixed xPercent offset assumed a resting position with room to its right,
  // which the clamp above can no longer guarantee.
  gsap.set(wrap, { xPercent: 18, autoAlpha: 0 });
  gsap.set(notifDim, { opacity: 0 });
  gsap.set(notifCard, { yPercent: -140, opacity: 0 });

  // Visibility guard: this screen must never show while a DIFFERENT slide
  // (VoicePay/ResLink) is active, however the amount-loop's own timer is
  // running. `.intro__title-item[data-index="0"][data-active]` is intro.js's
  // own source of truth for which slide is currently on screen; a
  // MutationObserver mirrors it here rather than intro.js calling into this
  // component, which is what keeps the two files decoupled. If the markup
  // intro.js expects isn't present (a standalone embed of this component),
  // isActive() defaults to true so the loop still plays.
  const titleEl = document.querySelector('.intro__title-item[data-index="0"]');
  let isActive = () => true;
  let obs = null;
  if (titleEl) {
    isActive = () => titleEl.dataset.active === 'true';
    obs = new MutationObserver(() => {
      // If the notification is on screen and MoneyDrop stops being the
      // active slide mid-beat (e.g. a fast scroll/title click), snap it out
      // of the way immediately rather than leaving it visible over whatever
      // slide just took over.
      if (!isActive()) gsap.set(wrap, { autoAlpha: 0 });
    });
    obs.observe(titleEl, { attributes: true, attributeFilter: ['data-active'] });
  }

  // Tracks whichever timeline `play()` currently has in flight, so destroy()
  // can kill it — without this, a remount mid-notification left the old
  // timeline running to completion against a detached `wrap`.
  let activeTl = null;
  let destroyed = false;

  function play() {
    return new Promise((resolve) => {
      if (destroyed || !isActive()) {
        resolve();
        return;
      }
      // Re-measure the phone's position right before playing — the page may
      // have scrolled or resized since the notification was created (it is
      // built once but played on every loop), and #phone-mockup is pinned by
      // ScrollTrigger for most of this section's scroll range, so its
      // viewport position can change between plays even though the element
      // itself never moves in the DOM.
      positionNextToPhone();

      const tl = gsap.timeline({ onComplete: resolve });
      activeTl = tl;

      tl.set(wrap, { autoAlpha: 1 });
      tl.to(wrap, { xPercent: 0, duration: 0.5, ease: 'power2.out' }, 'open');

      // Recipient's own notification: dim first (its background darkening),
      // then the card itself slides down from the top like a real system
      // notification banner.
      tl.to(notifDim, { opacity: 1, duration: 0.4 }, 'open+=0.15');
      tl.to(
        notifCard,
        { yPercent: 0, opacity: 1, duration: 0.5, ease: 'back.out(1.4)' },
        'open+=0.3'
      );

      tl.to({}, { duration: 1.6 });

      // Resolve: card retracts, dim clears, the whole screen slides back out.
      tl.to(notifCard, { yPercent: -140, opacity: 0, duration: 0.3, ease: 'power2.in' }, 'close');
      tl.to(notifDim, { opacity: 0, duration: 0.3 }, 'close');
      tl.to(wrap, { xPercent: 18, duration: 0.45, ease: 'power2.inOut' }, 'close+=0.15');
      tl.set(wrap, { autoAlpha: 0 });
    });
  }

  // Tears down every piece of long-lived state this function created:
  // the resize listener (permanent on `window`), the MutationObserver
  // (permanent on the title element), any in-flight timeline, and — the
  // confirmed bug — the `wrap` element itself, which lives on
  // <body> and is therefore NEVER reached by #app being cleared.
  function destroy() {
    destroyed = true;
    window.removeEventListener('resize', positionNextToPhone);
    obs?.disconnect();
    activeTl?.kill();
    wrap.remove();
  }

  return { play, destroy };
}

// Continuous constant-speed rotation via a plain CSS transform tween — no
// per-frame DOM/attribute writes, so there is nothing here that can flicker.
// `repeat: -1` means this tween never ends on its own, so it is returned for
// the caller to both kill on teardown and pause while off-viewport; left to
// itself it keeps ticking against a detached node forever.
function initRadarSweep(root) {
  return gsap.to(root.querySelector('.moneydrop-screen__sweep-spin'), {
    rotate: 360,
    duration: SWEEP_PERIOD_S,
    ease: 'none',
    repeat: -1,
  });
}

// Types the amount into the pill one character at a time with a blinking
// caret, holds, shows confirm, then plays the confirmed state at the dial
// centre before resetting — matching moneydrop1 -> moneydrop2 -> moneydrop3.
// The pill's own box (width/height) never changes across any of this: the
// placeholder and typed spans are both absolutely positioned to fill the same
// fixed-size box, and the confirm button lives in a permanently-reserved slot
// that only toggles opacity — so nothing here ever reflows the row.
function initAmountLoop(root, amountValue, revealRecipient) {
  const pill = root.querySelector('.moneydrop-screen__pill');
  const pillValue = root.querySelector('.moneydrop-screen__pill-value');
  const pillTyped = root.querySelector('.moneydrop-screen__pill-typed');
  const pillPlaceholder = root.querySelector('.moneydrop-screen__pill-placeholder');
  const pillDrop = root.querySelector('.moneydrop-screen__pill-drop');
  const confirmBtn = root.querySelector('.moneydrop-screen__confirm');
  const confirmSlot = root.querySelector('.moneydrop-screen__confirm-slot');
  const centerAmount = root.querySelector('.moneydrop-screen__center-amount');
  const centerValue = root.querySelector('.moneydrop-screen__center-value');
  const caret = root.querySelector('.moneydrop-screen__caret');

  gsap.set([pillTyped, confirmBtn, centerAmount], { opacity: 0 });
  gsap.set(confirmBtn, { scale: 0.9 });
  // xPercent only (NOT yPercent): the CSS places this block's TOP at the dial
  // centre plus a measured margin so it hangs below the Bluetooth glyph, so
  // it must not also be pulled up by half its own height. xPercent still has
  // to come from GSAP rather than a CSS translate, because GSAP owns the whole
  // transform property once the reveal tween writes `y` to it — a static CSS
  // translateX(-50%) would be discarded on the first tween (that discarding
  // was a real bug: it left the amount ~72px left of the dial's centre).
  gsap.set(centerAmount, { xPercent: -50, y: 8 });
  gsap.set(pillDrop, { opacity: 0 });
  gsap.set(pill, { width: PILL_W_IDLE });
  gsap.set(confirmSlot, { width: CONFIRM_SLOT_W_IDLE });

  // Shared with ResLink's identical amount field — see initCaretBlink in
  // js/screenLoop.js for why it animates backgroundColor rather than opacity.
  const caretTl = initCaretBlink(caret);

  // `loop()` re-invokes itself forever via onComplete — the only way to stop
  // it is to check this flag before building the NEXT lap's timeline, and to
  // kill whichever lap is currently in flight (see destroy() at the bottom).
  let destroyed = false;
  let currentTl = null;

  function loop() {
    if (destroyed) return;
    const tl = gsap.timeline({ onComplete: loop });
    currentTl = tl;

    // --- idle (moneydrop1.jpg): narrow centred pill, empty placeholder ---
    tl.call(() => {
      pillValue.textContent = '';
    });
    tl.set(pillPlaceholder, { opacity: 1 });
    tl.set(pillTyped, { opacity: 0 });
    tl.set(pill, { width: PILL_W_IDLE });
    tl.set(confirmSlot, { width: CONFIRM_SLOT_W_IDLE });
    tl.to({}, { duration: 1.6 });

    // --- the field takes focus: the pill widens and the confirm button
    //     appears alongside it, then the amount types in (moneydrop2.jpg) ---
    tl.to(pill, { width: PILL_W_ENTERED, duration: 0.4, ease: 'power2.out' }, 'focus');
    tl.to(
      confirmSlot,
      { width: CONFIRM_SLOT_W_ENTERED, duration: 0.4, ease: 'power2.out' },
      'focus'
    );
    tl.to(confirmBtn, { opacity: 1, scale: 1, duration: 0.35 }, 'focus+=0.1');
    tl.to(pillPlaceholder, { opacity: 0, duration: 0.2 }, 'focus');
    tl.set(pillTyped, { opacity: 1 });
    tl.to(pillDrop, { opacity: 1, duration: 0.2 });
    typeInto(tl, pillValue, amountValue);
    tl.to({}, { duration: 1.1 });

    // --- confirmed (moneydrop3.jpg): the row collapses back to its narrow
    //     resting state, and the recipient's notification (see
    //     initRecipientNotification) now plays AT THE SAME TIME as the
    //     confirmed amount appears at the dial centre — both are kicked off
    //     together here rather than the dial reveal waiting on the
    //     notification's own promise to resolve first. ---
    tl.to([pillTyped, pillDrop, confirmBtn], { opacity: 0, duration: 0.25 }, 'confirm');
    tl.to(pill, { width: PILL_W_IDLE, duration: 0.4, ease: 'power2.inOut' }, 'confirm');
    tl.to(
      confirmSlot,
      { width: CONFIRM_SLOT_W_IDLE, duration: 0.4, ease: 'power2.inOut' },
      'confirm'
    );
    tl.to(pillPlaceholder, { opacity: 1, duration: 0.25 }, 'confirm+=0.2');
    tl.call(() => {
      centerValue.textContent = amountValue;
      revealRecipient();
    });
    tl.to(centerAmount, { opacity: 1, y: 0, duration: 0.35 });
    tl.to({}, { duration: 1.4 });
    tl.to(centerAmount, { opacity: 0, y: -8, duration: 0.35 });
    tl.to({}, { duration: 0.3 });
  }

  loop();

  return {
    destroy: () => {
      destroyed = true;
      caretTl.kill();
      currentTl?.kill();
    },
    /* Held rather than killed: the lap in flight keeps its playhead, and because
       a paused timeline can never reach onComplete, loop() cannot queue another
       lap while suspended either. */
    pause: () => {
      caretTl.pause();
      currentTl?.pause();
    },
    resume: () => {
      if (destroyed) return;
      caretTl.resume();
      currentTl?.resume();
    },
  };
}
