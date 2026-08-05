import { gsap } from '../gsap.js';
import { allowDecorativeLoops } from '../motion.js';
import { t } from '../../data/i18n.js';

/* Live, looping reproduction of the VoicePay navbar screen (ref:
   assets/usp/voicepay.jpg, voicepay1.jpg), in place of a static screenshot.
   Self-contained DOM + GSAP: no ScrollTrigger, no scroll dependency, no image
   request.

   Effects, all matching the reference:
     - a soft blue glow breathing behind the mic button
     - a Google/Gemini-style iridescent bloom bleeding OUTWARD from the navbar's
       whole outline, its hues drifting slowly around the shape
     - a rainbow gradient light travelling around the small status pill's border
     - a pulsing teal status dot on the "Đang lắng nghe" pill

   Everything is driven by CSS custom properties / transforms rather than
   per-frame DOM writes, so they are cheap, GPU-friendly loops — nothing here
   recomputes layout each tick. */
const GLOW_PERIOD_S = 2.6;
const BORDER_LIGHT_PERIOD_S = 5;
const DOT_PERIOD_S = 1.2;
/* The mic's irregular "catching your voice" pulse. Unlike the smooth,
   perfectly periodic breathing glow (GLOW_PERIOD_S), real audio amplitude is
   bursty — a beat lands, then a lull, then two quick beats. Reproduced as a
   queue of short scale pulses with RANDOMISED duration/size/gap rather than
   one repeating tween, so consecutive laps are never identical. */
const MIC_PULSE_MIN_S = 0.16;
const MIC_PULSE_MAX_S = 0.34;
const MIC_PULSE_GAP_MIN_S = 0.1;
const MIC_PULSE_GAP_MAX_S = 0.5;
const MIC_PULSE_SCALE_MIN = 1.03;
const MIC_PULSE_SCALE_MAX = 1.1;
/* One full rotation of the iridescent bloom's hue wheel. Slow on purpose: in
   Google's AI-mode search bar and Gemini's "Ask me anything" field the colour
   does not race around the edge, it drifts — the light reads as ambient rather
   than as an object in motion. The previous version animated discrete comets
   at 3.4s a lap, which is what made it read as crude. */
const BLOOM_PERIOD_S = 11;

/* ---------- Navbar outline geometry ----------
   The bar is a pill with a circular bite taken out of its top edge for the mic.

   CRITICAL: the viewBox aspect must MATCH the bar's rendered aspect. The
   previous version used a 1000x200 box with preserveAspectRatio="none", which
   stretched it ~5x horizontally — so the recess, specified as a circular arc,
   rendered as a wide ellipse and its clearance from the (still circular) mic
   button varied all the way round. That is the reported "recessed area isn't
   evenly spaced from the microphone button circle".

   These units are cqw, i.e. the same units the CSS sizes the bar in, so the
   viewBox is literally the bar's own box and every circle stays a circle.

   For that to hold, the SVG's scale must be ISOTROPIC — the same px-per-unit on
   both axes. It is not automatic: measured, an earlier padded viewBox rendered
   at scaleX 2.769 / scaleY 2.833 because the same cqw padding is a different
   FRACTION of the bar's width than of its (much smaller) height. The viewBox
   and the element's CSS size are therefore both derived from PAD below, and the
   navbar carries no CSS padding of its own, so the two agree exactly. */
const BAR_W = 84; // cqw — must match .voicepay-screen__navbar width
const BAR_H = 17; // cqw — must match .voicepay-screen__navbar-fill height
const BAR_R = BAR_H / 2; // pill end radius

/* How far the bloom is allowed to bleed past the bar on every side. Exported
   into the CSS as a literal below; the two MUST match or the scale stops being
   isotropic and circles turn into ellipses again. */
const PAD = 17; // cqw

/* The mic's SIZE, in the same units.

   Measured off assets/usp/voicepay.jpg by FLOOD-FILLING the mic's dark disc
   from a seed inside it (bar spans y 153-247 at x=200, so it is 94px tall):

     mic blob bbox 313-407 x 111-206  => 95.5px across
     mic diameter / bar height        = 95.5 / 94 = 1.016

   The flood fill matters. A previous pass took the min/max dark x per ROW,
   which merged the mic with the "Tài khoản" card icon further right and
   reported the mic as 197px — nearly twice its real size. Sizing the button
   from that made it swallow the bar. */
const MIC_D = BAR_H * 1.016;
const MIC_R = MIC_D / 2;

