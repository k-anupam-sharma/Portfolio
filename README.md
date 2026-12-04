# KAS. — Personal Portfolio

A static, single-page engineering notebook for Kamakhya Anupam Sharma. Start with `pnpm install --frozen-lockfile` and `pnpm dev`. `pnpm test` runs the scroll regression suite. `pnpm build` produces the site in `dist/`.

The cover is an illustrated red workstation. Select **Inspect in 3D** or click the illustration to use the interactive Three.js model. The controls work without dragging; there is no wheel binding, scroll lock or full-screen interstitial. Touch devices scrub the illustrated rig immediately instead of compiling the 3D scene on the first swipe. Tap **Inspect in 3D** to open the model. Phones and tablets use native scrolling; a desktop wheel can use Lenis as an optional enhancement. In the header and footer, **Motion** offers Auto, Full, Gentle and Off. Auto uses Full normally and Gentle when the OS requests reduced motion. Gentle keeps a smaller, scroll-driven effect without the pinned sequence or automatic 3D. An explicit choice overrides Auto and is remembered on this device.

## Content and visual sources

GitHub inventory: https://api.github.com/users/k-anupam-sharma/repos?per_page=100 — 27 owned public repositories, including four forks, captured on 4 December 2026. The three featured projects are [Vyapaar AI](https://github.com/k-anupam-sharma/VyapaarAI-ManusVersion#readme), [VSense](https://github.com/k-anupam-sharma/VSense---Assistive-App-for-Android#readme), and [DevCheck](https://github.com/k-anupam-sharma/DevCheck#readme). Their READMEs inform the summaries and scroll chapters. Project artwork is illustrative, not a product screenshot.

Profile: https://www.linkedin.com/in/kamakhya-anupam-sharma and the owner-supplied biography. The nine podium entries include ideathons and non-first placements. The other three distinctions are presented separately. Portrait from the public LinkedIn profile, used for the subject’s portfolio.

The attached reference informed the grid paper, oversized lettering, red mark-making, retro hardware, and taped portrait. The motion direction draws on Vengence UI’s [logo slider](https://www.vengenceui.com/components/logo-slider), hover interactions, and [MotionSites’ 3D gallery](https://motionsites.ai/3d-websites). The interactions are original implementations; no premium templates or assets were copied.

The hero, portrait and project illustrations are included in `public/media/` and the fonts are bundled at build time. No Manus storage gateway or API key is needed to serve them. Deploy as a Vite static site: build with `pnpm build` and serve `dist/`.

## Full-page scroll system

`src/document-flow.js` samples native document scroll once per animation frame. It caches layout extents until a resize, content change or archive disclosure, then feeds one continuous coordinate to the cover rig, paper layers, diagrams, illustration windows, index, award log and final contact spread. Scrolling backwards retraces the same poses. No content navigation depends on scrolling a canvas or swiping a horizontal panel.

The coordinate marks in the outer margin show the current chapter and reading progress. Small screens keep visible, reversible parallax. When a cover cannot pin, its illustration and accents still move while text stays in normal reading order. Off restores the static reading layout. The computer study draws on [tinyPod’s product storytelling](https://thetinypod.com/); it uses original models, not tinyPod assets or code.

To reproduce mobile motion checks, install Python Playwright and its Chromium/WebKit browsers, then run `python3 scripts/check-mobile-motion.py http://localhost:3000 --fast` (or pass the deployed URL). The test checks computed foreground transforms with WebGL blocked. Chromium uses touch input; WebKit uses deterministic forward and backward scroll. These are browser emulations, not physical-device tests.

In the Award Log, the Field Results / Bengaluru panel sticks within the nine-row Placement register and scrolls away at its end. Wide screens get the full podium card; narrow screens keep the same counts and chart in a compact strip above the rows. Motion: Off uses ordinary document flow. `python3 scripts/check-award-log.py http://localhost:3000 webkit` (or `chromium`) checks the hold, release and reverse scroll at laptop, tablet and phone sizes.

## Display sizes and input

The site uses available space rather than device names. A phone gets a two-row navigation bar and stacked project plates; tablets and laptops gain columns as the content fits. The cover keeps its scroll-driven 3D study when the text, controls and illustration fit the visible area. In a shallow or zoomed view the same three chapters are laid out in reading order. The outer gutters account for screen cutouts and the footer clears the home indicator. Pinch zoom remains enabled.

All five displayed images declare width-based `srcset` candidates and intrinsic dimensions. Smaller WebP variants live in `public/media/responsive/`; the browser picks the best match for its screen and pixel density. The optional workstation limits its drawing-buffer resolution on high-density screens and reduces rendering work on touch devices. When data saver, a very slow connection, or limited memory is reported, the illustration stays in place until the visitor chooses **Inspect in 3D**.
