# MotionSites.ai reference prompts (4)

These are design references only. Take the design standards and style from them, not their brands, copy or asset URLs.

---

# Butterly — spinning 3D cookie-tin scroll page: exact recreation prompt

Build a single-file landing page (one index.html with inline CSS and JS, plus an assets folder) for a fictional butter-cookie brand called Butterly. It is a four-section scroll story on a saturated cobalt-blue stage. One real 3D object, an embossed cobalt butter-cookie tin with its lid floating open and a pile of golden cookies inside, is rendered with three.js in a fixed full-screen transparent canvas. It turns continuously like a turntable and glides between four poses as the page scrolls, so the same tin is the hero of every section. Everything below must be matched exactly.

## 1. Assets

| Asset | URL / file | Use |
|---|---|---|
| 3D tin model | assets/butterly-tin.glb (2.6 MB, meshopt-compressed glTF binary, one mesh, one PBR material with base colour, ORM and normal maps as 2048 px WebP, about 238k triangles). The standalone file embeds the same GLB as base64. Origin: Tripo H3.1 image-to-3D result https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261128_094623_3e4d44e9-080f-4a86-985b-fe6f2a70d62b.glb (raw 65 MB, before texture fixes and compression) | The pinned, spinning product |
| Cookie sprite sheet (transparent PNG, 2×2 grid) | https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261128_114611_150bd0f9-bc3b-4bf7-bdca-21128457943a.png&w=1024&q=85 | Four floating hero cookies (CSS background-position crops) and the second thumbnail |

Sprite cells: top-left is a round piped Danish swirl cookie, top-right a sugared pretzel-shaped butter cookie, bottom-left a round flat cookie with radial ridges and a centre dot, bottom-right a second pretzel cookie with a few crumbs. Each crop uses background-size 200% 200% and background-position 0 0, 100% 0, 0 100% and 100% 100% respectively, with no repeat.

How the GLB was prepared (only needed if you regenerate it): a GPT Image 2.5 turnaround sheet of the tin; its front view fed to Tripo H3.1 image-to-3D (detailed geometry, detailed texture, PBR). Then the textures were edited per pixel. The cream lid band became non-metal (ORM blue channel about 10/255, roughness about 120/255) with a slightly warm cream tint. The gold trim got warmer and shinier (R ×1.08, B ×0.55, metal 250, roughness 70). The cobalt paint was capped at 0.55 metalness with roughness between 60 and 110. Saturated, non-metal cookie pixels were warmed (R ×1.04, G ×0.93, B ×0.62). Finally: weld, simplify to 12% (error 0.0004), recompute area-weighted smooth normals by position (keep the original normal where the dot product is below 0.5), textures resized to 2048 WebP at quality 0.9, meshopt.

## 2. Fonts (self-hosted latin woff2 from Google Fonts)

| Role | Family | Weight | File |
|---|---|---|---|
| Display: headlines, pills, buttons, price, ribbon text | Sour Gummy | 900 | assets/fonts/SourGummy-900.woff2, font-display block |
| Wordmark (logo, and the label painted on the 3D tin) | Kaushan Script | 400 | assets/fonts/KaushanScript-400.woff2, font-display block |
| Body, UI labels | DM Sans (variable) | 400–700 | assets/fonts/DMSans-var.woff2, font-display swap |

The display class (.disp) uses Sour Gummy 900 with letter-spacing −0.01em. Preload the Sour Gummy font and the GLB.

## 3. Colour tokens

| Token | Hex | Used for |
|---|---|---|
| --stage | #1F5FE0 | Main cobalt stage and body background |
| --glow | #4C86F5 | Soft centre glow (applied as rgba(86,145,250,.95) → rgba(76,134,245,.55) → transparent) |
| --deep | #0B2E8A | html background, deep edge tone |
| side vignette | #123FA6 | Left and right edge darkening, 0–24% and 76–100% of width |
| --cream | #F4EFE4 | Ribbon and wave bands |
| --ink | #071A4D | Dark pills and buttons, stepper discs |
| --mark | #1A4FD6 | Ribbon marquee text |
| label blue | #1A3FA8 | Wordmark painted on the 3D tin label |
| text | #FFFFFF | All headlines and copy (paragraphs at 94% opacity) |

## 4. Scaling system

- Desktop unit: --u = min(100vw/1440, 100vh/900), so one design pixel on a 1440×900 frame.
- Small-screen unit (below 820 px wide or aspect ratio below 4/5): --u = min(100vw/390, 100vh/844).
- Every size below is written in u (multiply by --u). Positions given in % or vh are relative to the section.
- Each section is 100vh tall: min-height 620 px on desktop, 560 px on small screens. Overflow is hidden for the hero and section 4, and visible for sections 2 and 3, so the ribbon and wave can cross section edges.
- Sections must not set a z-index, so their children share the root stacking order:
  - section backgrounds (auto)
  - ring (5)
  - ribbon and wave (4) above the section backgrounds
  - the 3D canvas (fixed, 6)
  - text and UI (7)
  - nav (8)
  - drag handle (9)

## 5. Section backgrounds (vertically seamless)

Each section stacks three layers:

1. A radial glow, sized and positioned per section (table below), going rgba(86,145,250,.95) at 0%, rgba(76,134,245,.55) at 30%, and transparent at 70%.
2. A horizontal side vignette: #123FA6 at 0%, transparent from 24% to 76%, #123FA6 at 100%.
3. A flat #1F5FE0 base.

Because the top and bottom edges are always the flat base, sections join with no seam.

| Section | Glow size (w h) | Glow centre |
|---|---|---|
| Hero | 48% 60% | 50% 46% |
| Section 2 | 44% 62% | 70% 58% |
| Section 3 | 44% 60% | 28% 48% |
| Section 4 | 44% 62% | 70% 55% |

## 6. DOM and desktop layout (1440×900)

### Fixed canvas
A canvas id gl fills the viewport (position fixed, inset 0, z-index 6, pointer-events none, transparent).

### Hero (section id hero, starts with class stagefade: opacity 0, blur 24 px)

**Nav** (absolute; top 40u, height 50u, side padding 56u; flex space-between; z 8):
- Left: the logo "Butterly" in Kaushan Script 50u, white, padding-bottom 6u. Under it, an SVG swash spanning 96% of the logo width from 4% left, 14u tall, 6u below the text. The swash path is M2 11 C60 3 120 2 198 6 C140 5 70 7 6 13 Z, white, in a 200×14 viewBox with preserveAspectRatio none.
- Centre (absolutely centred): two pill links 50u tall, 24u side padding, 10u gap, Sour Gummy 19u. "Products" is white with ink text; "Collection" is ink with white text.
- Right (10u gap): a "SHOP" pill (white, ink text, DM Sans 700 16u, letter-spacing .04em, 50u tall, 24u padding) and a 50u ink circle holding a white outline shopping-bag icon (46% size, stroke 2). The bag has a badge "3": a 24u circle at top −8u and right −8u, #0A0F2C fill, 2 px #1F5FE0 border, white DM Sans 700 12u.

**Vertical headline** (h1, Sour Gummy 76u, line-height .9, white, nowrap):
- Two lines, "Not just" and "butter cookies.", positioned left 40u, bottom 28vh.
- Transform origin left bottom; transform rotate(−90deg) then translateY(100%). It reads bottom to top, "Not just" being the leftmost column, and its bottom starts 28vh above the hero's bottom.

**Floating cookies** (z 7, each with drop-shadow 0 16u 18u rgba(4,20,80,.35)):

| Cookie | Sprite cell | Left | Top | Size | Transform |
|---|---|---|---|---|---|
| c1 | swirl | 22.5% | 15.5% | 165u square | rotate(−8deg) |
| c2 | pretzel | 69.2% | 23% | 170u | rotate(14deg) |
| c3 | ridged | 73.6% | 43.5% | 150u | rotate(−6deg) scaleY(.92) |
| c4 | pretzel with crumbs | 22% | 61.5% | 165u | rotate(−24deg) |

**Orbit ring:**
- An SVG ellipse (viewBox 900×130, rx 447, ry 62), no fill, stroke rgba(255,255,255,.55) at 1.6 px with non-scaling stroke.
- Box 900u × 130u, centred at left 50%, top 70.5%, z 5.

**Drag handle:** a 34u ink circle centred at left 50%, top 76%, z 9, cursor grab. It holds two small white triangles pointing left and right (path M7.5 5.5 3 10l4.5 4.5zM12.5 5.5 17 10l-4.5 4.5z in a 20×20 viewBox, 56% size).