/* The mic's VERTICAL POSITION, measured the same way as its size: flood-fill
   the dark disc in assets/usp/voicepay.jpg (bbox 313-407 x 111-206) and
   compare to the bar (top 153, bottom 247, height 94):

     mic centre below the bar's top edge = 5.5 / 94 = 0.059 of the bar's height
     fraction of the mic ABOVE the top edge = (153-111) / 95 = 44.2%

   A previous revision pushed this centre much further down (to ~0.37*BAR_H),
   reasoning that a shallow-looking recess must mean the mic sat too high. That
   reasoning was backwards: re-measuring the reference's protrusion afterward
   showed 44.2% of the mic sits above the flat edge, and pushing the centre
   down cut that to ~13% — the mic read as sunk into the bar rather than
   perched on it, which is the "positioned slightly lower than it actually is"
   the deeper revision introduced. The literal 0.059 is correct; it was never
   the source of the shallow-scoop complaint (see MIC_GAP below for that). */
const MIC_CY = BAR_H * 0.059;

/* Uniform clearance between the mic's rim and the recess: the recess is a
   circle CONCENTRIC with the mic, so this gap is the same at every angle by
   construction. Measured by casting rays outward from the mic's rim and
   finding the peak border tint on each: the gap clusters around 6px against
   the reference's 94px bar => ~0.064*BAR_H, confirmed separately by scanning
   straight down from the mic's centre (the border line sits only ~5px past
   the mic's own bottom edge). Nudged up slightly because the reference's
   border is a soft blurred line whose peak sits inside the visual gap. */
const MIC_GAP = BAR_H * 0.09;
const CUT_R = MIC_R + MIC_GAP;

/* Builds the bar's outline as ONE smooth compound curve: a rounded cap, a flat
   run, a curve bending down and inward into the recess, a symmetric arc
   hugging the mic with its single lowest point on the centre axis, a mirrored
   curve back out, a flat run, the other rounded cap, and a straight line
   across the bottom — symmetric about the vertical centre line throughout.

   The recess is a circle CONCENTRIC with the mic (centre (cx, MIC_CY), radius
   CUT_R) — the only curve that gives uniform clearance by construction. With
   the correct MIC_CY/MIC_GAP above, that circle's own lowest point
   (MIC_CY + CUT_R ~= 0.66*BAR_H) already lands well inside the bar, so the
   full lower arc can be followed with NO clamp and no flat segment: the single
   lowest point is exactly what the circle gives it, smooth, on the centre
   axis, no seam. (An earlier revision hand-tuned a much bigger CUT_R and a
   depth clamp with a flat bottom segment to chase a "deeper-looking" recess —
   that flat segment is what read as a crease, and the extra depth was chasing
   a symptom that was actually MIC_CY sitting wrong, not a real shortfall.)

   The transition from the flat top edge to the circle near its mouth is a
   small FILLET arc — a circle of radius FILLET tangent to both the flat edge
   and the recess circle — rather than a hand-tuned cubic Bézier. An earlier
   attempt used a cubic whose control point was placed via a tangent-angle
   calculation that, for this shallow a bend, put the control point's y
   (~4.5cqw) far past the bend point's own depth (~0.3cqw): the curve
   overshot downward before snapping back up to meet the arc, which is
   exactly the stray spike/notch visible at both bends once rendered — a
   fillet is a single circular arc with no control points to get wrong, so
   the same failure mode isn't possible. */
const RECESS_R = CUT_R;
const RECESS_CY = MIC_CY;
const MOUTH_FILLET = BAR_H * 0.1;

