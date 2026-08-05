import { detectPlatform } from './platform.js';
import { getLatestApkUrl } from './androidRelease.js';

/* iOS ships as a TestFlight beta, not an App Store listing. This is a WEB PAGE,
   not a file: it opens the TestFlight app if installed, otherwise it sends the
   visitor to install TestFlight first. It therefore cannot be triggered as an
   automatic download the way the Android APK can — navigating to it is the
   closest available equivalent, and is what the iOS branch below does. */
export const TESTFLIGHT_URL = 'https://testflight.apple.com/join/e2Dv4nsV';

/* Where a visitor is sent when neither binary applies (desktop), and where a
   failed APK lookup lands them: the download section, which presents both
   options together. */
function scrollToDownloadSection() {
  document.getElementById('download')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* Resolve the current APK URL and navigate to it.

   The URL genuinely has to be fetched at click time — each casone-releases build
   ships as casone-<N>.apk, so there is no stable filename to hardcode (see
   androidRelease.js). On failure the visitor is left somewhere useful rather
   than on a dead click. */
function goToApk() {
  return getLatestApkUrl()
    .then((url) => {
      window.location.href = url;
    })
    .catch((err) => {
      console.error('Failed to resolve latest Android release:', err);
      scrollToDownloadSection();
      throw err;
    });
}

/* Wires one anchor whose job is "download the Android APK".

   Used by the download section, the footer and (indirectly) the hero, each of
   which previously carried its own copy of this fetch/navigate/log block. The
   iOS anchors beside them are deliberately NOT wired at all: their href already
   points at the TestFlight invite, so letting the browser follow it natively —
   target="_blank" included — is both simpler and more robust than intercepting
   it. Wiring both and then early-returning for iOS is what silently killed the
   iOS button: preventDefault() had already run by then. */
export function attachAndroidDownload(anchor) {
  if (!anchor) return;
  anchor.addEventListener('click', (e) => {
    e.preventDefault();
    // Failure is already logged and recovered from inside goToApk(); catching
    // here only stops the rejection surfacing as an unhandled one.
    goToApk().catch(() => {});
  });
}

/* Single entry point for the hero's device-aware CTA, so it cannot drift apart
   from the two explicit store buttons.

   - android : resolve the current APK (see above) and download it.
   - ios     : navigate to the TestFlight invite.
   - desktop : neither binary makes sense on the current machine, so scroll to
               the download section where both options are presented together.
               This is also the fallback for any device detectPlatform() could
               not classify.

   Returns a Promise so callers can react to failure; rejection only happens on
   the Android path, where a network round-trip is involved. */
export function triggerPlatformDownload(platform = detectPlatform()) {
  if (platform === 'ios') {
    window.location.href = TESTFLIGHT_URL;
    return Promise.resolve();
  }

  if (platform === 'android') {
    return goToApk();
  }

  scrollToDownloadSection();
  return Promise.resolve();
}
