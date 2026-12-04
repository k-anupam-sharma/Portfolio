# KAS. — Kamakhya Anupam Sharma’s Portfolio

> **An interactive engineering notebook about useful technology.** A responsive, single-page portfolio featuring AI and assistive-technology projects, a 3D workstation, a scroll-led visual system, and a record of hackathon placements.

[![Live portfolio](https://img.shields.io/badge/Live%20portfolio-kasfolio.manus.space-d94b32?style=flat-square)](https://kasfolio.manus.space)
[![Vite](https://img.shields.io/badge/Vite-7.1.12-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-0.180.0-000000?style=flat-square&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![License](https://img.shields.io/badge/License-not%20specified-lightgrey?style=flat-square)](#license)

---

## At a glance

- **Six connected chapters:** cover, profile, technical toolkit, selected projects, awards, and contact.
- **A full-page motion system:** parallax accents, scroll-sampled illustrations, chapter progress, and reversible scroll choreography.
- **A custom-built 3D workstation:** an illustrated retro computer and robot can be inspected with Three.js on demand.
- **Four motion choices:** Auto, Full, Gentle, and Off, with the operating-system reduced-motion preference respected by Auto.
- **Responsive by measured layout:** the cover pins only when its real content fits; otherwise it becomes a readable, animated-in-place composition.
- **Static-first delivery:** Vite builds an asset-bundled site; it needs no portfolio API, database, or server-side application.

## Visual tour

The artwork below is part of this repository. These are portfolio illustrations, not screenshots of the linked products.

<p align="center">
  <img src="public/media/workstation.webp" alt="Illustrated red retro computer and robot workstation" width="720" />
  <br /><em>The cover illustration; select “Inspect in 3D” on the site to explore its locally constructed Three.js counterpart.</em>
</p>

<table>
  <tr>
    <td align="center" width="33%"><img src="public/media/vyapaar.webp" alt="Vyapaar AI illustration: calculator, ledger and parcels" width="100%" /><br /><strong>Vyapaar AI</strong><br />Business decisions and profit scenarios</td>
    <td align="center" width="33%"><img src="public/media/vsense.webp" alt="VSense illustration: a phone recognizing a cup" width="100%" /><br /><strong>VSense</strong><br />Assistive object memory and wayfinding</td>
    <td align="center" width="33%"><img src="public/media/devcheck.webp" alt="DevCheck illustration: connected code modules under inspection" width="100%" /><br /><strong>DevCheck</strong><br />Code-change impact and dependency insight</td>
  </tr>
</table>

## Portfolio chapters

| Chapter | What it contains |
| --- | --- |
| **Cover / Workstation** | Three scroll-linked story beats introduce the workstation and the three featured projects. The poster remains interactive if live WebGL is unavailable. |
| **The Engineer** | Kamakhya’s profile, studies, interests, and focus on practical AI, immersive/assistive tools, and secure systems. |
| **Technical Toolkit** | Three practice areas: intelligent automation; immersive and assistive tools; secure systems. |
| **Selected Work** | Vyapaar AI, VSense, and DevCheck, followed by a searchable repository index. |
| **Award Log** | Nine 2026 placement entries and a separate list of three additional distinctions. The results panel stays with its nine-row register on wide layouts. |
| **Contact** | Direct links to LinkedIn and GitHub. |

The current project descriptions and award details live in `sections/work.html` and `sections/wins.html`; the profile and cover copy live in `index.html`.

## Featured projects

| Project | Focus | Project repository |
| --- | --- | --- |
| **Vyapaar AI** | Explore how a business decision such as changing a selling price could affect profit. | [GitHub](https://github.com/k-anupam-sharma/VyapaarAI-ManusVersion) |
| **VSense** | An assistive Android concept combining object detection, spoken feedback, object memory, facial recognition, and spatial cues. | [GitHub](https://github.com/k-anupam-sharma/VSense---Assistive-App-for-Android) |
| **DevCheck** | An Entire Graph-powered MCP server for understanding what depends on code that is about to change. | [GitHub](https://github.com/k-anupam-sharma/DevCheck) |

Descriptions are concise summaries for this portfolio; follow the repository links for each project’s own implementation details and status.

## Technology stack

| Layer | Technology | Role in this site |
| --- | --- | --- |
| **Build and development** | [Vite 7.1](https://vite.dev/) | Serves the local site and emits the production bundle in `dist/`. A small project plugin inserts the `work` and `wins` section fragments into the main HTML at build/dev time. |
| **Application code** | JavaScript ES modules | Owns motion preferences, responsive decisions, project archive filtering, 3D loading, and the shared scroll coordinate. |
| **3D graphics** | [Three.js 0.180](https://threejs.org/) | Builds the workstation scene from local geometry and generated textures; enables drag/keyboard rotation, reset, lighting, and GPU/context-loss fallback. |
| **Optional smooth wheel input** | [Lenis 1.3](https://github.com/darkroomengineering/lenis) | Loaded dynamically for full-motion, fine-pointer desktop input. Native browser scrolling remains the fallback and is used on touch devices. |
| **Layout and movement** | CSS, custom properties, SVG | Creates the paper/field-notes visual language, responsive layouts, image layers, parallax depths, and scroll-revealed ink strokes. |
| **Typography** | Archivo Black, DM Sans, Caveat, IBM Plex Mono via Fontsource | Bundled display, reading, handwritten accent, and annotation type. Fonts do not depend on a remote font service. |
| **Images** | Local WebP/JPEG, responsive WebP variants | Avoids a runtime image API; width-based `srcset` selection and intrinsic image dimensions are provided by the markup. |
| **Tests** | Node.js built-in test runner; optional Python Playwright scripts | Exercises motion math and markup/layout invariants. Separate browser-emulation scripts check touch scrolling and the award panel in Chromium/WebKit. |
| **Hosting configuration** | Vercel static build configuration included | `vercel.json` identifies Vite, installs from the lockfile, runs the build, and serves `dist/`. The output is static and can also be served by another static host. |

### Why this stack

This portfolio is primarily an editorial page, so its content and normal browser scroll stay in HTML rather than being rendered into a canvas. Vite keeps development and production builds straightforward; small ES modules separate the motion system from section-specific enhancements. Three.js is reserved for the optional interactive workstation rather than required for reading the page. CSS and SVG provide the decorative motion, while the local responsive images and bundled fonts keep the asset path independent of third-party runtime services.

## How the page is assembled

The two larger content sections remain maintainable as separate HTML fragments in `sections/`. The Vite plugin in `vite.config.js` substitutes them for their markers in `index.html`; the browser then starts progressive enhancements around ordinary document content.

```mermaid
flowchart LR
    A[index.html] --> V[Vite section plugin]
    W[sections/work.html] --> V
    R[sections/wins.html] --> V
    V --> H[Single document with all sections]
    H --> M[src/main.js]
    M --> E[Progressive enhancements]
    E --> C[Motion + cover story]
    E --> F[Shared document flow]
    E --> I[Repository filter + award layout]
    E --> T[On-demand Three.js workstation]
    H --> S[CSS, SVG, local fonts and responsive images]
    C --> O[Readable static/fallback experience]
    F --> O
    I --> O
    T --> O
```

### Repository map

```text
.
├── index.html                 Main document, metadata, navigation and core sections
├── sections/
│   ├── work.html              Featured work and searchable repository archive
│   └── wins.html              Placement register and additional distinctions
├── src/
│   ├── main.js                Browser startup and interaction wiring
│   ├── document-flow.js       Shared scroll sampling and section parallax values
│   ├── cover-story.js         Cover fit measurement and story choreography
│   ├── motion-mode.js         Auto / Full / Gentle / Off preference resolution
│   ├── display-budget.js      Responsive motion and WebGL resource budgets
│   ├── field-art.js           Decorative SVG and field artwork installation
│   ├── records.js             Searchable archive and award-card sizing
│   ├── workstation.js         On-demand Three.js scene construction and controls
│   └── *.css                  Base, chapter, responsive, motion and visual styles
├── public/
│   ├── media/                 Local art, portrait, feature illustrations
│   └── media/responsive/      Smaller responsive image candidates
├── tests/                     Node test-runner regression tests
├── scripts/                   Optional Chromium/WebKit Playwright checks
├── vite.config.js             Vite configuration and section-fragment injection
├── vercel.json                Static Vite deployment settings
└── package.json               Dependencies and project scripts
```

## Scroll and motion architecture

`src/document-flow.js` is the page’s **single scroll clock**. It samples the browser’s real document position in an animation frame, caches section geometry, and publishes normalized CSS custom properties to visual layers. It does not create a second scrolling surface. Scrolling backwards samples the same positions in reverse, so motion retraces rather than continuing as a time-based animation.

```mermaid
flowchart TD
    A[Wheel, keyboard, scrollbar or native touch scroll] --> B[Browser document scroll position]
    B --> C[One scheduled animation-frame sample]
    C --> D{Layout metrics invalidated?}
    D -- Yes --> E[Measure sections and flow targets]
    D -- No --> F[Reuse cached geometry]
    E --> G[Normalize scroll and chapter progress]
    F --> G
    G --> H[Cover chapter / poster pose]
    G --> I[Parallax planes and artwork depth]
    G --> J[Section ink and project / award layers]
    G --> K[Reading waypoint and progress bar]
    H --> L[Reversible visual state]
    I --> L
    J --> L
    K --> L
```

### Motion preference decision

The selected choice is stored as `kas-motion` in local storage where available. Auto follows the operating-system reduced-motion setting; the visitor can always choose an explicit mode instead.

```mermaid
flowchart TD
    A[Read saved choice or use Auto] --> B{Choice is Auto?}
    B -- No --> C[Use explicit Full, Gentle or Off]
    B -- Yes --> D{OS requests reduced motion?}
    D -- No --> E[Full]
    D -- Yes --> F[Gentle]
    C --> G{Resolved mode}
    E --> G
    F --> G
    G --> H[Full: pinned story when measured fit succeeds; desktop Lenis optional]
    G --> I[Gentle: no pinned cover or automatic 3D; reduced-strength flow effects]
    G --> J[Off: ordinary static reading presentation]
    H --> K[3D loads lazily when permitted or explicitly requested]
    I --> L[Illustrated cover stays readable and scrubs compactly]
    J --> M[All copy remains in document flow]
```

| Mode | Behavior |
| --- | --- |
| **Auto** | Full unless `prefers-reduced-motion: reduce` is active, in which case Gentle is selected. |
| **Full** | Enables the complete scroll choreography. Lenis is dynamically imported only for a fine-pointer desktop; the 3D model is loaded on demand and may be requested automatically only when device/network checks allow it. |
| **Gentle** | Keeps smaller reversible accents, but avoids the pinned cover sequence and automatic model loading. |
| **Off** | Removes the decorative scroll motion and presents the page as a static reading experience. |

A cover fit check measures the candidate layout, its text overflow, and the usable viewport. Short viewports, reduced-motion settings, enlarged copy, or a non-fitting composition choose the non-pinned fallback. The fallback preserves visible copy and continues to move the poster/accent layers with scroll.

## Responsive behavior, performance, and accessibility

- **Native touch scroll:** the page does not take over touch gestures. Mobile scroll position is sampled during a gesture and its momentum tail; touches are not canceled.
- **Measured cover layout:** pinning is a content-fit result rather than a hard-coded phone/model rule. A static/compact alternative keeps every story beat available when it does not fit.
- **Responsive imagery:** displayed photographs and project artwork use intrinsic dimensions and width-based candidates under `public/media/responsive/` so the browser can choose an appropriate size.
- **WebGL budget:** canvas pixel ratio is capped based on screen area and pointer type; touch displays use a lower pixel budget. Data Saver, 2G/slow-2G, and very low reported memory prevent automatic model loading, without blocking a visitor-initiated attempt.
- **Graceful fallback:** missing WebGL, model loading errors, or context loss return to the still illustration and publish a status message.
- **Keyboard support:** the model host supports Left/Right to rotate, Home to reset, and Escape to close; visible rotate and reset buttons are available too. Navigation and project links remain standard anchors.
- **Screen-reader support:** motion controls have labels; model controls expose pressed/status state; the canvas is presentation-only while its host has an accessible description; archive result counts use a polite live region. Decorative field art is hidden from assistive technology.
- **Zoom and focus:** pinch zoom is not disabled. Hash navigation moves focus to its destination without unexpectedly scrolling it again. Cover copy is made inert only while its corresponding pinned story beat is active.
- **Reduced motion:** Auto respects the operating-system preference; explicit user selections override Auto and are remembered locally.

## Run locally

### Requirements

- Node.js supported by the pinned Vite 7.1.12 release for install, development, and build commands. The generated JavaScript targets ES2019, Safari 14, Chrome 80, and Firefox 78.
- [pnpm](https://pnpm.io/) matching the project’s pinned package manager version (`pnpm@11.25.0`).

### Install and start

```bash
git clone https://github.com/k-anupam-sharma/Portfolio.git
cd Portfolio
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

Open `http://localhost:3000`. Vite is configured for port 3000 and serves the page on all interfaces in the development environment.

### Build and tests

```bash
pnpm test
pnpm build
```

The static production site is written to `dist/`.

### What the automated checks cover

`pnpm test` invokes `node --test tests/*.test.js`. The current tests cover:

- Auto and explicit motion-mode resolution.
- Document-surface progress, boundedness, reverse-scroll determinism, and document-edge behavior.
- Cover fit, enlarged text, short viewports, and reduced-motion fallbacks.
- Compact cover movement and keeping copy readable when pinning is unavailable.
- Image `srcset` candidates, intrinsic dimensions, and GPU budgets.
- Scroll-drawn underline behavior and per-word sizing.
- Award register structure and the nine-placement sticky boundary.

Two optional browser-emulation scripts exercise real browser layout/input paths. Start the Vite server, then install Python Playwright and the engine(s) you intend to use.

```bash
python3 -m pip install playwright
python3 -m playwright install chromium webkit

# Native-style mobile touch motion and deterministic retracing (browser emulation)
python3 scripts/check-mobile-motion.py http://localhost:3000 --fast

# Sticky award panel, placement scroll, release and reverse scroll
python3 scripts/check-award-log.py http://localhost:3000 chromium
# or: python3 scripts/check-award-log.py http://localhost:3000 webkit
```

These scripts validate emulated browser behavior—not every physical device. `check-mobile-motion.py` deliberately blocks WebGL to verify that scrolling visuals do not depend on the 3D scene.

## Deployment

This is a static Vite application; there is no application server or database to provision. The included `vercel.json` configures the Vite framework, frozen-lockfile install, build command, and `dist` output directory.

```bash
pnpm install --frozen-lockfile
pnpm build
# Publish the contents of dist/ with your static hosting provider.
```

The Vite build is the portable deployment artifact. On another host, configure its build command and output directory to match, and serve the static files with history/fallback behavior appropriate to that provider. The portfolio’s external project/profile links are ordinary outbound links; the local portfolio itself does not require credentials or runtime secrets.

## Profile and recognition

Kamakhya Anupam Sharma is a third-year Computer Science Engineering student specializing in Artificial Intelligence and Machine Learning, based in Bengaluru. The portfolio foregrounds intelligent automation, immersive/assistive tools, and secure systems. It presents nine hackathon/ideathon placement entries and three additional distinctions; the complete current list is maintained in the on-page award log.

- [LinkedIn](https://www.linkedin.com/in/kamakhya-anupam-sharma)
- [GitHub profile](https://github.com/k-anupam-sharma)

## Updating the content

- **Profile, cover story, navigation, and document metadata:** edit `index.html`.
- **Featured projects and repository archive:** edit `sections/work.html`.
- **Placement register and distinctions:** edit `sections/wins.html`.
- **Motion behavior:** review `src/main.js`, `src/motion-mode.js`, `src/document-flow.js`, and `src/cover-story.js` together.
- **3D workstation:** edit `src/workstation.js`; keep WebGL optional and preserve the poster fallback.
- **Local visuals:** replace or add files under `public/media/`; keep the responsive candidates and markup `srcset` paths in sync.
- **Visual system:** styles are split across the named CSS modules in `src/` and linked from `index.html` in cascade order.

When adding or changing behavior, update the relevant Node tests and run both `pnpm test` and `pnpm build` before delivery.

## Credits and asset notes

- Project summaries and the award/profile content are maintained in this repository and linked to the original public project/profile destinations.
- The cover and project images are local visual assets included under `public/media/`; they are illustrations and should not be represented as application screenshots.
- The interface uses the font families bundled from Fontsource. No external icon or font runtime is required for the listed core interactions.

## License

No license file is currently present in the repository. Unless one is added, the source and visual assets are not explicitly licensed for reuse; check with the repository owner before redistributing or adapting them.