function navbarOutlinePath() {
  const cx = BAR_W / 2;

  // Fillet centre: tangent to the flat edge (y=0) puts its centre at
  // y=MOUTH_FILLET; tangent EXTERNALLY to the recess circle means its centre
  // is (RECESS_R + MOUTH_FILLET) from (cx, RECESS_CY). Solving for x gives the
  // fillet's horizontal offset from centre.
  const dy = MOUTH_FILLET - RECESS_CY;
  const outerR = RECESS_R + MOUTH_FILLET;
  const span = Math.sqrt(Math.max(outerR * outerR - dy * dy, 0));
  const filletL = cx - span; // left fillet centre x

  // Tangent point where the fillet meets the recess circle: along the line
  // joining the two centres, RECESS_R out from the mic/recess centre.
  const tAng = Math.atan2(dy, -span); // recess centre -> fillet centre
  const bendL = cx + RECESS_R * Math.cos(tAng);
  const bendDepth = RECESS_CY + RECESS_R * Math.sin(tAng);
  const bendR = 2 * cx - bendL; // mirror

  // Where the flat top edge ends: directly above the fillet's own centre, so
  // the fillet meets it with a horizontal tangent (no kink at the mouth).
  const mouthL = filletL;
  const mouthR = 2 * cx - mouthL;

  return [
    `M ${BAR_R} 0`,
    `L ${mouthL} 0`,
    // fillet easing the flat edge into the recess circle
    `A ${MOUTH_FILLET} ${MOUTH_FILLET} 0 0 1 ${bendL} ${bendDepth}`,
    // the recess itself: ONE circle, concentric with the mic, all the way
    // round its lower arc — this is what keeps the single lowest point smooth
    `A ${RECESS_R} ${RECESS_R} 0 1 0 ${bendR} ${bendDepth}`,
    // mirrored fillet back out to the flat edge
    `A ${MOUTH_FILLET} ${MOUTH_FILLET} 0 0 1 ${mouthR} 0`,
    `L ${BAR_W - BAR_R} 0`,
    `A ${BAR_R} ${BAR_R} 0 0 1 ${BAR_W - BAR_R} ${BAR_H}`,
    `L ${BAR_R} ${BAR_H}`,
    `A ${BAR_R} ${BAR_R} 0 0 1 ${BAR_R} 0`,
    'Z',
  ].join(' ');
}

/* ---------- The Gemini / Google AI-mode edge bloom ----------
   What the reference images actually show (Google's "Ask AI Mode" bar, Gemini's
   "Ask me anything" field, and the VoicePay bar itself) is NOT dots or comets
   chasing the border. It is a single soft, wide, multi-hue bloom that sits
   BEHIND the shape and bleeds outward past its edge — brightest just outside
   the outline, fading into the page over a distance comparable to the bar's own
   height. The border line itself stays a thin, crisp, near-white hairline; the
   colour lives entirely in the halo outside it.

   Reproduced as three stacked copies of the same path, all stroked with a
   conic gradient and progressively more blurred:
     bloom-far   — widest + softest, the ambient wash
     bloom-mid   — the main coloured band
     bloom-near  — a tighter, brighter core hugging the edge
   Stacking them (rather than using one heavily-blurred stroke) is what gives
   the falloff its shape: a single Gaussian fades linearly and reads flat, while
   three nested ones produce the bright-edge/soft-tail profile the references
   have.

   The hues come from ONE rotating conic gradient shared by all three layers, so
   they can never drift out of register. Rotating the gradient — rather than
   moving anything along the path — is what makes the colour drift in place
   instead of reading as travelling objects. */
/* Tuned against the reference rather than for maximum effect: at width 9 /
   opacity 0.5 the outer layer washed across most of the phone frame, whereas
   voicepay.jpg shows the halo fading out within roughly the bar's own height.
   The falloff still comes from stacking three, just at a much tighter reach. */
const BLOOM_LAYERS = [
  { key: 'far', width: 4.6, blur: 3.4, opacity: 0.34 },
  { key: 'mid', width: 2.8, blur: 1.9, opacity: 0.5 },
  { key: 'near', width: 1.4, blur: 0.9, opacity: 0.62 },
];

/* Google's hue ORDER (blue -> purple -> red/pink -> warm -> green -> cyan ->
   blue, closing seamlessly) but at the VoicePay reference's saturation, which
   is far lower than Google's brand primaries: the measured border pixel is
   rgb(201,192,227), a soft lavender, and the zoomed crop reads as pink-lilac
   with a cool blue wash under the mic. Using #4285f4/#ea4335 straight made the
   bar look like a toy rainbow rather than ambient light. */
const BLOOM_STOPS = [
  { at: 0, color: '#9db7f0' },
  { at: 0.2, color: '#c0a8ee' },
  { at: 0.38, color: '#eba9c8' },
  { at: 0.55, color: '#f3c9b4' },
  { at: 0.74, color: '#a9dcc4' },
  { at: 0.88, color: '#9fd4e8' },
  { at: 1, color: '#9db7f0' },
];

/* SVG has no conic gradient, so the hue wheel is a horizontal <linearGradient>
   that the bloom is stroked with and which is then slid sideways. That is not a
   compromise here: the bar is ~5x wider than it is tall, so a horizontal sweep
   covers nearly all of the visible edge length, and the two end caps simply take
   the local colour — which is exactly how Google's bar and the VoicePay
   reference both look (the hues band left-to-right; they do not orbit). */
