# Handoff: istack.cc UI revamp (branch `revamp-ui`)

Studio app-portfolio site for iStack (52 apps). This branch revamps the UI. **Do not merge into `main`, push `main`, or deploy until the owner asks.** GitHub Pages serves `main` (built HTML at the root), so anything merged there goes live.

## Run it

```bash
npm install
npx next dev -p 3007          # dev server
npx next build --webpack      # production static export to out/ (Turbopack build failed on the old PC at the next/font Google loader; try plain `next build` too)
npx tsc --noEmit -p .         # type check
npx eslint <files>
```

Stack: Next.js 16 (`output: "export"`), React 19, Tailwind v4, three.js (GLTF + Draco), lenis, gsap, motion. The Draco decoder lives in `public/draco/`.

## Design standards (follow these, don't invent a new style)

- **References:** `design/refs/motionsites-prompts.md`, the four saved prompts. Take the style only, never their brands, copy or images.
  - **Butterly** (Kumo uses the same template): a single-colour green stage with a radial glow and side vignette. Chunky display type, ink pills, floating props that pop in with a spring and then drift, blur-and-rise scroll reveals, a ribbon marquee and wave edges. Its scroll-pinned 3D object is our 3D phone.
  - **Tidewell:** the card fan and the manifesto line.
  - **Reelmark:** mint ground with a badge pill, and an arched, draggable card reel with momentum and a hand-drawn "drag me" note.
  - **Folio Room:** the app-shelf orbit with springs, plus calm paper sections.
- **Tokens:** `src/components/home/tokens.css`.
  - Colours: `--ist-stage` #1c7a4f green, `--ist-paper`, `--ist-mint`, `--ist-cream`, `--ist-ink` #0b2a1c, `--ist-sun`.
  - Fonts: `--ist-display` (Bricolage Grotesque) and `--ist-text` (Inter).
  - Easings: `--ist-out`, `--ist-spring`.
- **House rules used throughout:**
  - Headlines stay at 2 lines or fewer at every width.
  - Body text is at least 16px in full ink.
  - Tap targets are at least 44px.
  - No hairline rules, no glass panels, no resting shadows on flat UI, no tiny uppercase letter-spaced labels.
  - Motion uses transform and opacity only, respects `prefers-reduced-motion`, and content stays visible without JS.
- **App pages are deliberately calmer than the homepage** (the owner asked for this), but use the same language.
- **SEO must not change:** text, headings, metadata, JSON-LD, canonical and hreflang, URLs, links and section ids.

## What's done (committed)

- **Homepage** (`src/app/page.tsx`, `src/components/home/*`):
  - **Hero:**
    - Static poster `public/models/phone-hero.webp` shows instantly, then the 3D phone (`public/models/phone.glb`) fades in.
    - The phone sits at a fixed three-quarter angle and spins when dragged. It does not rotate on scroll.
    - Simplified: the ring/handle, thumbnails, platform pills, arrows and "Browse apps" are removed.
  - **Phone story** (`phone-story.tsx`, `phone-stage.ts`): a pinned 3D phone moves between poses across sections.
  - **Reel:** the curved screenshot reel (`reel-carousel.*`).
  - **App shelf** (`app-orbit.*`):
    - Orbit view, plus a real CSS grid view that shows all 52 apps.
    - The orbit loop pauses in grid mode and while off screen.
    - Large header, button and filter pills.
  - **Manifesto, nav and footer:** done (`manifesto.*`, `src/components/nav.*`, `src/components/footer.*`).
  - **First load:** the phone poster now shows in about 0.5 s on desktop and about 1.5 s on throttled mobile, down from 1.9 s and 6.1 s.
- **3D phone:**
  - Uses the "Realistic Smartphone" model from Fab (Epic), Standard licence, so no credit line is needed.
  - It was prepared with `design/blender/prep_fab_phone.py` (Blender 5.3, headless). The 14 MB source is gitignored and not in the repo; the prepared 172 KB Draco GLB is.
  - A mesh named `Screen` gets the canvas screen texture.