**Thumbnails** (left 48u, top 78%, gap 12u):
- Two 80u squares with radius 16u, background #E9E2D2, 3u border. The active one has a white border.
- Thumbnail 1 is a PNG rendered once from the 3D model at load: a 160 px off-screen renderer, background #EDE6D6, camera at (0, 1.1, 4.2) looking at the origin, the tin rotated (0.1, −1.5, 0) and scaled to 1.55 units high.
- Thumbnail 2 shows the swirl-cookie sprite at background-size 420% and position 3% 4% over #F0C98A.

**Review:** left 48u, top 88%, width 390u, DM Sans 16u, line-height 1.35. Text: "The perfect balance of buttery crisp and melt-in-your-mouth. These are next level!"

**Price:** "$18.99" in Sour Gummy 92u, line-height 1, centred at left 49.5%, top 85.5%.

**Quantity stepper:** centred at left 49.8%, top 94.2%. Three 46u ink circles with a 6u gap: "−", "2" and "+" in white DM Sans 700 20u.

**Arrows:** right 100u, top 75.5%, gap 12u. Two 66u circles:
- Left: 2u border rgba(255,255,255,.85), white left arrow.
- Right: filled white with an ink right arrow (stroke 2.2, round caps, 40% size).

**Size chips:** right 52u, top 84%, gap 8u. Three pills 44u tall, 18u padding, DM Sans 700 16u, 1.5u border rgba(255,255,255,.85), white text, with background, colour and border-colour transitions of .35s:
- "150g": white background, ink text.
- "300g": active, ink background, white text.
- "500g": outline only.

**CTA:** "Taste It" in Sour Gummy 26u. Ink pill 64u tall, 34u padding, right 80u, top 93% (translateY −50%), white text, no underline.

### Section 2 (id s2)

**Ribbon** (absolute, top −30u, full width, height 260u, z 4):
- SVG viewBox 1440×260 with preserveAspectRatio none.
- The band is the path M−260 70 C 120 30, 380 210, 760 190 S 1300 40, 1700 70, stroked #F4EFE4 at width 150 with no fill.
- On that path, a text element with dy 29 holds a textPath with the phrase "share anywhere with Butterly — " repeated five times, in Sour Gummy 900 82 px, fill #1A4FD6.

**Copy block** (absolute, left 56u, top 54%, translateY −50%, width 520u, z 7):
- h2 "Discover the / crunch in / every bite." in Sour Gummy 78u, line-height .95, margin-bottom 26u.
- Paragraph in DM Sans 19u, line-height 1.42, max-width 430u, margin-bottom 34u, white at 94%: "Golden, buttery and slow baked in small batches. Butterly cookies bring a little more joy to your day. Share them, gift them, or keep them all to yourself."
- Button "Discover": ink pill 58u tall, 32u padding, Sour Gummy 22u, white, scale 1.04 on hover over .5s cubic-bezier(.22,1,.36,1).

### Section 3 (id s3)

**Copy block:** left 56.5%, top 47%, width 600u.
- h2 "A crumb that / feels different".
- Paragraph: "Real butter, a pinch of sea salt and nothing artificial. Every ring, swirl and pretzel is piped by hand, then baked until the edges turn golden."
- Button "Find a Store".

**Wave** (absolute, bottom −150u, full width, height 300u, z 4, so it straddles the section 3 / section 4 boundary):
- SVG viewBox 1440×300 with preserveAspectRatio none.
- Path M−80 150 C 140 60, 330 40, 560 110 S 980 250, 1180 170 S 1420 40, 1540 80, stroked #F4EFE4 at width 130 with round caps and no fill.

### Section 4 (id s4)

**Copy block:** left 56u, top 55%, width 520u.
- h2 "Designed to / be seen. Not / just eaten.".
- Paragraph: "An embossed cobalt tin with gold trim that keeps every cookie crisp, then stays on the shelf long after the last crumb is gone."
- Button "Explore tin" (links back to the hero).

All in-page links scroll smoothly with Lenis scrollTo over 1.6 s.

## 7. The 3D tin (three.js 0.160.0, from jsDelivr through an import map)

**Renderer:**
- WebGLRenderer with antialias, alpha and powerPreference high-performance; pixel ratio min(devicePixelRatio, 2).
- SRGB output colour space, ACES Filmic tone mapping, exposure 1.15.

**Lighting:**
- Environment from PMREMGenerator.fromScene(new RoomEnvironment(), 0.04).
- Key DirectionalLight #ffffff at intensity 1.2 from (2, 3, 4).
- Rim DirectionalLight #9EC0FF at 0.9 from (−3, 1.5, −2).

**Camera:** PerspectiveCamera with fov 28 at (0, 0, 10), aspect equal to the viewport.

**Loading:** GLTFLoader with MeshoptDecoder.
- Centre the model on its bounding-box centre and record its height as modelH.
- Material: envMapIntensity 1.25, metalness factor 1, roughness factor 1 (the ORM map carries the real values).

**Hierarchy:**
- A "place" group handles screen position, scale, roll (rotation z) and pitch (rotation x).
- Inside it, a "spin" group is the turntable (rotation y).
- Inside that, the model.
- On load, spin.rotation.y = −1.5 so the label faces the viewer as it arrives.