function bloomGradientDefs() {
  // Two full colour cycles laid end to end across a 2x-wide gradient, so
  // translating it by one bar-width returns it to an identical state — that is
  // what makes the drift seamless with no jump at the wrap point.
  const stops = [];
  for (let cycle = 0; cycle < 2; cycle++) {
    BLOOM_STOPS.forEach(({ at, color }, i) => {
      // Skip the duplicated seam stop between the two cycles.
      if (cycle === 1 && i === 0) return;
      stops.push(`<stop offset="${((cycle + at) / 2).toFixed(4)}" stop-color="${color}" />`);
    });
  }
  return `
    <linearGradient id="vp-bloom" class="voicepay-screen__bloom-gradient"
                    gradientUnits="userSpaceOnUse"
                    x1="${-BAR_W}" y1="0" x2="${BAR_W}" y2="0">
      ${stops.join('')}
    </linearGradient>`;
}

/* The bar's fill + its hairline outline + the bloom, all sharing ONE path so
   they can never drift apart.

   There used to also be a "processing comet" layer here — a short SVG stroke
   segment animated via strokeDasharray/strokeDashoffset to travel once around
   this same path. Removed: that technique is structurally a moving segment
   with two visible ends, so no amount of blurring, widening, or slowing it
   down (all tried) could stop it reading as a "snake"/worm travelling round
   the bar, which is what was repeatedly reported. That is NOT how the real
   Google AI Mode / Gemini border effect works — researched the actual
   technique (e.g. codepen.io/Matt-Spangler/pen/pvJOoRP), which paints the
   WHOLE ring at once (a full conic-gradient, masked down to a thin stroke)
   and only rotates its hue field; there is no discrete travelling shape at
   all, which is structurally why it can't look like a snake. The bloom below
   already uses the equivalent idea (a full-length gradient stroke whose
   colour drifts via a sliding/rotating gradient, not a moving dash), so it
   remains the sole "AI" motion effect on this bar. */
function navbarOutlineSvg() {
  const p = navbarOutlinePath();

  const blurFilters = BLOOM_LAYERS.map(
    ({ key, blur }) => `
        <filter id="vp-bloom-${key}" x="-40%" y="-160%" width="180%" height="420%"
                color-interpolation-filters="sRGB">
          <feGaussianBlur stdDeviation="${blur}" />
        </filter>`
  ).join('');

  const bloomPaths = BLOOM_LAYERS.map(
    ({ key, width, opacity }) => `
      <path class="voicepay-screen__bloom voicepay-screen__bloom--${key}"
            d="${p}" filter="url(#vp-bloom-${key})"
            stroke="url(#vp-bloom)" stroke-width="${width}" opacity="${opacity}" />`
  ).join('');

  /* A viewBox padded by PAD on every side so the bloom can bleed outside the
     bar's own box instead of being clipped at it. The element's CSS size is
     padded by the same cqw amount, which is what keeps the scale isotropic. */
  return `
    <svg class="voicepay-screen__outline"
         viewBox="${-PAD} ${-PAD} ${BAR_W + PAD * 2} ${BAR_H + PAD * 2}"
         aria-hidden="true">
      <defs>
        ${blurFilters}
        ${bloomGradientDefs()}
        <!-- The bloom must only show OUTSIDE the bar: inside, the bar's white
             surface covers it. Painting the bloom first and the opaque fill
             over it achieves that with no mask at all. -->
      </defs>
      <g class="voicepay-screen__bloom-group">${bloomPaths}</g>
      <path class="voicepay-screen__outline-fill" d="${p}" />
      <path class="voicepay-screen__outline-edge" d="${p}" />
    </svg>`;
}

