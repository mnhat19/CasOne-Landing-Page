# CasOne — Landing Page

Marketing site for CasOne, a contactless payments app by [Casso](https://casso.vn).
Vanilla ES modules + [GSAP](https://gsap.com) (ScrollTrigger / ScrollToPlugin),
bundled by Vite. No framework, no runtime dependencies beyond GSAP.

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173
```

| Script                 | What it does                               |
| ---------------------- | ------------------------------------------ |
| `npm run dev`          | Vite dev server with HMR                   |
| `npm run build`        | Production build into `dist/`              |
| `npm run preview`      | Serve the built `dist/` locally            |
| `npm run lint`         | ESLint (flat config, browser globals)      |
| `npm run format`       | Prettier, write in place                   |
| `npm run format:check` | Prettier, check only — what CI should run  |
| `npm run check`        | lint + format:check + build, in that order |

## Deployment (Vercel)

`vercel.json` declares the framework, build command, output directory and the
cache/security headers, so a fresh Vercel project needs no dashboard
configuration. Push to the default branch and it deploys.

Caching is split three ways, because the three kinds of file have different
lifetimes:

- **`/assets/*.js|css`** — `immutable`, one year. Vite fingerprints these
  filenames, so new content always means a new URL.
- **`/assets/images/*`** — one week with `stale-while-revalidate`. These come
  from `public/` and keep stable filenames across deploys, so they must stay
  revalidatable.
- **`/`** — `must-revalidate`. The HTML shell is the only URL that does not
  change between deploys, and it is what points at the fingerprinted bundles.

**Before go-live:** set the real production origin in `index.html` — add
`<link rel="canonical">` and `og:url`, and make `og:image` absolute. They are
deliberately absent rather than guessed; see the comment in the `<head>`.

## How the page is put together

`src/main.js` is the whole lifecycle. It imports the stylesheets in cascade
order, then calls one `render*Section` function per section, in page order, into
`#app`.

```
src/
  main.js                     mount / remount, locale switching
  data/
    i18n.js                   vi + en copy; setLocale also syncs <html lang>
    banks.js                  marquee logo list
    adsStack.js               section 2.2 artwork + per-card colourway
    casCard.js                CasCard vector paths, lifted from the design template
  js/
    gsap.js                   the ONE place GSAP plugins are registered
    screenLoop.js             caret blink + type-in, shared by the live screens
    platform.js               android / ios / desktop heuristic
    androidRelease.js         resolves the latest APK URL from the GitHub API
    downloadAction.js         every "get the app" behaviour, in one place
    navbar.js                 nav, smooth anchors, language toggle
    sections/                 hero, intro, download, faq, footer
    components/               MoneyDrop / VoicePay / ResLink live app screens
  styles/                     tokens -> base -> global-components -> sections
```

### There is no reactive layer

Every string is read through `t()` **once**, while the markup is being built.
Nothing re-renders when data changes. A language switch therefore tears the whole
DOM down and rebuilds it (`switchLocale` → `mountApp`), which is why the teardown
contract below is not optional.

### The teardown contract

Several components start animations that never end on their own — `repeat: -1`
tweens, `gsap.ticker` callbacks, self-rescheduling `onComplete` loops — or attach
listeners to `window`. **None of that stops when the element is removed from the
DOM.** GSAP does not kill a tween because its target went away.

So: any component that starts something long-lived assigns a `destroy()` method
to its own root element. `mountApp()` walks `#app` and calls `.destroy()` on
every element that has one before clearing the DOM. If you add such a component,
add its `destroy()` too — the failure mode is silent and cumulative (one leaked
copy of the animation per language switch, forever).

The three live screens additionally expose `setPaused(bool)`. An
`IntersectionObserver` on `.intro__grid` (see `watchLiveScreenVisibility` in
`sections/intro.js`) holds them while the phone mockup is off-viewport, which is
most of the page — VoicePay alone otherwise keeps five blurred layers repainting
every frame, in parallel with every scroll-driven scrub, for the entire session.
Note that MoneyDrop's recipient notification is deliberately _excluded_: it is a
`position: fixed` element in viewport space, so freezing it mid-flight could park
it over unrelated content.

### GSAP owns `transform`

Recurring hazard, hit repeatedly in this codebase: once GSAP writes to an
element's `transform`, it owns the **whole** property. A static CSS
`translate(-50%, -50%)` alongside a GSAP `scale` tween is either discarded or
combined into nonsense (one instance resolved to `translate(-251px, -251px)` on
an 83px box). Wherever GSAP animates a transform, centring comes from
`xPercent`/`yPercent`, not CSS — the affected rules say so inline.

### Sticky vs. GSAP pin

Both are used, for different reasons, and they are not interchangeable:

- The **hero image-grow** uses plain CSS `position: sticky`, because its
  approach and release phases are just "what the browser already does" and only
  `scale` needs driving.
- The **intro grid** and the **card fan** use GSAP pins, because CSS sticky
  releases as soon as it runs out of room and then drifts away with the page —
  which is visible as the section jerking.

Consequence: nothing may make an ancestor of a sticky element a scroll container.
`overflow-x: hidden` computes to `overflow: hidden auto`, which silently kills
stickiness — this is why `.hero-imagegrow` uses `overflow-x: clip` and why
neither `<html>` nor `<body>` sets `overflow-x` at all.

### Section 2.2 must not be named after advertising

The brand-placement deck uses `.brand-card` / `.brand-stack-section` and its
artwork lives at `/assets/images/brand-stack/brand-N-*.webp`. **Do not rename any
of that back to `ad-card` / `ads-stack-*`.**

EasyList — the default filter list in uBlock Origin, AdBlock Plus, AdGuard and
Brave Shields — ships the generic, site-agnostic cosmetic rule `##.ad-card`. It
applies `display: none !important` to every `.ad-card` on every site. Under the
old class name this section rendered as **blank white space** for every visitor
running a blocker: the section box was present (it has a white background) but all
five cards were hidden. Verified by injecting that one rule: the old naming drops
to 0 of 5 cards visible, the current naming stays at 5 of 5.

It looked fine in local development purely because blockers don't filter
`localhost`, which is what made it survive review for so long.

The cards advertise CasOne, so ad vocabulary is the natural thing to reach for
here. Reach for `brand-` instead. Internal JS identifiers (`AD_STACK_PEEK`,
`init2dAdsStack`, the `adsStack` data module, the `adsStack` i18n key) are
unaffected — filter lists only ever see the rendered DOM and network requests,
never bundled identifiers.

Worth re-running the same check whenever a new section lands: match every class,
id and asset path against the generic (non-domain-scoped) rules in EasyList,
EasyPrivacy and the uBlock lists. `banner`, `sponsor`, `promo`, `popup` and
`newsletter` are the other common tokens that get hidden this way.

### Images

Everything lives in `public/assets/images/` and is referenced by absolute URL, so
Vite never processes it — filenames are stable and must be treated as public API
by the cache headers.

- The three phone screens are **live DOM + GSAP**, not screenshots. They stay
  crisp at any size, scale with the mockup rather than the root font size, and
  cost no image request. Every dimension inside them is a container-query unit
  (`cqw`/`cqh`), which is what makes them immune to page zoom and browser
  text-size overrides.
- The hero photo is the LCP element and was a single 4651px, 2.4MB JPEG. It is
  now a **width set** (`srcset` + `sizes="100vw"`, at 1440/1920/2160/2880/4651),
  so a 1440px viewport at 1x fetches 139KB instead of 2.4MB. `sizes` describes
  the card at **full** scale, not at its starting 0.35 — under-declare it and the
  image goes soft as the card grows.

  The variants are bicubic-scaled at WebP q92 on purpose. Bicubic is the filter
  family browsers approximate, so the pre-scaled variant differs from the
  browser's own downscale mainly in codec noise rather than in sharpening
  character. Measured against the original rendering at full scale, the
  difference is 1.98/255 mean per channel at 1x and 1.64 at 2x, with 0.5% of
  pixels off by more than 16 — well under the perceptual floor for a photograph.
  That residual is the resampling chain, not the quality setting: q95 only moves
  the mean to 2.02 while adding 94KB, which is why q92 is the operating point.

- The `<link rel="preload">` in `index.html` carries a matching
  `imagesrcset`/`imagesizes`. **Keep the two in sync** — if they disagree the
  browser downloads one candidate and the element uses another, so the page pays
  for both and the preload does nothing for LCP.
- Photographs are WebP; `download-bg.jpg` stays a JPEG because it re-encodes
  _larger_ as WebP at matched quality. Logos with alpha are **lossless** WebP,
  so their pixels — alpha included — are unchanged.
- `og-cover.jpg` is a dedicated 1200×630 JPEG for link unfurling. That is the
  aspect ratio every unfurler crops to, and JPEG is the one format all of them
  decode.

Net effect on a 1440×900 @1x load: **4611KB → 1592KB** for first paint, and
**14.7MB → 3.3MB** for a full scroll through the page.

## Notes for future changes

- Reducing the Google Fonts request to `wght@400;500;600;700;800` is exact, not
  approximate: those are the only weights any stylesheet asks for, and there are
  no italics on the page. Add a weight to the URL in the same change that adds
  one to the CSS, or the browser will synthesise it.
- `src/data/casCard.js` is machine-generated path data copied verbatim from the
  design template and is in `.prettierignore` for that reason. Don't hand-edit it.
- Design references (the app screenshots and `CasCard.svg` that the components'
  comments cite by measurement) are not shipped here — they are source material,
  not runtime assets, and live in the design project.
