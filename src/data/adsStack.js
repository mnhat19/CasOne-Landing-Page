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

export const adsStack = [
  { key: 'f1-livery', file: 'brand-1-f1-livery.webp', bg: '#000000', fg: '#FFFFFF' },
  { key: 'airport', file: 'brand-2-airport.webp', bg: '#00a85e', fg: '#FFFFFF' },
  { key: 'billboard', file: 'brand-3-billboard.webp', bg: '#8e97b7', fg: '#000000' },
  { key: 'fence-banner', file: 'brand-4-fence-banner.webp', bg: '#C7CBDB', fg: '#000000' },
  { key: 'subway', file: 'brand-5-subway.webp', bg: '#E3E5ED', fg: '#000000' },
].map((a) => ({ ...a, src: `/assets/images/brand-stack/${a.file}` }));