export function renderVoicePayScreen() {
  const d = t('voicePay');

  const wrap = document.createElement('div');
  wrap.className = 'voicepay-screen';
  wrap.innerHTML = `
    <div class="voicepay-screen__stage">
      <div class="voicepay-screen__status">
        <span class="voicepay-screen__status-border" aria-hidden="true"></span>
        <span class="voicepay-screen__status-fill">
          <span class="voicepay-screen__status-dot" aria-hidden="true"></span>
          ${d.listening}
        </span>
      </div>

      <div class="voicepay-screen__navbar-wrap">
        <div class="voicepay-screen__navbar">
          ${navbarOutlineSvg()}
          <span class="voicepay-screen__navbar-fill">
            <span class="voicepay-screen__side voicepay-screen__side--left">
              <!-- Outline only, matching the right-hand "Tài khoản" glyph's
                   stroke-not-fill style (requested — the earlier version used
                   solid filled shapes here). -->
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="9" cy="8" r="3" />
                <path d="M4 18v-1.5C4 14.2 6.5 13 9 13s5 1.2 5 3.5V18" />
                <path d="M15.5 7.2a2.3 2.3 0 1 1 0 4.6" />
                <path d="M16 13.3c2.1.4 4 1.5 4 3.2V18" />
              </svg>
              <span>${d.contacts}</span>
            </span>
            <span class="voicepay-screen__side voicepay-screen__side--right">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3 10.5h18" stroke="currentColor" stroke-width="1.6"/></svg>
              <span>${d.account}</span>
            </span>
          </span>
        </div>

        <div class="voicepay-screen__mic-glow" aria-hidden="true"></div>
        <div class="voicepay-screen__mic">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Z" fill="#fff" />
            <path d="M6 11v1a6 6 0 0 0 12 0v-1" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round" />
            <path d="M12 18v3" stroke="#fff" stroke-width="1.6" stroke-linecap="round" />
          </svg>
        </div>
      </div>
    </div>
  `;

  const loop = initLoop(wrap);
  wrap.destroy = loop.destroy;
  /* Every animation on this screen is self-contained inside the phone frame, so
     all of them can be held while the mockup is off-viewport — see
     watchLiveScreenVisibility in sections/intro.js. This screen is the most
     expensive of the three to leave running (three stacked Gaussian-blurred
     stroke layers plus two blurred glows, all repainting per frame), which is
     most of the reason that mechanism exists. */
  wrap.setPaused = (paused) => (paused ? loop.pause() : loop.resume());
  return wrap;
}

// Every tween/timeline below runs with `repeat: -1` (or, for the mic pulse,
// a self-rescheduling gsap.delayedCall chain) — none of them ever end on
// their own. initLoop collects a kill function for each into `tweens` and
// returns one destroy() that kills all of them, so a remount (see
// main.js's mountApp(), which calls .destroy() on every element under #app
// before clearing it) actually stops this component's animation instead of
// leaving it running forever against a detached node — the same class of
// bug confirmed in moneyDropScreen.js's recipient notification.
function initLoop(root) {
  /* Every animation below is decorative, infinite, and the page's only continuous
     CPU/GPU load. Under reduced motion none of it starts: the screen still renders
     its static first frame, so the mockup is never blank — it simply stops moving.
     This is also what makes the page cheap on a battery-saving device, since iOS
     Low Power Mode users commonly have the preference set. */
  if (!allowDecorativeLoops()) return { destroy: () => {}, pause: () => {}, resume: () => {} };

  const glow = root.querySelector('.voicepay-screen__mic-glow');
  const dot = root.querySelector('.voicepay-screen__status-dot');
  const tweens = [];

  // Breathing glow behind the mic button. The centring MUST come from GSAP
  // (xPercent/yPercent), not CSS: GSAP owns the whole transform property once
  // it writes `scale` here, and a CSS `translate(-50%,-50%)` alongside it got
  // combined rather than replaced — GSAP read the declaration's resolved px
  // and added its own -50%, yielding translate(-251px,-251px) on an 83px box,
  // which parked the halo 252px above the navbar where it was invisible.
  gsap.set(glow, { xPercent: -50, yPercent: -50, opacity: 0.55 });
  tweens.push(
    gsap.to(glow, {
      scale: 1.12,
      opacity: 0.85,
      duration: GLOW_PERIOD_S / 2,
      ease: 'sine.inOut',
      repeat: -1,
      yoyo: true,
    })
  );

  // Rainbow border light on the status pill (the navbar's edge is drawn as an
  // SVG stroke instead — see navbarOutlineSvg).
  const borders = root.querySelectorAll('.voicepay-screen__status-border');
  tweens.push(
    gsap.to(borders, {
      '--angle': 360,
      duration: BORDER_LIGHT_PERIOD_S,
      ease: 'none',
      repeat: -1,
    })
  );

  /* Drift the hue wheel along the bar. The gradient holds TWO identical colour
     cycles across 2*BAR_W of user space, so translating it by exactly BAR_W
     lands on a state indistinguishable from the start — the loop is seamless
     with no fade or jump.
     `gradientTransform` is tweened via attribute rather than CSS transform
     because the gradient is not a rendered element and has no CSS box; GSAP's
     attr plugin writes it directly. */
  const gradient = root.querySelector('#vp-bloom');
  if (gradient) {
    tweens.push(
      gsap.fromTo(
        gradient,
        { attr: { gradientTransform: 'translate(0 0)' } },
        {
          attr: { gradientTransform: `translate(${BAR_W} 0)` },
          duration: BLOOM_PERIOD_S,
          ease: 'none',
          repeat: -1,
        }
      )
    );
  }

  /* A slow, shallow breath on the whole bloom group. The references are not
     static: the halo swells and settles a little, which is what stops it
     reading as a printed gradient. Kept subtle (opacity only, no scale) so it
     never looks like the bar itself is pulsing. */
  const bloomGroup = root.querySelector('.voicepay-screen__bloom-group');
  if (bloomGroup) {
    tweens.push(
      gsap.fromTo(
        bloomGroup,
        { opacity: 0.78 },
        {
          opacity: 1,
          duration: GLOW_PERIOD_S,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
        }
      )
    );
  }

  // Status dot pulse, independent clock from the glow/border loops.
  tweens.push(
    gsap.to(dot, {
      scale: 1.6,
      opacity: 0.4,
      duration: DOT_PERIOD_S / 2,
      ease: 'sine.inOut',
      repeat: -1,
      yoyo: true,
    })
  );

  const micPulse = initMicVoicePulse(root);

  return {
    destroy: () => {
      tweens.forEach((tw) => tw.kill());
      micPulse.destroy();
    },
    pause: () => {
      tweens.forEach((tw) => tw.pause());
      micPulse.pause();
    },
    resume: () => {
      tweens.forEach((tw) => tw.resume());
      micPulse.resume();
    },
  };
}

