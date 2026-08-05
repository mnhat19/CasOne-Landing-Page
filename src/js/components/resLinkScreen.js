import { gsap } from '../gsap.js';
import { allowDecorativeLoops } from '../motion.js';
import { initCaretBlink, typeInto } from '../screenLoop.js';
import { t } from '../../data/i18n.js';

/* Live, looping reproduction of the ResLink "receive by QR" screen (ref:
   assets/usp/reslink1-6.jpg), in place of a static screenshot. Self-contained
   DOM + GSAP: no ScrollTrigger, no scroll dependency, no image request.

   The loop walks the same six-frame flow the reference screenshots capture:
     1. reslink1 — QR sheet at rest: code, account card, "Thêm số tiền".
     2. reslink2 — "Nhập số tiền" dialog open over a dimmed sheet, amount
        still 000 đ and the "Xong" button disabled/grey.
     3. reslink3 — amount typed in character-by-character with a caret and
        the teardrop cursor handle; "Xong" turns solid black (enabled).
     4. reslink4 — dialog dismissed, sheet now shows the amount plus the
        "Sửa số tiền / Xóa số tiền" row and the "Chia sẻ link" action.
     5. reslink5 — the OS share sheet slides up over a dimmed screen.
     6. reslink6 — "Đã chia sẻ link" toast, then everything resets.

   Every step is an opacity/transform tween on a box whose size never depends
   on the animation state, so nothing here reflows the screen mid-loop. */
const QR_MODULES = 25; // modules per side of the QR grid

