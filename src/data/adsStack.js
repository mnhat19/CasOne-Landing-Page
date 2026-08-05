// Section 2.2 — real "CasOne in the wild" ad placement photos
// /public/assets/images/ads-stack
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
  { key: 'f1-livery', file: 'ad-1-f1-livery.webp', bg: '#000000', fg: '#FFFFFF' },
  { key: 'airport', file: 'ad-2-airport.webp', bg: '#00a85e', fg: '#FFFFFF' },
  { key: 'billboard', file: 'ad-3-billboard.webp', bg: '#8e97b7', fg: '#000000' },
  { key: 'fence-banner', file: 'ad-4-fence-banner.webp', bg: '#C7CBDB', fg: '#000000' },
  { key: 'subway', file: 'ad-5-subway.webp', bg: '#E3E5ED', fg: '#000000' },
].map((a) => ({ ...a, src: `/assets/images/ads-stack/${a.file}` }));
