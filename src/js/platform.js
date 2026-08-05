/* Platform detection for the device-aware download CTAs.

   This is a HEURISTIC and is treated as one. UA sniffing cannot be made exact:
   iPadOS 13+ deliberately reports itself as a desktop Mac, and Android tablets
   and ChromeOS sit on the same blurry line. So the fallback matters more than
   the detection — an unrecognised device returns 'desktop', whose behaviour is
   "scroll to the download section and show BOTH options" rather than guessing a
   platform and force-feeding the wrong binary. A misdetected visitor therefore
   loses a shortcut, never the ability to download.

   `navigator.userAgentData.platform` is preferred where implemented (Chromium)
   because it is a structured value rather than a string to regex, but it is not
   available in Safari or Firefox, which is why the UA regex remains the
   fallback rather than the other way round. */

export function detectPlatform() {
  const ua = navigator.userAgent || '';

  // Structured hint first — Chromium only, and never reports 'iOS'.
  const uaPlatform = navigator.userAgentData?.platform;
  if (uaPlatform === 'Android') return 'android';

  if (/Android/i.test(ua)) return 'android';

  // iPhone/iPod are unambiguous. iPad is not: modern iPadOS omits "iPad" from
  // the UA entirely and presents as Macintosh, so it is caught by the
  // touch-capable-Mac test below instead — a real desktop Mac reports
  // maxTouchPoints 0, while an iPad reports 5.
  if (/iPhone|iPod/i.test(ua)) return 'ios';
  if (/iPad/i.test(ua)) return 'ios';
  if (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1) return 'ios';

  return 'desktop';
}