export function renderResLinkScreen() {
  const d = t('resLink');

  const wrap = document.createElement('div');
  wrap.className = 'reslink-screen';
  wrap.innerHTML = `
    <div class="reslink-screen__app">
      <div class="reslink-screen__topbar">
        <span class="reslink-screen__brand">CASONE</span>
      </div>
      <div class="reslink-screen__card"></div>
    </div>

    <div class="reslink-screen__sheet-dim" aria-hidden="true"></div>

    <div class="reslink-screen__sheet">
      <span class="reslink-screen__grabber" aria-hidden="true"></span>
      <div class="reslink-screen__sheet-head">
        <span class="reslink-screen__sheet-title">${d.sheetTitle}</span>
        <span class="reslink-screen__sheet-close" aria-hidden="true">&#215;</span>
      </div>

      <div class="reslink-screen__qr" aria-hidden="true">${qrSvg()}</div>

      <div class="reslink-screen__account">
        <span class="reslink-screen__account-name">${d.holder}</span>
        <span class="reslink-screen__account-no">${d.accountNo}</span>
        <span class="reslink-screen__account-bank">
          <span class="reslink-screen__bank-dot" aria-hidden="true"></span>${d.bank}
        </span>
      </div>

      <!-- Both states of the sheet's footer occupy the same reserved block, so
           swapping between "Thêm số tiền" and the amount + actions never
           changes the sheet's height. -->
      <div class="reslink-screen__footer">
        <span class="reslink-screen__add-amount">${d.addAmount}</span>
        <div class="reslink-screen__amount-block">
          <span class="reslink-screen__amount-value">${d.amountValue}</span>
          <span class="reslink-screen__amount-actions">
            <span>${d.editAmount}</span>
            <span>${d.clearAmount}</span>
          </span>
          <span class="reslink-screen__share">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="18" cy="5" r="2.4" /><circle cx="6" cy="12" r="2.4" /><circle cx="18" cy="19" r="2.4" />
              <path d="M8.2 10.8 15.8 6.4M8.2 13.2 15.8 17.6" stroke="currentColor" stroke-width="1.5" fill="none" />
            </svg>
            <span class="reslink-screen__share-label">${d.shareLink}</span>
          </span>
        </div>
      </div>
    </div>

    <div class="reslink-screen__dialog-dim" aria-hidden="true"></div>
    <div class="reslink-screen__dialog">
      <span class="reslink-screen__dialog-close" aria-hidden="true">&#215;</span>
      <span class="reslink-screen__dialog-title">${d.dialogTitle}</span>
      <span class="reslink-screen__dialog-desc">${d.dialogDesc}</span>
      <div class="reslink-screen__input">
        <span class="reslink-screen__input-zero">${d.amountZero}</span>
        <span class="reslink-screen__input-typed">
          <!-- Teardrop is a child of the caret so it travels with it as
               characters are typed (same fix as MoneyDrop's pill). -->
          <span class="reslink-screen__input-value"></span><span class="reslink-screen__input-caret"><span class="reslink-screen__input-drop" aria-hidden="true"></span></span>
        </span>
      </div>
      <span class="reslink-screen__done">${d.done}</span>
    </div>

    <div class="reslink-screen__share-sheet">
      <span class="reslink-screen__grabber" aria-hidden="true"></span>
      <div class="reslink-screen__share-app">
        <span class="reslink-screen__share-app-icon" aria-hidden="true"></span>
        <span class="reslink-screen__share-app-title">${d.shareAppTitle}</span>
      </div>
      <span class="reslink-screen__copy-url">${d.copyUrl}</span>
      <div class="reslink-screen__share-row">
        ${d.shareContacts.map(shareTile).join('')}
      </div>
      <div class="reslink-screen__share-row">
        ${d.shareApps.map(shareTile).join('')}
      </div>
    </div>

    <!-- reslink6.jpg: the link's destination. The flow leaves CasOne here and
         lands in the chat app, which is the whole point of ResLink — so this
         is a full second screen, not an overlay on the QR sheet. -->
    <div class="reslink-screen__chat">
      <div class="reslink-screen__chat-head">
        <span class="reslink-screen__chat-back" aria-hidden="true">&#8592;</span>
        <span class="reslink-screen__chat-head-text">
          <span class="reslink-screen__chat-title">${d.chat.title}</span>
          <span class="reslink-screen__chat-subtitle">${d.chat.subtitle}</span>
        </span>
        <span class="reslink-screen__chat-icons" aria-hidden="true">
          <span></span><span></span><span></span>
        </span>
      </div>

      <div class="reslink-screen__chat-body">
        <span class="reslink-screen__chat-day">${d.chat.dayOld}</span>
        <div class="reslink-screen__msg reslink-screen__msg--in">
          <span class="reslink-screen__msg-avatar" aria-hidden="true"></span>
          <span class="reslink-screen__msg-body">
            <span class="reslink-screen__msg-sender">${d.chat.sender}</span>
            <span class="reslink-screen__msg-ask">${d.chat.askText}</span>
            <span class="reslink-screen__msg-time">${d.chat.timeOld}</span>
          </span>
        </div>

        <span class="reslink-screen__chat-day">${d.chat.dayNew}</span>
        <!-- The outgoing bubble is the message the share flow just sent, so it
             animates in rather than being present from the start. -->
        <div class="reslink-screen__msg reslink-screen__msg--out">
          <span class="reslink-screen__msg-preview reslink-screen__msg-preview--out">
            <span class="reslink-screen__msg-domain">${d.chat.linkDomain}</span>
            <span class="reslink-screen__msg-title">${d.chat.linkTitle}</span>
          </span>
          <span class="reslink-screen__msg-receipt">&#10003;&#10003; ${d.chat.received}</span>
        </div>
      </div>

      <div class="reslink-screen__chat-input">
        <span class="reslink-screen__chat-input-emoji" aria-hidden="true"></span>
        <span class="reslink-screen__chat-input-text">${d.chat.inputPlaceholder}</span>
        <span class="reslink-screen__chat-input-icons" aria-hidden="true">
          <span></span><span></span><span></span>
        </span>
      </div>
    </div>

    <span class="reslink-screen__toast">${d.shared}</span>

    <!-- Tap affordance: a single ripple repositioned over whichever control
         the flow is "pressing", so the viewer can see what drove each
         transition. Only shown for the taps that actually navigate — typing
         the amount and confirming it are self-evident from the field and the
         button changing state, so they get no ripple. -->
    <span class="reslink-screen__tap" aria-hidden="true"></span>
  `;

  const loop = initLoop(wrap, d);
  wrap.destroy = loop.destroy;
  /* The whole flow lives inside `.reslink-screen` (which clips its own content),
     so holding it while the mockup is off-viewport cannot leave anything
     stranded on screen — see watchLiveScreenVisibility in sections/intro.js. */
  wrap.setPaused = (paused) => (paused ? loop.pause() : loop.resume());
  return wrap;
}

