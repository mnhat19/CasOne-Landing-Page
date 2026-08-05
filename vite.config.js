import { defineConfig } from 'vite';

/* Plain Vite, no framework plugin: the page is vanilla ES modules + GSAP, and
   `public/` is served at the site root — every image path in the JS and CSS is
   an absolute `/assets/images/...` URL, not a bundler import. That is why
   nothing here configures an asset pipeline: there are no imported assets to
   fingerprint or inline. `root` and `publicDir` are Vite's defaults and are
   omitted rather than restated. */
export default defineConfig({
  server: {
    port: 5173,
    open: false,
  },
  preview: {
    port: 4173,
  },
  build: {
    outDir: 'dist',
    /* Baseline matched to what the page already requires of a browser: the bank
       logos and ad-stack artwork ship as WebP, the three live app screens are
       sized entirely in container-query units (cqw/cqh), and the footer fade
       uses color-mix(). Those all land in the same browser generation as
       ES2020, so targeting anything older would add transpilation bytes without
       widening real-world support. */
    target: 'es2020',
    cssTarget: 'chrome91',
    /* GSAP is the only third-party dependency and it does not change between
       content edits, so it gets its own chunk: a copy tweak then invalidates
       only the small app chunk while the larger vendor chunk stays in the
       visitor's cache. */
    rollupOptions: {
      output: {
        manualChunks: {
          gsap: ['gsap', 'gsap/ScrollTrigger', 'gsap/ScrollToPlugin'],
        },
      },
    },
    // Gzip sizing is reported by the deploy platform; skipping it speeds builds.
    reportCompressedSize: false,
  },
});
