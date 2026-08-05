/* The single place GSAP plugins are registered.

   Previously registerPlugin() was called three separate times (main.js, hero.js,
   intro.js) with overlapping plugin lists, which made registration order depend
   on ES module evaluation order — a module body that used ScrollTrigger at
   import time would have been running before main.js's own registration call.
   Routing every import through this module makes registration a side effect of
   *having* GSAP at all: it cannot be reached un-registered.

   Deep import paths (not 'gsap/all') so Rollup only pulls in the two plugins
   the page uses. */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

export { gsap, ScrollTrigger, ScrollToPlugin };