/* One tile in the share sheet's contacts / apps row (ref: reslink5.jpg).
   Contacts carry a small messenger-app badge on the avatar; apps don't (which
   is exactly what `badge` being absent means). Both rows are labelled under
   the icon and wrap to two lines like the real sheet. */
function shareTile({ name, color, badge }) {
  return `
    <span class="reslink-screen__share-tile">
      <span class="reslink-screen__share-tile-icon" style="background:${color}">
        ${badge ? `<span class="reslink-screen__share-badge reslink-screen__share-badge--${badge}"></span>` : ''}
      </span>
      <span class="reslink-screen__share-tile-name">${name}</span>
    </span>`;
}

/* A fixed, deterministic QR-looking module grid drawn as one <svg> of <rect>s.
   Deliberately NOT a real encoder: this is decorative chrome standing in for
   the screenshot's code, and a scannable code would be a live payment link.
   The pattern comes from a seeded LCG rather than Math.random() so it renders
   identically on every load (a QR that reshuffled itself between page loads
   would read as noise, not as a code) — see the three finder squares and the
   quiet border, which are what actually make it legible as a QR at a glance. */
function qrSvg() {
  const n = QR_MODULES;
  let seed = 20250731;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };

  // Finder patterns occupy the three 7x7 corners; keep the data field clear of
  // them so they stay recognisable.
  const inFinder = (x, y) => {
    const f = (fx, fy) => x >= fx && x < fx + 7 && y >= fy && y < fy + 7;
    return f(0, 0) || f(n - 7, 0) || f(0, n - 7);
  };

  const rects = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (inFinder(x, y)) continue;
      if (rand() > 0.52) rects.push(`<rect x="${x}" y="${y}" width="1" height="1" />`);
    }
  }

  // One finder: 7x7 ring with a 3x3 solid centre.
  const finder = (ox, oy) => `
    <path d="M${ox},${oy}h7v7h-7z M${ox + 1},${oy + 1}v5h5v-5z" fill-rule="evenodd" />
    <rect x="${ox + 2}" y="${oy + 2}" width="3" height="3" />`;

  return `
    <svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" aria-hidden="true">
      ${finder(0, 0)}${finder(n - 7, 0)}${finder(0, n - 7)}
      ${rects.join('')}
    </svg>`;
}

