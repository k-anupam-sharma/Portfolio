# KAS. — Personal Portfolio

A static, single-page engineering notebook for Kamakhya Anupam Sharma. Start with `pnpm install --frozen-lockfile` and `pnpm dev`. `pnpm build` produces the site in `dist/`.

The cover is an illustrated red workstation. Select **Inspect in 3D** or click the illustration to use the interactive Three.js model. The controls work without dragging; there is no wheel binding, scroll lock or full-screen interstitial. The page uses Lenis on compatible devices, native touch scrolling, continuous scroll-linked transforms, and a motion-off control. System reduced-motion preferences take precedence.

## Content and visual sources

GitHub inventory: https://api.github.com/users/k-anupam-sharma/repos?per_page=100 — 27 owned public repositories, including four forks, captured on 4 December 2026. Documentation for the three featured repositories informs their summaries; artwork is conceptual, not a product screenshot.

Profile: https://www.linkedin.com/in/kamakhya-anupam-sharma and the owner-supplied biography. The nine podium entries include ideathons and non-first placements. The other three distinctions are presented separately. Portrait from the public LinkedIn profile, used for the subject’s portfolio.

The attached reference informed the grid paper, oversized lettering, red mark-making, retro hardware, and taped portrait. The motion direction draws on Vengence UI’s [logo slider](https://www.vengenceui.com/components/logo-slider), hover interactions, and [MotionSites’ 3D gallery](https://motionsites.ai/3d-websites). The interactions are original implementations; no premium templates or assets were copied.

The hero, portrait and project illustrations are included in `public/media/` and the fonts are bundled at build time. No Manus storage gateway or API key is needed to serve them. The optional Spline lab requires access to Spline’s external public players. Deploy as a Vite static site: build with `pnpm build` and serve `dist/`.

## Motion edition — December 2026

The opening now uses the native document position to scrub an assembled → signal path → exploded view of the original workbench. The real Three.js rig swaps in after scrolling begins on compatible devices; entering the pose does not move focus. Poster mode, a static reading layout, and the original manual orbit controls remain available. The profile, project illustration windows, Spline covers and closing headline move on separate depth tracks. The inspiration is [tinyPod](https://thetinypod.com/); no tinyPod assets or code are used.

The separate **Spline lab** embeds two first-party documentation examples, not personal portfolio projects or verified items from the signed-in template catalog:

- [Follow Event](https://docs.spline.design/interaction-states-events-and-actions/events/follow-event.md) — https://my.spline.design/cBQiVCSdfAPEs7-eCW0TsJj/
- [Drag and Drop](https://docs.spline.design/interaction-states-events-and-actions/events/drag-and-drop-event.md) — https://my.spline.design/UQe8GKoXSTQP4rG1rCZ9i5Rx/

The Spline player stays unmodified and retains its own branding. Each embed loads only on activation and unloads when closed, offscreen or when its tab is hidden. The schematic covers are original diagrams rather than Spline screenshots. To replace a demo with a selected catalog template, supply its **Export → Public URL** from Spline and update the scene title, credit, documentation/source link, direct player link, `data-player`, and cover in `sections/spline.html`.
