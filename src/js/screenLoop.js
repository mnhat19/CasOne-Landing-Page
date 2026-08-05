import { gsap } from './gsap.js';

/* Behaviour shared by the live app-screen reproductions (MoneyDrop, VoicePay,
   ResLink — see js/components/). Each of those files used to carry its own
   verbatim copy of the two routines below with identical constants; keeping one
   copy is what stops the three screens drifting apart, since they are meant to
   read as the same app. */

/* Half of one blink cycle: caret on for this long, then off for this long. */
const CARET_HALF_PERIOD_S = 0.5;

/* Seconds each typed character is held before the next one lands. */
export const TYPE_CHAR_S = 0.09;

/* A text caret blinking on its own fixed clock, independent of when characters
   actually land — a real cursor blinks whether or not you just typed.

   Toggles `backgroundColor`, NOT `opacity`, and that is load-bearing: the
   teardrop selection handle is a CHILD of the caret element, so animating the
   parent's opacity would multiply down onto the handle and blink it too. On
   Android the handle stays steady while the cursor blinks.

   Returns { timeline, kill } — `repeat: -1` means this never ends on its own,
   and GSAP does not stop a timeline just because its target left the document,
   so the caller has to both kill it on teardown and be able to pause it while
   the screen is off-viewport. */
export function initCaretBlink(caret, inkColor = '#0b0e14') {
  const timeline = gsap
    .timeline({ repeat: -1 })
    .set(caret, { backgroundColor: inkColor })
    .to({}, { duration: CARET_HALF_PERIOD_S })
    .set(caret, { backgroundColor: 'transparent' })
    .to({}, { duration: CARET_HALF_PERIOD_S });

  return timeline;
}

/* Appends "type `text` into `el` one character at a time" onto `tl`.

   Written as a .call() per character plus a zero-tween spacer rather than a
   TextPlugin tween: the value being typed is a formatted amount ("20.000 đ"),
   and stepping through it by slicing the source string guarantees every partial
   state is a real prefix of the final value. */
export function typeInto(tl, el, text, perChar = TYPE_CHAR_S) {
  const chars = [...text];
  chars.forEach((_, i) => {
    const prefix = chars.slice(0, i + 1).join('');
    tl.call(() => {
      el.textContent = prefix;
    });
    tl.to({}, { duration: perChar });
  });
}