**Clean wordmark label (decal over the model's garbled one):**
- Wait for the Kaushan Script font.
- Placement, all in the mesh's local space and found by ray-casting the model:

| Value | Vector |
|---|---|
| Label centre | (0.8797, 0.6389, 0.1653) |
| Outward normal | (0.975, 0.12, 0.16), normalised |
| Band up | (−0.19, 0.98, 0), normalised |

- Build an orthonormal basis: z is the normal; x = up × z; y = z × x.
- Create a DecalGeometry on the mesh at the world-space centre, oriented by that basis, sized (1.0, 0.42, 0.24) × the mesh's world scale.
- Keep only triangles whose summed vertex normals dot the projector z by more than 0.9.
- Replace every decal normal with normalize(z + x × lateral × 1.6), where lateral is the vertex's offset from the centre along x. This flattens the old relief lettering under the label.
- Texture: a 1024×400 canvas.
  - Fill with a vertical gradient from #F3EDE0 to #E9E1D0.
  - Write "Butterly" in Kaushan Script 170 px, #1A3FA8, centred at (512, 186), rotated −0.06 rad.
  - Draw a swash under it: a filled bezier from (250,300) via (420,262) and (640,256) to (800,262), back via (640,266) and (430,276) to (262,316).
  - Feather the alpha linearly over 50 px at the left and right edges and 34 px at the top and bottom.
- Material: MeshStandardMaterial, transparent, roughness .42, metalness 0, envMapIntensity 1.1, polygonOffset factor −4, depthWrite off. Add it as a child of the spin group.

**Screen-space poses.** x and y are the tin's centre as a fraction of the viewport, h is the tin's height as a fraction of viewport height, and roll and pitch are in degrees. They were measured from the reference reel.

| Anchor | Desktop x | y | h | roll | pitch | Small-screen x | y | h |
|---|---|---|---|---|---|---|---|---|
| Hero | .50 | .47 | .50 | 7 | 16 | .60 | .33 | .27 |
| Section 2 | .73 | .60 | .74 | 12 | 10 | .55 | .74 | .34 |
| Section 3 | .27 | .50 | .56 | −5 | −4 | .45 | .72 | .31 |
| Section 4 | .70 | .55 | .66 | 20 | −14 | .55 | .75 | .34 |

Small screens use the same roll and pitch. Positive pitch tips the top toward the camera (you see the cookies). Negative pitch shows the underside, as in the reference's last section.

**Scroll mapping, every frame:**
1. Read y from Lenis (or scrollY), and the offsetTop of each section.
2. Find segment i, where y lies between top[i] and top[i+1] (capped at the last segment).
3. Compute u = (y − top[i]) / (top[i+1] − top[i]), clamped to 0..1.
4. Compute k = easeInOutCubic(clamp((u − .04) / .68)). The tin finishes its move in the first ~70% of each scroll step, before the next section's text settles.
5. Interpolate every pose value between anchor i and i+1 by k.
6. Past section 4's top, subtract (y − top[3]) / innerHeight from y so the tin scrolls away with the page.
7. Damp the displayed pose toward the target with factor 1 − exp(−dt × 7.5).
8. Convert to world space:
   - visible height vh = 2 × tan(fov/2) × 10, and vw = vh × aspect
   - place.position = ((x − .5) × vw, −(y − .5) × vh, 0)
   - place.scale = h × vh / modelH
   - place.rotation = (pitch, 0, roll), converted to radians

Everything is scrubbed, so scrolling up plays it all in reverse.

**Turntable:**
- Target angular speed is 2π / 4 rad/s (one turn every 4 s). The reference reel turns once about every 2.5 s, but the reel is sped up.
- The speed eases toward the target with factor 1 − exp(−dt × 2.2).
- Arrow buttons add a ±π/2 nudge, applied with factor 1 − exp(−dt × 6).
- Dragging the handle: pointer capture; rotation.y += dx × 0.012, and the speed is set to dx × 0.012 × 60 so it coasts and then settles back to the auto-spin.
- dt is capped at 0.05 s.

## 8. Opening animation (once on load, after the GLB is ready; failsafe start after 6 s)

| Time (s) | Element | Motion |
|---|---|---|
| 0 → 0.48 | Hero section | opacity 0 → 1 and blur 24 px → 0, ease-out (Web Animations API, then the class is removed) |
| 0.30 → 1.05 | 3D tin | rises from 0.95 viewport heights below its hero pose to the pose, easeOutCubic, already spinning |
| 0.35 → 0.80 | Nav, vertical headline, thumbnails, review, arrows, size chips, CTA, ring, handle | opacity 0 → 1, .45 s ease-out |
| 0.70 → 1.25 | Four cookies | opacity 0 → 1 (.4 s) and scale .6 → 1 (.55 s cubic-bezier(.34,1.56,.64,1), a soft overshoot pop) |
| 1.15 → 1.65 | Price | slides up 40u and fades in, .5 s cubic-bezier(.22,1,.36,1) |
| 1.25 → 1.75 | Stepper | the same as the price, 0.1 s later |

## 9. Other motion and interactions

- **Ribbon marquee:** after fonts load, the length of one phrase = the text's computed length ÷ 5. Every frame, startOffset −= 70 px/s × dt, wrapped by that length, so the text flows along the curve endlessly.
- **Section text reveals:** the h2, paragraph and button of each section start at opacity 0, translateY 26u and blur 8 px. When 45% of the copy block is visible (IntersectionObserver, once), they transition to normal over 1 s cubic-bezier(.22,1,.36,1), with delays of 0, .12 and .24 s.
- **Smooth scroll:** Lenis 1.1.13 (jsDelivr UMD), duration 1.15, easing min(1, 1.001 − 2^(−10t)), smoothWheel on. Call lenis.raf(now) inside the page's own requestAnimationFrame loop (this Lenis version ignores autoRaf).
- **UI states:** stepper −/+ clamps the quantity between 1 and 9; size chips are single-select (the active one turns ink); thumbnails are single-select (the active one gets a white border); CTA and buttons scale 1.04 on hover.

## 10. Small-screen layout (below 820 px wide, or portrait aspect below 4/5; units in u of the 390×844 frame)

**Nav:** top 18u, height 36u, side padding 16u. Logo 24u. Pills 30u tall, 10u padding, 11.5u text, 5u gap. SHOP 30u tall, 10u padding, 10.5u text. Cart 30u; badge 17u, 9u text, offset −5u.

**Headline:** left 14u, bottom 38vh, 50u.

**Cookies:**

| Cookie | Left | Top | Size |
|---|---|---|---|
| c1 | 38% | 12.5% | 80u |
| c2 | 79% | 15% | 76u |
| c3 | 80% | 41% | 66u |
| c4 | 31% | 44% | 76u |

**Ring and handle:** ring at left 62%, top 50.5%, 250u × 56u; handle at left 62%, top 54%, 28u.

**Price and stepper:** price at left 60%, top 60.5%, 50u; stepper at left 60%, top 67%, discs 34u with 15u text.

**Bottom-left:** thumbnails at left 16u, top 74%, 50u squares with 11u radius and 8u gap; review at left 16u, top 82.5%, 175u wide, 12u text.

**Bottom-right:** arrows at right 16u, top 74%, 44u; chips at right 16u, top 82%, 30u tall, 10u padding, 11.5u text; CTA at right 16u, top 91.5%, 46u tall, 24u padding, 18u text.

**Ribbon and wave:** ribbon top −8u, height 80u, text 96 px in viewBox units; wave bottom −50u, height 100u.

**Section copy:** full width between 22u insets, no vertical centring. Top 110u (section 2), 120u (section 3), 140u (section 4). h2 44u, paragraph 14.5u, button 46u tall with 17u text. The tin sits in the lower half using the small-screen poses.

## 11. Reduced motion (prefers-reduced-motion: reduce)

- No Lenis.
- No intro: all UI and text visible immediately, with no transforms, filters or transitions.
- The tin does not spin and does not rise.
- The marquee is still.
- The tin still moves to each section's pose as you scroll.

## 12. Acceptance checklist

- The tin renders crisp at desktop, 768×1024 and 390×844, with the clean "Butterly" label and no streaky reflections.
- Load order: stage blur-in, tin rising while spinning, UI, cookie pop, price last.
- Scrolling glides the tin hero → large right → left → tilted right, and fully reverses on scroll up. The tin never covers section text (text sits above the canvas).
- The ribbon text flows continuously along its curve. The wave sits across the section 3 / section 4 boundary.
- Dragging the handle spins the tin; the arrows give quarter turns.
- No visible seams between sections; nothing overlaps or leaves the viewport on the three sizes.
- 60 fps on a normal laptop with the tab in front.

---

# Tidewell — "Tides in Motion" scroll story: full recreation prompt

Build a single-file, four-part scroll-story landing page for a fictional coastal motion studio called **Tidewell**. It is one `index.html` with inline CSS and vanilla JavaScript (no libraries, no build step). The page is a long scroll: a light hero whose headline assembles itself out of tiny pixel icons, a pinned stage where a fan of painterly coastal art cards scatters, piles up and re-fans into a rotating wheel under a "From shore to product" headline, a dawn-sky panel that grows from the centre with a floating cream instant camera that finally zooms into its own lens, and a black manifesto section that scrolls one huge line of text sideways while pastel stickers and 3D trinkets pop in. Everything below must be reproduced exactly: every string, colour, size, asset URL, timing, easing and scroll range.

## 1. Assets (use these exact URLs; do not re-host)

Every image is loaded through the Higgsfield image proxy: `https://images.higgs.ai/?default=1&output=webp&url=<URL-encoded source>&w=<width>&q=85`. In the table, "source" is the URL to encode into that template. All sources share the prefix `https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/`.

| Name | Source file (append to prefix) | Proxy width | What it is |
|---|---|---|---|
| Grid A | `hf_20261118_061436_77e1a13d-60a0-4746-bf7b-53b2365609f5.png` | 900 | 2×2 sheet, 1744×2336, four 3:4 card paintings: top-left lighthouse on dark rocks at a peach sunset; top-right peach scallop shell on lavender clouds; bottom-left blue harbour with white sailboats and a pastel town; bottom-right top-down beach, white surf on peach sand |
| Grid B | `hf_20261118_061435_8a1828bc-a149-44ea-80fd-c4c33eef7407.png` | 900 | 2×2 sheet: TL white lighthouse on rocks in a pink dawn sea; TR dark teal wave crashing with white foam; BL teal barrel wave with a tiny surfer silhouette; BR lavender-pink dawn sky over a flat sea |
| Grid C | `hf_20261118_061433_df51e37b-d8b8-40b1-9830-01ea6c20c83d.png` | 900 (300 for the chip) | 2×2 sheet: TL peach scallop shell on pale sand; TR white sailboat on a lavender sea at dawn; BL deep slate-blue open sea; BR pale blue shallows with foam lines on sand |
| Sky plate | `hf_20261118_061434_a222c9d2-715b-44b7-873f-0548d1624211.png` | 2400 | 2688×1152 dawn sky, blue-grey to peach clouds, no objects |
| Sky video | `hf_20261118_065029_a6ae2ebb-cd79-41fd-ae60-6b66fdda04ee.mp4` (use the CloudFront URL directly, not the proxy) | — | Kling 3.0 clip, 1280×720, 24 fps, 5.04 s, silent: the same sky as a fast cloud time-lapse that loops back to its first frame |
| Camera | `hf_20261118_061547_10365665-40d3-4390-944f-7bcb10dc6d4a.png` | 1400 | 2048×2048 transparent PNG, a cream retro instant camera seen 3/4 from the front (no branding) |
| Sticker sheet | `hf_20261118_061547_979f8673-f904-4102-90a0-6458bce33bc8.png` | 1200 (plane), 700 (stickers) | 2048×2048 transparent PNG with four 3D objects: TL pink-white spiral conch shell, TR pearly peach sphere, BL glossy peach-pink capsule, BR folded white paper plane |

**Sprite cropping (no local slicing).** Show part of a sheet by setting, for a crop box `[x0,y0,x1,y1]` in 0–1 image fractions with `dx=x1-x0`, `dy=y1-y0`: `background-size: (100/dx)% (100/dy)%` and `background-position: (x0/(1-dx))*100% (y0/(1-dy))*100%` (use 0% if dx or dy is 1). Crop boxes: paper plane `[.594,.613,.891,.816]`, conch shell `[.109,.121,.430,.422]`, pearl `[.625,.152,.863,.395]`, capsule `[.094,.656,.418,.793]`, camera `[.148,.141,.879,.809]` (camera element aspect ratio 1.094). A card shows one quadrant of a grid: `background-size:200% 200%`, position `0%/100%` horizontally for left/right cell and `0%/100%` vertically for top/bottom cell.

**Font:** Inter (variable, weights 100–900), latin subset, self-hosted woff2 from `https://fonts.gstatic.com/s/inter/v20/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa1ZL7.woff2`, `font-display:swap`. Fallback stack: `system-ui, -apple-system, "Segoe UI", sans-serif`. Body weight 500.

## 2. Colour tokens

| Token | Hex | Use |
|---|---|---|
| bg | `#F1ECEA` | page canvas (warm shell-pink off-white) |
| ink | `#1F2430` | headlines, nav current link, dark buttons, pixel-icon outlines |
| muted | `#938B90` | grey accent words, nav links |
| dark | `#12141B` | manifesto background, blackout |
| sky1 / sky2 | `#C0C9D9` / `#EFCEBE` | dawn sky palette |
| peach | `#DDAD95` | stickers, sun icon |
| lavender | `#B0AEC6` | stickers |
| harbour blue | `#7DA3BB` | pixel-icon fill |
| sand | `#EBC9AE` | sticker |
| rose | `#BF9FA5` | — |
| slate | `#4C6165` | — |
| ice | `#BAD9E6` | stickers |
| sub-line grey | `#5B5A62` | process sub-line |
| sky grey words | `#8D8893` | grey words on the sky |
| manifesto grey words | `#6E7180` | grey words on black |
| CTA hover | `#2E3546` | dark button hover |

## 3. Scaling system

All sizes are computed in JS on load and on resize, and written as CSS custom properties on `:root`.

- `W = innerWidth`, `H = innerHeight`. **Mobile layout** when `W < 820 && W < H*1.1` (portrait phones and portrait tablets); landscape phones use the desktop layout.
- `--u = min(W/1440, H/800)` px (design unit, used for the plane size).
- `--n` = nav/edge unit: mobile `min(1, W/560)`, desktop `clamp(W/1440, 0.62, 1.25)`.
- `--hfs` hero headline size: mobile `min(W*.12, H*.09)`, desktop `min(W*.074, H*.135)` (≈106 px at 1440×900).
- `--ic` pixel icon size = `hfs*.62`.
- `--pfs` process headline: mobile `min(W*.085, 40)`, desktop `min(W*.0335, H*.062)`.
- `--sfs` sky words: mobile `min(W*.09, 44)`, desktop `min(W*.042, H*.078)`.
- `--mfs` manifesto line: mobile `min(W*.11, H*.075)`, desktop `min(W*.05, H*.1)`.
- `--camw` camera width: mobile `min(W*.62, H*.34)`, desktop `min(W*.19, H*.36)`.
- Card width `cw` (px, set as `--cw` unitless on the cards container): mobile `min(W*.30, H*.2)`, desktop `min(W/1440, H/780)*218`. Card height = `cw*1.32`, radius `cw*.075`, centred on its transform point (margin −0.66cw / −0.5cw). Card shadow `0 cw*.03 cw*.09 rgba(31,36,48,.16)` plus `inset 0 0 0 1px rgba(255,255,255,.35)`.

## 4. Page structure (DOM in order)

1. **Fixed nav** (z 50, height `86n`, side padding `40n`, flex space-between, pointer-events only on children):
   - Logo (46n square SVG, viewBox 48, currentColor = ink): a filled circle at (24,12.5) r 8.5 (a "head"), a filled wave band path `M6 27c6-5 13-5 18 0s12 5 18 0v6c-6 5-13 5-18 0S12 28 6 33z`, and a stroked wave `M10 39c5-3.6 10-3.6 14 0s9 3.6 14 0` (stroke 4.2, round caps). Link to top, aria-label "Tidewell home".
   - Centre links, 15n, weight 400, tracking −0.005em, gap 28n, colour muted, current/hover ink: **Home**, **Our Team**, **Cases**, **Features**, **Pricing**, **Contact**. Hidden below 820 px. Home→top, Our Team/Cases→process, Features/Pricing→product, Contact→manifesto (anchor clicks jump to 20% / 74% of the story scroll, or to the manifesto top).
   - Dark pill button **View Collections** + 16n arrow icon (path `M3 8h10M9 4l4 4-4 4`, stroke 1.6): height 42n, padding 0 16n 0 20n, radius 12n, bg ink, text bg colour, 15n weight 500.
   - When scrolled past 98.5% of the story or into the manifesto, the body gets `dark-nav`: logo white, links `#8C8F9A`, current link white, button white with ink text.
2. **`<section id="story">`**, height **1600vh**, position relative. Contains:
   - **Hero** (`<header>`, absolute top 0, full width, 100vh, z 9, pointer-events none). It is its own section: it scrolls away 1:1 with the page while the stage below stays pinned. Inside:
     - Headline holder at top 41%, height 0, font `--hfs`, weight 560, tracking −0.035em, line-height 1, ink. Role heading level 1, aria-label "Tides in Motion". It contains the word row (centred, each character its own inline-block span, start hidden) and an icon layer (7 absolutely positioned pixel icons).
     - Paper plane element (62u square, sprite of the plane crop), hidden until it flies.
   - **Pinned stage** (`position:sticky; top:0; height:100vh/100svh; overflow:hidden; bg`), containing in z order:
     - Process block (z 4), top 20% (17% on mobile), centred, 16 px side padding: two-line headline at `--pfs`, weight 500, line-height 1.12, tracking −0.03em: line 1 "**From** shore [chip] **to** product", line 2 "built **through** real process" (bold words above = muted grey; the rest ink). Each word is an inline-block. The chip is 1.05em × 0.92em, radius .16em, vertical-align −.12em, margin 0 .14em, shadow `0 .06em .18em rgba(31,36,48,.18)`, showing Grid C's top-right cell (sailboat at dawn). Sub-line "Turning concepts into working digital products." at `pfs*.27`, weight 400, `#5B5A62`, margin-top `pfs*.42`. Dark pill **View All Collections** + arrow: height `pfs*.64`, font `pfs*.25`, padding 0 `.28pfs` 0 `.32pfs`, radius `.2pfs`, margin-top `.38pfs`.
     - Cards layer (z 2): 12 card divs.
     - Sky panel (z 6), full stage, initially hidden: the sky plate (inset −4%, cover), the sky video over it (left/top −4%, 108% size, object-fit cover, fades in to opacity .78 over 1.2 s once playing, playbackRate **0.6**, muted, looped, playsinline), the camera (centred at 50%/51%, width `--camw`, drop shadow `0 camw*.12 camw*.08 rgba(60,52,70,.22)`), top-left words "**Not just** visuals" at left 40n/top 104n, and bottom-right words "**Real** products **that** run" at right 40n/bottom 46n (mobile: 16 px insets, top 84 px / bottom 28 px). Sky words: `--sfs`, ink, grey words `#8D8893`, tracking −0.03em, each word an inline-block.
     - Blackout layer (z 8), colour dark, opacity 0.
3. **`<section id="manifesto">`**, height **950vh**, bg dark, with a sticky 100vh stage holding the horizontal track (absolute, left 0, top 50%, flex row, items centred, gap `mfs*.32`, nowrap, font `--mfs`, tracking −0.03em, white).

## 5. The 12 cards

Card art (index → grid cell): 0 B-BR (lavender dawn sea), 1 A-TR (shell on lavender), 2 A-BL (harbour), 3 A-BR (beach surf), 4 B-TL (pink lighthouse), 5 B-TR (crashing wave), 6 C-TR (sailboat), 7 C-TL (shell on sand), 8 B-BL (surfer barrel), 9 A-TL (sunset lighthouse), 10 C-BL (slate sea), 11 C-BR (shallows). Cards 0–5 are the hero fan; 6–11 join later.

Each card pose is `[x, y, rotation°, scale, opacity]` (x/y = card centre in stage px). Poses:

- **Card spacing (fan and wheel):** neighbouring cards always keep a visible gap. The angular step between cards is `step(R) = 2·asin(1.05·cw / (2R))`, so the chord between two card centres is 1.05 × the card width (a small, even gap of about 5% of a card).
- **Fan (hero, cards 0–5).** Desktop: `R = 1250*W/1440`, angle `θ = (i − 2.5) × step(R)`, centre `cx = W*.55`, `cy = H*.86 + R`; x = `cx + R*sinθ − W*.02`, y = `cy − R*cosθ`, rotation θ. Mobile: `R = W*1.35`, θ = `(i − 2.5) × step(R)`, `cx = W*.5`, `cy = H*.86 + R`, y gets `+cw*.2`. Cards 6–11 wait hidden at `(W*.5, H*1.4)`.
- **Scatter** (fractions of W, H, rotation): desktop 0 `(.08,.46,−20)`, 1 `(.20,.86,−12)`, 2 `(.80,.84,14)`, 3 `(.38,1.04,−8)`, 4 `(.92,.42,16)`, 5 `(.62,1.04,9)`; cards 6–11 stay invisible. Mobile cards 0–5: `(.06,.60,−20)`, `(.45,.66,12)`, `(.94,.60,16)`, `(.22,.93,−14)`, `(.72,.96,9)`, `(.5,1.3,0)`. On screens shorter than 500 px, scatter y values below .1 are lifted by .08. No card may cover the nav or the process text.
- **Pile:** x = `W*.5 + ((i%3)−1)*cw*.08`, y = `H*.62 + (((i*7)%5)−2)*cw*.04`, rotation `±(4 + i*1.3)°` (sign alternates by index), opacity 1.
- **Wheel/arc:** 12 slots; `slot = ((i + rot) mod 12) − 5.5`; angle = slot × step(R) (the same gap rule as the fan); `R = 900*W/1440` desktop or `W*1.2` mobile; centre `(W*.5, H*.82 + R)` desktop or `(W*.5, H*.76 + R)` mobile; x = `cx + R*sin`, y = `cy − R*cos`, rotation = angle; visible only when |angle| < 62°. `rot` = −3 × (wheel progress) so the cards travel right-to-left along the arc.

**Per-card inertia:** after computing the target pose for the current scroll, each card's displayed pose moves toward it by `k = 1 − (1 − w)^(dt/16.67)` per frame with `w = .055 + (i%4)*.008` (so cards arrive one after another, softly). At scroll progress ≈ 0 the pose is applied directly (no lag during the load animation).

## 6. Load sequence (time-based, t in seconds from page load)

| t | What happens |
|---|---|
| 0.15–0.35 | Logo fades in (ease-out cubic) |
| 0.20 + i×0.03 → 0.42 + i×0.03 | Each nav link fades in and rises 6 px, left to right |
| 0.23–0.42 | "View Collections" button wipes open from its right edge (clip-path inset from the left, round 12n), ease-out cubic |
| 0.33–1.27 | Paper plane flies a Catmull-Rom path through (t, x% of W, y% of H): (.33, −3, 73), (.45, 4, 71), (.60, 13, 65), (.70, 22, 55), (.80, 31, 44), (.87, 32.5, 47.5), (.93, 26, 48), (1.00, 21.5, 45), (1.07, 22.5, 51.5), (1.15, 27, 52) — a climb, a small loop back — and lands at 1.27 s on the first icon slot of the headline row. Its rotation follows the direction of travel + 18°. 1.27–1.33: shrinks to 0.6 and fades out as the first pixel icon (a plane) takes its place |
| 0.53, 0.60, 0.63, 0.70, 0.80, 0.86 | Hero cards rise from below the screen (start y = H + cw*1.2, start rotation +8°) in the order card 5, 2, 0, 1, 3, 4; each takes 0.7 s with a soft back-out (overshoot 1.15) |
| 1.27 + (0.03 + j×0.07) | Pixel icons 2–7 pop in to the right of the plane icon (scale back-out over 0.32 s, fade 0.12 s). The row of 7 icons is centred on the headline line |
| 1.9 → ≈5.2 | **Icon-to-letter morph.** Every 0.22 s one more character of "Tides in Motion" appears (15 characters incl. spaces). The leftmost icon to be consumed squashes into a dark stroke (scaleY 1→.16, scaleX 1→1.25, rotate 0→−28° over the first 45% of the step, then rotates a further −62° and fades; brightness 1→0 so it reads as an ink stroke). The new letter wipes in left-to-right with clip-path over 32–90% of its step. The number of icons left is `ceil(7 × lettersLeft / 13)`. Letters and remaining icons stay as one centred group, sliding with a cubic-bezier(.25,.75,.2,1) glide every step, so the finished word ends perfectly centred. When the word completes, all icons are gone |

**Pixel icons** (9×9 SVGs, `shape-rendering:crispEdges`, each cell a 1.02 rect). Palette: k ink `#1F2430`, b harbour `#7DA3BB`, w white, p peach `#DDAD95`. Order: paper plane, scallop shell, sailboat, lighthouse, fish, wave, sun. Rows (top to bottom, `.` = empty):
- plane: `........k` `......kkb` `....kkwkb` `..kkwwkb.` `kkwwwkbb.` `..kkkbb..` `....kb...` `....k....` `.........`
- shell: `...kkk...` `..kbwbk..` `.kbwbwbk.` `kbwbwbwbk` `kwbwbwbwk` `.kbwbwbk.` `..kbbbk..` `...kkk...` `.........`
- boat: `....k....` `....kb...` `....kbb..` `...wkbbb.` `..wwkbbb.` `....k....` `kkkkkkkkk` `.kpppppk.` `..kkkkk..`
- lighthouse: `...kkk...` `..kbbbk..` `...kwk...` `...kbk...` `...kwk...` `...kbk...` `..kwwwk..` `..kbbbk..` `.kkkkkkk.`
- fish: `.........` `...kkk..k` `..kbbbkkk` `.kbwbbbbk` `kbbbbbkkk` `.kbbbbk.k` `..kkkk...` `.........` `.........`
- wave: `.........` `...kkk...` `..kbbbk..` `.kbwwbbk.` `kbw..kbbk` `kb....kbk` `bbbbbbbbb` `kkkkkkkkk` `.........`
- sun: `....p....` `.p..k..p.` `...kpk...` `..kpppk..` `pkpppppkp` `..kpppk..` `...kpk...` `.p..k..p.` `....p....`

Icon gap = 0.2 × icon size; gap between the last letter and the first icon = 1.6 × that.

## 7. Scroll choreography

**Smooth scrolling (desktop, fine pointer only):** wheel events are intercepted; the target scroll moves by `deltaY × 0.75` (×32 for line-mode deltas) and the page jumps there natively, while a smoothed value `sy` chases it with `sy += (ty − sy) × (1 − (1 − .06)^(dt/16.67))` (frame-rate independent, ≈0.8 s glide). If no wheel event for 250 ms, the target re-syncs to the real scroll position (keyboard, scrollbar, anchors). Touch devices use native scrolling.

Story progress `p = clamp((sy − story.top) / (story.height − H), 0, 1)`. Phases (eInOut = cubic in-out, eGlide = cubic-bezier(.25,.75,.2,1)):

| p range | Motion |
|---|---|
| 0 → ~0.06 | The hero section scrolls away 1:1. The headline fades from opacity 1 to 0 as its top moves from `navHeight + 1.9×fontSize` down to `navHeight + 0.55×fontSize`, so it disappears before it reaches the nav |
| .004 → .085 | Cards blend from fan to scatter (eInOut) |
| .05 → .075 | The process block fades in (opacity follows p). Below .05 it is hidden and its word reveal resets, so scrolling back up never overlaps the hero headline |
| > .078 | Process words reveal once (time-based): word i fades in, rises from .35em and un-blurs from 6 px over 0.55 s, starting at i×0.11 s (ease-out cubic). Sub-line 0.7–1.2 s, button 0.85–1.35 s (fade + 8 px rise) |
| .21 → .31 | All cards gather into the centre pile (eInOut); cards 8–11 fade in during this |
| .31 → .41 | Pile fans out into the wheel along the bottom (eGlide) |
| .41 → .57 | The wheel turns 3 slots, cards travelling right-to-left (eInOut) |
| .57 → .62 | Hold: the wheel rests |
| .62 → .74 | **Gated:** the sky panel may only start once the wheel has finished turning AND every card has settled (each card within 3 px / 1° of its target pose). Until then its progress target is 0; once allowed, its displayed progress chases the scroll value with the same frame-rate-independent glide (weight .09 per frame). So on a fast scroll the camera and sky wait for the card marquee to finish, then catch up smoothly. The sky panel grows from a small rounded window (desktop 17% × 20% of the stage, centred 12% above the middle; mobile 42% × 16%, 6% above) to full bleed using clip-path inset with corner radius 14 px → 0 (eInOut). The plate and video scale 1.18 → 1. The camera scales .5 → 1 with the panel. The video plays only while the panel is visible |
| when the panel is full | Sky words reveal (time-based): "Not", "just", "visuals" at 0, .12, .24 s; "Real", "products", "that", "run" at .45, .57, .69, .81 s; each 0.6 s fade + .3em rise + 6 px blur-out |
| .74 → .88 | Camera yaws from −10° to +10° (perspective 900 px) and bobs ±6n px on a 1.6 rad/s sine |
| .88 → .97 | Camera zooms into its lens: `q = ((p − .88)/.09)^1.6`, multiplied by the sky panel's own progress gate (0 until the panel is ≥ 90% grown, 1 when full), scale `1 + q²×28`, transform-origin 54% 31% (the lens). Blackout fades in over q .45 → .85. The nav switches to its dark style at p > .985 |

**Manifesto** (progress `mp` over its 950vh): the track translates from x = `W*.06` (mobile `W*.08`) to `−(trackWidth − W*.9)`, vertically centred. An item reveals once when its left edge passes `W*.86` (mobile `.92`), and only after the section is within 20% of the viewport:
- Words: each character starts at opacity 0, translateY .55em, rotate 14° (origin bottom-left) and drops into place over 0.5 s with a 35 ms stagger (ease-out cubic).
- Stickers and objects: 120 ms delay, then scale 0 → 1 with a back-out (1.15) over 0.5 s, rotating from −14° to their resting angle.

Track contents, in order:
1. Intro block (font .72em, two rows, gap .26em): row 1 "**Designing** motion", row 2 "that moves **people.**" (bold = grey `#6E7180`). Three small labels (font .24em of the line, padding .3em .6em, radius .16em, ink text, shadow `0 .12em .3em rgba(0,0,0,.35)`): "motion studio" `#EFCEBE` at top −.95em/left 0, rotated −6°; "since the tide turned" `#EBC9AE` at top −1.1em/left 3.4em, −4°; "coast to coast" `#BAD9E6` at bottom −1em/left .6em, +4°.
2. Conch shell object, 1.25em wide, −12°.
3. "**Crafting**".
4. A vertical stack: label "tidal" `#DDAD95` (−8°, with a small ink dot at its top-right corner) over the small label "and immersive" `#B0AEC6` (+6°).
5. "**animation**" "experiences."
6. Sparkle (0.34em four-point star, path `M10 0c.8 5.6 3.6 8.6 10 10-6.4 1.4-9.2 4.4-10 10-.8-5.6-3.6-8.6-10-10 6.4-1.4 9.2-4.4 10-10z`, colour `#F4E3D3`), pearl .8em.
7. "The" "ocean" "**–**" "**is**" "**a**".
8. Label "tidal" `#EFCEBE` (−8°), conch 1.05em (+10°), pearl .5em, sparkle, label "coastal" `#B0AEC6` (+3°).
9. "**and**" "**a**", label "drift" `#BAD9E6` (−10°), capsule 1.05em (−8°).
10. "atelier" "that" "brings" "brands," "stories," "**and**" "experiences" "**to**" "**life**" "**through**" "art," "design," "**and**" "technology." then a 30vw spacer.

Big labels: font .42em of the line, padding .28em .62em .3em, radius .16em. (Bold words in this list are grey `#6E7180`; the rest white.)

## 8. Mobile and reduced motion

- Below the mobile breakpoint the nav links hide (logo + button remain), and the alternative fan, scatter, wheel, sky-window and font sizes above apply. Check at 375×812, 320×568, 812×375, 568×320 and 768×1024: no horizontal scroll, nothing cut off, every control visible.
- `prefers-reduced-motion: reduce`: the intro jumps to its end state (full headline, cards in the fan), the sky video is not loaded, card inertia and wheel smoothing are off, and the story/manifesto sections drop their tall heights (sticky stages become normal blocks).

## 9. Acceptance checklist

- The hero headline builds from 7 coastal pixel icons into "Tides in Motion" and is fully formed at about 5.2 s; the paper plane's flight ends exactly on the first icon.
- The hero scrolls away as its own section; its headline is gone before it reaches the nav, and scrolling back up never shows it on top of the process text.
- Cards: fan → scatter (clear of nav and text) → pile → wheel → wheel turns right-to-left, all gliding softly with staggered inertia.
- The sky grows from a rounded centre window; the Kling clouds drift at 0.6× under a soft veil; the camera yaws, then zooms into its lens to black.
- The manifesto letters drop in and the stickers pop with a spring as the line scrolls sideways.
- All assets load from the URLs above, and only Inter is used.

---

# Prompt: Reelmark hero

Build a single-file, one-screen **landing hero for a short-form video creator marketplace**, **Reelmark** ("Captivate Crowds with Snackable Reels"). Use plain HTML, CSS and vanilla JS, with no framework and no build step. The look is soft mint studio: a warm off-white page `#F5F8EF`, deep forest-green accents `#08482D`, a mint badge `#DAE7C7`, a big bold black headline, and an arched row of seven tall video cards playing bright sage-green product clips, with hand-drawn green notes and arrows.

## Frame

- **Frame:** one **1440×1080** frame, contained and centred: `--u = min(100vw/1440, 100vh/1080)`. Every element is placed in frame units.

## Type

- **Headline:** **Inter Tight 700**, 88u on a 92u line, tracking −0.035em (−0.022em on line 2), ink `#101410`.
- **UI:** **Inter** 400/500. The subline is `#5E5E61`.
- **Notes:** **Caveat 600** for the hand-drawn notes, in forest green.

## Layout (1440×1080)

- **Top bar:**
  - **Logo:** a green leaf mark with "Reelmark", at (37, 36).
  - **Nav:** Brands · Creators · Pricing · Use Cases · Contact, Inter 16.4u, starting at x = 505 with a 31u gap.
  - **Buttons:** a white "Log in" pill, 92×40 at (1211, 29), and a forest-green "Sign up" pill, 97×40 at (1304, 29).
- **Badge:** a mint pill, 292×37 at (575, 115): "Trusted by 120,000+ indie makers", Inter 500 16.6u in green.
- **Headline:** centred, top 176: **"Captivate Crowds / with Snackable Reels"**.
- **Subline:** centred, top 394, 20.8u / 32u, three lines: "Grow your brand with short, snappy product clips by / our handpicked video makers. Our crew is ready to / lift your next launch higher."
- **Notes:**
  - a "//" doodle at (263, 377)
  - a handwritten "Be seen / with clips" rotated 16° at (1212, 310), with a long curving arrow down to the cards
  - "Zero cost" rotated 24° at (521, 937), with a small arrow pointing to the button
  - the doodle strokes draw themselves in
  - the "Be seen" arrow starts **below** the note (it never crosses the words) and curls down to the cards
- **Card row: a curved video carousel.** Ten tall cards scroll continuously **right → left** (about 50u per second, looping seamlessly). The row is draggable with the pointer or touch: it follows the drag 1:1, coasts with momentum after release (velocity decays about 95% per second), then the slow auto-scroll carries on. The cursor is grab / grabbing.
  - **Curve:** each card's geometry comes from its x position relative to the centre, like the inside of a cylinder.
    - Normalised distance d = |x − 720| / 706.
    - Width = (170 + 48·d²)u. Cards sit on an even 196u pitch, then each centre is pushed outward: x = 720 + t·(1 + 0.083·(t/706)²), where t is the unpushed offset from the centre. This keeps about a 26u gap even at the edges.
    - Each vertical edge's height = (280 + 92·q^2.6)u, where q is that edge's own normalised distance.
    - The vertical centre sits at (687 − 12·d²)u.
  - **Result:** centre cards are upright 170×280 rectangles, and cards near the screen edges grow to about 370u tall with their outer edge taller than the inner edge.
  - **Drawing:** each card is a rounded quad (`clip-path: path()`, 15u corners) recomputed every frame.
  - **Details:** no drop shadow, a small frosted round play icon at each card's bottom-left, and cards clipped by the frame edges.
- **Button:** a forest-green "Make a Reel" pill (172×58) inside a dashed green outline ring (190×74) at (626, 901).

## Card media (one video for all ten)

- **Grid:** all card clips live in ONE 16:9 **5×2 grid** (10 tiles of 384×540, edge to edge):
  - **Still poster:** `https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/b7ebb74a-8c8a-4f7e-8f80-55e2d74ecd05.webp`
  - **Loop:** `https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/04fd3d5f-99d7-476e-98a4-46c08518ffb3.mp4` (1280×720, 5s, muted, loops)
- **Tiles** (row-major) are the sneaker, skincare splash, latte pour, headphones, plant shop, florist bouquet, pottery wheel, serum splash, latte top-down and headphones on a stand. Each tile animates on its own.
- **Each card:** shows its own tile, cover-fitted. Inside the clipped card, place a `<video>` and a poster layer sized 5 × tile width by 2 × tile height, offset to that tile, where the tile height is max(card height, card width / 0.7111).
- **Sync:** every card uses the same src, so it downloads once. Keep all ten on the same timestamp, and fade each in when its first frame is ready.
- **Clock:** drive the carousel from a long-running Web Animations clock (`document.documentElement.animate(…, {duration: 1e9})`) so the scroll is time-based.

## Motion (UI)

- **Entrance:** a one-time Web Animations sequence.
  - The nav drops in, the badge pops, each headline line rises out of a blur, then the subline.
  - The card row rises in, the button scales in, the doodle strokes draw, and the notes fade in.
- **Reduced motion:** no entrance and no video.

## Phones (≤ 820px)

- **Top:** the logo and a Sign up pill.
- **Copy:** stacked and centred: the badge, the headline (clamp 38–56px) and the subline.
- **Cards:** the same auto-scrolling, draggable curved carousel, scaled to the screen width (640-unit scale), in a 250px-tall band.
- **Bottom:** the button and the "Zero cost" note.

## Acceptance check (1440×1080)

- The headline sits centred above the arched card row, matching the coordinates above.
- The card row keeps drifting left and can be flung by dragging.
- Each card plays a different clip in motion, and the edge cards are taller and lean like the inside of a cylinder.
- **Content:** no real brand logos.

---

# FOLIO ROOM: interactive 3D book-orbit hero for a digital design-book library

Build a single-file, fully responsive, **highly interactive hero** for an invented digital library of design books, **"Folio Room"**.

The page is one 100vh screen on warm paper (#f4f1ea). Its parts:

- **Top bar:**
  - centred stacked wordmark;
  - a pill search bar;
  - the counter "2,400 books · 186 curators" on the left;
  - a "My Shelf" pill on the right.
- **Centre:**
  - the headline "One Shelf for / Every [mini book] Curious Mind.";
  - a grey subline;
  - a black "View Collections" pill;
  - four category chips.
- **Twelve CSS-3D hardcover books.** Each has a real cover, spine, page edges and back.
  - They orbit around the headline on an evenly spaced rounded-rectangle ring.
  - They tilt with the cursor.
  - They can be dragged and thrown, and they spring back.
  - They open in a focus view, filter with search and categories, and morph into a grid.

All motion is spring physics in one requestAnimationFrame loop. Match every detail below.

## 1. Global

- **Fonts** (Google Fonts):
  - **Inter Tight** 500/600/700 for the headline, wordmark and titles;
  - **Inter** 400/500/600 for UI.
- **Tokens:**
  - `--paper: #f4f1ea`
  - `--ink: #141414`
  - `--mute: #86827a`
  - `--line: rgba(20,20,20,.1)`
  - `--spring: cubic-bezier(.34,1.56,.64,1)`
  - `--out: cubic-bezier(.16,1,.3,1)`
- **Stage:** `html, body { height: 100%; overflow: hidden }`.
- **Paper grain:** a fixed `body::before` holding an SVG feTurbulence noise (baseFrequency .9, warm brown tint, alpha .22) at opacity .35 with `mix-blend-mode: multiply`.
- **Book stage:** `#stage`, fixed, full-screen, with `perspective: 1900px` and `touch-action: none`.

## 2. Assets (exactly these URLs)

Every cover is a Higgsfield PNG with a **transparent background**: the cover's colour must be painted behind it with CSS `background-color`. Load the covers through:

`https://images.higgs.ai/?default=1&output=webp&url=<encodeURIComponent(png)>&w=900&q=85`

Use `w=900` for books, 300 for the fly animation, 200 for shelf thumbnails, 160 for the mini book and 120 for search thumbnails.

The PNG base is:

`https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_<id>.png`

Twelve books, in order. Each line gives id, then title, author, category, pages, year and score, then the cover / spine / endpaper colours, then the note.

1. `20261121_033327_214ed3f3-b77e-440f-aba1-a8f6bfef39e1`
   - **GRID**, Ines Vahl, Layout, 248 pages, 2023, 4.9
   - Colours: #ecebe6 / #cfccc4 / #1a1a1a
   - Note: "The modular grid explained without dogma: 60 real layouts rebuilt column by column, from timetables to museum walls."
2. `20261121_033326_84bf819c-5088-4118-894d-254c41530560`
   - **LOUD**, Marco Teller, Posters, 192 pages, 2024, 4.7
   - Colours: #f26b1d / #c9520f / #141414
   - Note: "Posters that refuse to whisper. A field guide to scale, contrast and the courage to crop."
3. `20261121_033326_08a6f155-e502-4d1d-95a6-60b7769e8b67`
   - **Rules of Marks**, Juno Okafor, Branding, 212 pages, 2024, 4.8
   - Colours: #efe6d4 / #1f4fd6 / #f26b1d
   - Note: "How a circle becomes a company. Logos, symbols and the quiet grammar that makes a mark feel inevitable."
4. `20261121_033326_c5a053e3-7715-4568-9125-10dbe94553a2`
   - **Shaping Identity**, Elena Marsh, Branding, 304 pages, 2022, 4.9
   - Colours: #1f4a3a / #163629 / #efe6d4
   - Note: "Identity systems as places people want to belong to — with case files from twelve studios."
5. `20261121_033326_55f0fe07-e4ee-4593-9f95-048d16d00ff6`
   - **Make it Matter**, Theo Brandt, Typography, 176 pages, 2025, 4.6
   - Colours: #c9b8ee / #a995d8 / #f7d23e
   - Note: "Short essays on type that does a job: signage, protest, packaging and the kindness of legibility."
6. `20261121_033326_6b08a110-3b3e-4ec5-bc4b-c74529c150d5`
   - **Type Weather**, Ada Kowal, Typography, 228 pages, 2024, 4.8
   - Colours: #1d4fd6 / #153ba3 / #f4f1ea
   - Note: "Why some letters feel cold and others warm. A mood atlas of 400 typefaces, sorted by climate."
7. `20261121_033327_682c9cb0-53ec-4295-be49-f580b5c227df`
   - **Small Ideas, Big Change**, Rui Sato, Posters, 160 pages, 2023, 4.5
   - Colours: #f0491f / #c23612 / #141414
   - Note: "One idea per page. A pocket manifesto for designers who want to move people, not pixels."
8. `20261121_033326_a0acd858-b948-4dfc-ab4e-1c231920b1d3`
   - **Quiet Systems**, Noor Haddad, Layout, 196 pages, 2022, 4.7
   - Colours: #b9b7b2 / #8f8d88 / #141414
   - Note: "Restraint as a method. Whitespace, rhythm and the systems behind calm interfaces and books."
9. `20261121_033349_28c091d1-780b-4588-a455-5005f6e8cf61`
   - **Colour Is a Verb**, Lena Fosse, Posters, 184 pages, 2025, 4.6
   - Colours: #ec3d8c / #bf2a6c / #ffe066
   - Note: "Colour as action: 120 palettes that change how a room, a page or a brand behaves."
10. `20261121_033349_daee32f0-2cba-4282-9a73-3a9867931dba`
    - **Letters in Motion**, Kai Mendez, Typography, 220 pages, 2025, 4.8
    - Colours: #121212 / #000000 / #d7ff3a
    - Note: "The kinetic type handbook: timing, easing and how to make words move without losing their meaning."
11. `20261121_033349_da8b7941-c1f0-47e8-b671-f0e1c4059711`
    - **The Honest Page**, Clara Weiss, Layout, 264 pages, 2021, 4.9
    - Colours: #f4f0e6 / #d8d2c3 / #d62b20
    - Note: "Editorial layout without tricks — hierarchy, measure and the respect a reader deserves."
12. `20261121_033348_9e021045-5de0-46f4-bc5d-c9dda64062c3`
    - **Signal & Noise**, Omar Reyes, Branding, 236 pages, 2024, 4.7
    - Colours: #f5e72d / #d6c61b / #141414
    - Note: "Branding in a crowded world: how distinct brands cut through without shouting louder."

Base tilts per book (degrees): -16, 12, -8, 15, -13, 9, -18, 11, -6, 17, -12, 7. Each book also gets `seed = sin(i×91.7)×.5 + .5`.

## 3. The 3D hardcover (pure CSS 3D)

- **Sizes:**
  - book width `BW = clamp(130px, 12.8vw, 230px)`; on phones `min(30vw, 140px)`;
  - height `BH = BW × 1.327`;
  - depth `D = BW × .085`.
- **Wrapper:** each book is `.book > .b3d` with `transform-style: preserve-3d`, and every face is centred with negative margins.
- **Faces:**
  - **front:** `translateZ(D/2) rotateY(var(--open) × -158deg)`, `transform-origin: left`, radius 2px 5px 5px 2px.
    - It contains `.cv`: the cover colour plus the img, with a hinge crease (a 1.6% wide gradient strip at 3.2% from the left).
    - Over that sits a moving specular sheen: a 115° white gradient, soft-light blend, translated by `--gx` from the tilt.
    - Its reverse face, `.inside`, shows the endpaper colour.
  - **page1:** the first page, `translateZ(D/2 - 1.5px)`, #fbf8f1, with an inner gutter shadow. It holds the category label, title, note, author and year, sized relative to `--w`.
  - **back:** `rotateY(180deg)`, in the spine colour.
  - **spine:** `rotateY(-90deg) translateZ(W/2)`, spine colour with a highlight gradient.
  - **fore-edge, top and bottom:** cream page stripes made with 1px/2px `repeating-linear-gradient`.
- **Shadow:** a separate blurred floor shadow per book (rgba(58,44,28,.34), blur 16px). It moves further away and fades as the book lifts in z.

## 4. Physics and layouts

**State.** Every book holds a spring state `p` and velocity `v` for x, y, z, rx, ry, rz, s, o and open.

- Stiffness: x/y 120, z 140, rx/ry 160, rz 120, s 170, o 90, open 110.
- Damping: 17 / 20 / 18 / 15 / 21 / 19 / 20.
- Integrate with 4 substeps per frame (dt capped at .033).
- Transform: `translate3d(x - BW/2, y - BH/2, z) rotateZ(rz) rotateX(rx) rotateY(ry) scale(s)`.
- z-index is sorted by depth.

**Orbit (default):**

- **Ring path.** A superellipse with exponent .5 per axis (a rounded rectangle) and radii .42W × .43H around (W/2, .53H). It is sampled at 720 points and **parameterised by arc length**, so the 12 books are evenly spaced. Each book's position is `phase/2π + k/n`.
- **Rotation.** `phase` drifts at .035 rad/s. The wheel adds to `phaseV` (`delta × .00009`), dragging empty space spins it, and `phaseV` decays at .93 per frame.
- **Top clearance.** Books crossing the top centre (`|x| < .2W`) rise by up to `.17H + .35BH` and shrink 25%, so the logo and search stay clear.
- **Parallax:** `x += (mx-.5)×-38×depth` and `y += (my-.5)×-26×depth`, with `depth = .6 + seed×.8`. Add a bob of `sin(t×.7 + i×1.7)×5px` and a sway on rz.
- **Tilt:** `rx = (my-.5)×-16`, `ry = (mx-.5)×22`.
- **Cursor repel:** inside 1.25×BW, push away by up to .35×BW.
- **Hover:**
  - z 70, scale 1.07, rz straightens by 55%;
  - the cover cracks open (`open` .06);
  - a black pill tooltip with title and author follows the cursor.

**Intro.** Books start at the headline (scale .15, opacity 0) and are released one by one, staggered .25 s + i×.07 s, so they burst out.

**Grid.** "View Collections", or the Orbit/Grid switch at bottom right, changes layout:

- The headline block moves up 21vh and scales to .56.
- Active books form a centred grid: 6 columns (3 on mobile), scale `min(.78, .24H/BH)`, centred at .66H, with slight parallax.
- Each switch kicks every book's velocity (rz and z) so the layouts morph with energy.
- The CTA label toggles to "Back to Orbit".

**Filtering:**

- Search matches title, author or category; it is accent-insensitive.
- Chips filter by category and toggle.
- Inactive books fall below the screen (y = H + 1.2BH), rotating and fading.
- Active books re-space themselves around the ring.

**Drag to throw:**

- On pointerdown a book follows the pointer exactly, at z 110 and scale 1.1, tilting with velocity (`rz = tilt + vx×2.2`, `ry = vx×3`, `rx = -vy×3`).
- On release, its velocity is the pointer velocity ×60, so it flies and springs back home. A toast says one of "Nice throw." / "It always comes back." / "Gravity: optional.".
- A click without movement (under 6 px) opens the book.

## 5. Focus (open a book)

- `body.focus` fades the hero copy.
- **The chosen book:**
  - moves to `x = max(BW×s×1.5 + 30, .53W - BW×s/2 - 24)`, `y = .5H`;
  - scale `min(1.6, .56H/BH)`;
  - z 120, rz 0, ry -12 plus slight parallax.
  - After 650 ms the cover swings open to `--open .92`, showing the endpaper and the first page.
- **Other books** fly outward along their angle from the centre (×.62W / .62H) and fade out.
- **Side panel** at left 57%, fading up with staggered children:
  - category and year in uppercase;
  - the title in Inter Tight 600, clamp(34px, 4vw, 62px);
  - "by Author";
  - a meta row between hairlines: pages, edition, curator score;
  - the note;
  - buttons: black "Read sample" (toggles the cover between open and almost closed) and outlined "Add to shelf".
- **Controls:** a round black close button at top left, ← → buttons at the bottom centre, and keyboard arrows. Esc or clicking the background closes.
- **Add to shelf:**
  - a cover clone flies along an arc into the My Shelf counter (900 ms, rotating and scaling to .08);
  - the counter bumps;
  - the button turns green: "On your shelf ✓".
- **The My Shelf pill** opens a drop-down of saved mini covers; clicking one opens that book.

## 6. Hero copy

- **Wordmark:** "Folio / Room", stacked, Inter Tight 700 at 25px, line-height .86, letter-spacing -.04em.
- **Search:**
  - a 340px pill at `rgba(251,250,246,.86)` with backdrop blur, a search icon, the placeholder "Search 2,400 design books" and a `/` kbd;
  - a results drop-down with cover thumbnails, the match highlighted in `#ffe066`, arrow-key selection, Enter to open, and the empty state "No books match…";
  - the `/` key focuses it.
- **Headline:** Inter Tight 500, clamp(40px, 5.6vw, 92px), letter-spacing -.045em, line-height 1.02. The two lines rise in from masks.
- **Mini book:** an inline 3D book (.62em × .84em, rotated -9°) between "Every" and "Curious".
  - It flips on rotateY every 2.6 s to the next cover.
  - Hover scales it to 1.12.
  - Clicking it shuffles the ring, randomising tilts and kicking velocities, with the toast "Shelf shuffled".
- **Subline:** "A digital library of design books for curious creatives.", #86827a.
- **CTA:** a black 46px pill "View Collections" with an arrow that rotates -45° on hover.
- **Chips:** "Typography 3", "Branding 3", "Posters 3", "Layout 3"; the active chip turns black.
- **Corners:** the counter at top left, hints at bottom left ("Drag to throw · Scroll to spin · Click to open"), and the Orbit/Grid segmented switch at bottom right.
- **Toast:** a centred black pill at the bottom.

## 7. Responsive (<760px)

- Hide the counter and hints.
- The headline is 10.2vw.
- Book width is `min(30vw, 140px)`, and the ring radii are .5W × .42H.
- **Focus:** the book sits at top centre (`.34H`), and the panel moves to the bottom without the note.
- The grid uses 3 columns.
- The layout switch is centred at the bottom.