function initLoop(root, d) {
  const q = (sel) => root.querySelector(sel);
  /* Every animation below is decorative, infinite, and the page's only continuous
     CPU/GPU load. Under reduced motion none of it starts: the screen still renders
     its static first frame, so the mockup is never blank — it simply stops moving.
     This is also what makes the page cheap on a battery-saving device, since iOS
     Low Power Mode users commonly have the preference set. */
  if (!allowDecorativeLoops()) return { destroy: () => {}, pause: () => {}, resume: () => {} };

  const sheetDim = q('.reslink-screen__sheet-dim');
  const dialogDim = q('.reslink-screen__dialog-dim');
  const dialog = q('.reslink-screen__dialog');
  const inputZero = q('.reslink-screen__input-zero');
  const inputTyped = q('.reslink-screen__input-typed');
  const inputValue = q('.reslink-screen__input-value');
  const inputDrop = q('.reslink-screen__input-drop');
  const caret = q('.reslink-screen__input-caret');
  const done = q('.reslink-screen__done');
  const addAmount = q('.reslink-screen__add-amount');
  const amountBlock = q('.reslink-screen__amount-block');
  const shareSheet = q('.reslink-screen__share-sheet');
  const toast = q('.reslink-screen__toast');
  const chat = q('.reslink-screen__chat');
  const chatOutMsg = q('.reslink-screen__msg--out');
  const tap = q('.reslink-screen__tap');

  /* Adds a "press this control" beat to `tl`: the ripple jumps to the target's
     centre (measured against the screen's own box, so it works at any mockup
     size), then expands and fades like a touch ripple.

     `target` is either a selector string or a function returning the element,
     so callers can pick by content instead of by position — nth-child on the
     share tiles proved fragile (it counts within the wrong row, and landed on
     the neighbouring contact twice). */
  const tapAt = (tl, targetRef, at) => {
    tl.call(
      () => {
        const target = typeof targetRef === 'function' ? targetRef() : q(targetRef);
        if (!target) return;
        const a = target.getBoundingClientRect();
        const b = root.getBoundingClientRect();
        gsap.set(tap, {
          left: a.left - b.left + a.width / 2,
          top: a.top - b.top + a.height / 2,
        });
      },
      null,
      at
    );
    tl.fromTo(
      tap,
      { opacity: 0, scale: 0.3 },
      { opacity: 1, scale: 1, duration: 0.22, ease: 'power2.out' },
      at
    );
    tl.to(tap, { opacity: 0, scale: 1.5, duration: 0.42, ease: 'power2.in' }, `${at}+=0.24`);
  };

  // Shared with MoneyDrop's identical amount field — see initCaretBlink in
  // js/screenLoop.js for why it animates backgroundColor rather than opacity.
  const caretTl = initCaretBlink(caret);

  // xPercent/yPercent (not CSS translate) for anything GSAP also tweens a
  // transform on: GSAP owns the whole transform property once it writes to
  // it, so a static CSS translate would be discarded on the first tween.
  gsap.set(dialog, { xPercent: -50, yPercent: -50 });

  const reset = () => {
    gsap.set([sheetDim, dialogDim, dialog, amountBlock, shareSheet, toast, inputTyped, inputDrop], {
      opacity: 0,
    });
    gsap.set(dialog, { scale: 0.94 });
    gsap.set(shareSheet, { yPercent: 100 });
    gsap.set(addAmount, { opacity: 1 });
    gsap.set(inputZero, { opacity: 1 });
    gsap.set(done, { opacity: 1, backgroundColor: '#e6e7e9', color: '#a8acb3' });
    // The chat screen sits off to the right until the share completes, then
    // slides in like a real app switch (rather than cross-fading, which would
    // read as one screen morphing into another instead of navigating away).
    gsap.set(tap, { opacity: 0 });
    gsap.set(chat, { xPercent: 100 });
    gsap.set(chatOutMsg, { opacity: 0, y: 10 });
    inputValue.textContent = '';
  };

  // `loop()` re-invokes itself forever via onComplete — the only way to stop
  // it is to check this flag before building the NEXT lap's timeline, and to
  // kill whichever lap is currently in flight (see the returned destroy()).
  let destroyed = false;
  let currentTl = null;

  function loop() {
    if (destroyed) return;
    const tl = gsap.timeline({ onComplete: loop });
    currentTl = tl;
    reset();

    // 1. reslink1 — sheet at rest, then the user taps "Thêm số tiền".
    tl.to({}, { duration: 1.0 });
    tl.addLabel('tapAdd');
    tapAt(tl, '.reslink-screen__add-amount', 'tapAdd');
    tl.to({}, { duration: 0.8 });

    // 2. reslink2 — dialog opens over the dimmed sheet, amount still 000 đ.
    //    No ripple on the field itself: the caret and the digits appearing
    //    already show that it is being typed into.
    tl.to([sheetDim, dialogDim], { opacity: 1, duration: 0.3 }, 'open');
    tl.to(dialog, { opacity: 1, scale: 1, duration: 0.35, ease: 'back.out(1.5)' }, 'open');
    tl.to({}, { duration: 0.6 });

    // 3. reslink3 — amount types in, "Xong" becomes enabled.
    tl.to(inputZero, { opacity: 0, duration: 0.15 });
    tl.set(inputTyped, { opacity: 1 });
    tl.to(inputDrop, { opacity: 1, duration: 0.2 });
    typeInto(tl, inputValue, d.amountValue);
    // "Xong" going from grey to solid black is itself the signal that it
    // became tappable, so it needs no ripple either.
    tl.to(done, { backgroundColor: '#0b0e14', color: '#ffffff', duration: 0.3 }, '+=0.15');
    tl.to({}, { duration: 1.0 });

    // 4. reslink4 — dialog dismissed; the sheet's footer swaps to the amount
    //    block (same reserved space, so the sheet never changes height).
    tl.to(dialog, { opacity: 0, scale: 0.94, duration: 0.25 }, 'close');
    tl.to([sheetDim, dialogDim], { opacity: 0, duration: 0.25 }, 'close');
    tl.to(addAmount, { opacity: 0, duration: 0.2 }, 'close');
    tl.to(amountBlock, { opacity: 1, duration: 0.3 });
    tl.to({}, { duration: 0.9 });
    tl.addLabel('tapShare');
    tapAt(tl, '.reslink-screen__share', 'tapShare');
    tl.to({}, { duration: 0.8 });

    // 5. reslink5 — OS share sheet slides up over the dimmed screen.
    tl.to(sheetDim, { opacity: 1, duration: 0.3 }, 'share');
    tl.to(shareSheet, { opacity: 1, yPercent: 0, duration: 0.45, ease: 'power3.out' }, 'share');
    tl.to({}, { duration: 0.8 });
    tl.addLabel('tapContact');
    // The "CasOne" tile — the group chat the link actually lands in, so it is
    // the one the flow taps. Found by its LABEL rather than by position, so it
    // stays correct if the contacts list is reordered.
    tapAt(
      tl,
      () => {
        const named = [...root.querySelectorAll('.reslink-screen__share-tile')].find(
          (el) =>
            el.querySelector('.reslink-screen__share-tile-name')?.textContent.trim() ===
            d.shareContacts[1].name
        );
        return named || null;
      },
      'tapContact'
    );
    tl.to({}, { duration: 0.7 });

    // 6a. A contact is picked: the share sheet dismisses and the chat app
    //     slides in from the right, as a real share-to-app hand-off does.
    tl.to(shareSheet, { yPercent: 100, opacity: 0, duration: 0.35, ease: 'power2.in' }, 'sent');
    tl.to(sheetDim, { opacity: 0, duration: 0.35 }, 'sent');
    tl.to(chat, { xPercent: 0, duration: 0.5, ease: 'power3.inOut' }, 'sent+=0.1');

    // 6b. reslink6 — the shared link lands as an outgoing message in the
    //     chat, and the "Đã chia sẻ link" toast confirms it.
    tl.to(chatOutMsg, { opacity: 1, y: 0, duration: 0.35, ease: 'back.out(1.4)' }, 'sent+=0.55');
    tl.to(toast, { opacity: 1, duration: 0.25 }, 'sent+=0.7');
    tl.to({}, { duration: 1.6 });
    tl.to(toast, { opacity: 0, duration: 0.3 });

    // 6c. Unwind: the chat slides back out and the sheet returns to its
    //     "Thêm số tiền" resting state, ready for the next cycle.
    tl.to(chat, { xPercent: 100, duration: 0.45, ease: 'power3.inOut' }, 'back');
    tl.to(amountBlock, { opacity: 0, duration: 0.3 }, 'back+=0.2');
    tl.to(addAmount, { opacity: 1, duration: 0.3 });
    tl.to({}, { duration: 0.5 });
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
