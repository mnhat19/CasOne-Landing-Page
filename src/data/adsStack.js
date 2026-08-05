// Section 2.2 — real "CasOne in the wild" brand-placement photos
// /public/assets/images/brand-stack
//
// The directory and filenames say `brand-`, not `ad-`, on purpose: ad-blocker
// filter lists carry generic `/ad-` and `/ads-` path rules, and the rendered
// cards hit EasyList's `##.ad-card` under their old class name. See the long
// note above .brand-stack-section in styles/section-intro.css before renaming
// anything here.
// Each card carries its own surface + text colour, applied in deck order. The
// pairs run light-on-dark first, then progressively lighter dark-on-light, so the
// five cards read as one graded set rather than unrelated slides.
//
// Shipped as WebP, not PNG: these are photographs, and lossless PNG cost ~10.3MB
// across the five of them against ~1MB for the same pixels at WebP q90. The bank
// logos (see banks.js) were already WebP, so this adds no new browser
// requirement.

// The artworks' intrinsic size, exported so the <img> can declare it and the
// browser knows the aspect ratio before the bytes arrive.
export const ADS_STACK_IMAGE_WIDTH = 941;
export const ADS_STACK_IMAGE_HEIGHT = 1672;

// Width set per card. 941 is the artwork's native width, so it is the ceiling;
// 480 covers a 1x desktop media column (~368px) and 720 a 2x phone at full card
// width. See the sizes attribute in sections/intro.js for how those map.
const WIDTHS = [480, 720, 941];

export const adsStack = [
  { key: 'f1-livery', stem: 'brand-1-f1-livery', bg: '#000000', fg: '#FFFFFF' },
  { key: 'airport', stem: 'brand-2-airport', bg: '#00a85e', fg: '#FFFFFF' },
  { key: 'billboard', stem: 'brand-3-billboard', bg: '#8e97b7', fg: '#000000' },
  { key: 'fence-banner', stem: 'brand-4-fence-banner', bg: '#C7CBDB', fg: '#000000' },
  { key: 'subway', stem: 'brand-5-subway', bg: '#E3E5ED', fg: '#000000' },
].map((a) => {
  const url = (w) =>
    `/assets/images/brand-stack/${a.stem}${w === ADS_STACK_IMAGE_WIDTH ? '' : `-${w}`}.webp`;
  return {
    ...a,
    // `src` stays the native file so a browser ignoring srcset still gets the
    // full-quality artwork rather than an upscaled thumbnail.
    src: url(ADS_STACK_IMAGE_WIDTH),
    srcset: WIDTHS.map((w) => `${url(w)} ${w}w`).join(', '),
  };
});