/* ---------- The mic's irregular "catching your voice" pulse ----------
   Real speech amplitude is bursty, not a smooth sine wave — a stressed
   syllable lands, then a lull, then two quick ones. A single repeating
   gsap.to(...,{yoyo:true}) tween (as used for the breathing glow) always
   produces the same rhythm every lap, which reads as mechanical breathing,
   not as "listening to a live voice". This queues randomised pulses forever
   instead: each lap picks its own duration, peak scale and gap before the
   next, so consecutive pulses are never identical and the button never
   settles into a predictable beat. */
function initMicVoicePulse(root) {
  const noop = { destroy: () => {}, pause: () => {}, resume: () => {} };
  const mic = root.querySelector('.voicepay-screen__mic');
  if (!mic) return noop;

  // xPercent/yPercent replace the CSS translate(-50%,-50%) that used to centre
  // this element — GSAP owns the whole transform property once it writes
  // `scale` below, so the static CSS translate would otherwise be discarded
  // on the very first pulse (see the note on .voicepay-screen__mic's CSS).
  gsap.set(mic, { xPercent: -50, yPercent: -50, transformOrigin: '50% 50%' });

  const rand = (min, max) => min + Math.random() * (max - min);

  // `pulse` reschedules itself forever via a delayedCall — the only way to
  // stop the chain is to check this flag before each new pulse/delayedCall
  // starts, and to kill whichever one is currently pending.
  let destroyed = false;
  let current = null;

  function pulse() {
    if (destroyed) return;
    const scale = rand(MIC_PULSE_SCALE_MIN, MIC_PULSE_SCALE_MAX);
    const dur = rand(MIC_PULSE_MIN_S, MIC_PULSE_MAX_S);
    current = gsap.to(mic, {
      scale,
      duration: dur,
      ease: 'sine.out',
      yoyo: true,
      repeat: 1,
      onComplete: () => {
        if (destroyed) return;
        current = gsap.delayedCall(rand(MIC_PULSE_GAP_MIN_S, MIC_PULSE_GAP_MAX_S), pulse);
      },
    });
  }

  pulse();

  return {
    destroy: () => {
      destroyed = true;
      current?.kill();
    },
    /* Whichever link of the chain is in flight — a scale tween or the
       delayedCall waiting to schedule the next pulse — is a GSAP animation, so
       holding it holds the whole chain: neither an onComplete nor a delayed
       callback can fire while it is paused, so no new pulse is queued either. */
    pause: () => current?.pause(),
    resume: () => {
      if (!destroyed) current?.resume();
    },
  };
}