- **Per-app pages** (`src/components/premium-app-landing-page.tsx`, `src/components/app-page/*`):
  - Green stage hero with the app's own two screenshots, large, floating left and right.
  - Cream ribbon marquee.
  - Arched draggable screenshot reel.
  - Calm sections and FAQ.
  - Seamless wave into the green closing band.
  - A dedicated phone layout below 820px.
- **Inner pages** (best, category, compare, glossary, how-to, research, privacy, terms, and the DMV page): responsive and on the new tokens (`src/components/inner-page/inner-page.css`).
- **Screenshots in `design/`:**
  - before/after of the phone pages: `mobile-before-*` and `mobile-after-*`;
  - the app-page CTA: `cta-*`;
  - the app-page hero: `hero-after-*`;
  - the homepage hero: `home-hero-*`;
  - the shelf grid: `shelf-grid-after-*`.

## In progress (last commit is WIP)

A phone-homepage pass was mid-way. The last commit holds it as work in progress.

- **What it changed:**
  - Sections 2–4 share one pinned `100svh` screen on phones; the phone swings right, left, right, and each step's copy blurs and rises in.
  - Lenis is skipped on touch-only devices.
  - The 3D phone is not redrawn while at rest.
  - The shelf animates only while on screen.
- **What I asked for next, but it wasn't done:**
  - Make the story phone much bigger (about 40–48% of the viewport height, filling the empty green under the copy). It is about 120px now.
  - Turn the tiny three "principle" columns in the "No account. No clutter." step into a readable stacked list or full-size swipe cards.

## Open items, in priority order

1. **Phone version is still bad (owner's latest feedback).** "Things overlap, the transitions between screens in the scroll story feel weird, and the 3D phone mockup doesn't fit a phone screen. Fix all of that without changing the design style we've set for the site."
   - Check at 390×844, 375×667, 360×780 and 430×932, plus 320 and 768.
   - Nothing may overlap text.
   - The story steps need clean, natural transitions; consider simple scroll-snapped full-screen steps if the pinned crossfade feels odd.
   - The 3D phone must be sized and placed to fit the phone screen.
   - Keep desktop (1024px and up) identical.
2. **Speed profiling, whole site.** The owner wants it smooth, with no lag or jank, on desktop and phones.
   - Profile with Playwright and CDP traces: production build, 4–6x CPU throttle, phone emulation.
   - Fix the hot spots and report frame times and long tasks before and after.
   - Known suspects: the shelf orbit on phones (re-measure after its visibility gating), the reel and ribbon running per-frame JS, the blur reveals, and the full-section grain overlay with `mix-blend-mode`.
3. **SEO port before any deploy.** The July 16 SEO edits exist only in the built HTML on `main`; they are not in this source.
   - Commits on `main`: 72c4f9c5, 10a4904b, 2bd741ac, a56f2857, plus the Yandex app-ads commits.
   - Port them into the source and diff the built HTML against `main` before deploying.
4. **Copy.** Some app-page intro lines read like design notes. Example: "The product stays visible." / "A cleaner page should make the app easier to judge…". Rewrite them as real copy.
5. **Research page data.** It shows "0.00 average rating" and "NaN% rated 4.5★"; the data needs fixing.
6. **Footer.** It renders blank in full-page screenshots of app pages. Verify it in a real browser.
7. **Leftovers.**
   - Lint errors remain in `reel-carousel.tsx`.
   - `src/components/premium-app-gsap.tsx` is unused; delete it if nothing imports it.
   - The DMV page keeps its own blue look; restyling it was out of scope.

## Rules for whoever continues

- Commit on `revamp-ui` only. Never touch `main`, and don't deploy until the owner says so.
- No AI or Claude attribution in commits, PRs or files.
- Privacy policy URL: https://sites.google.com/view/istack
