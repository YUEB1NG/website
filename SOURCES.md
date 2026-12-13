# Reference and port notes

## Aurora Christmas tree, 13 December 2026

The site owner's supplied standalone tree has been adapted for on-demand display.
Its embedded graphics library and original notices are retained. The soundtrack
and playback controls are excluded. See the [Three.js MIT license](public/licenses/three.txt).

The tree's lower glass element reuses the site's prism and starfield equations
from `src/prism.ts` and `src/scene.ts`. It refracts the current scene after bloom.

## Miniature landscapes and printed footballs, 13 December 2026

The miniature landscapes use [Three.js](https://github.com/mrdoob/three.js) (MIT) with the existing Earth and planet maps. [Tinyplanet](https://github.com/lasseastrup/Tinyplanet), [Small World](https://github.com/paulrobello/small-world) and [soccerballs](https://github.com/johnprovazek/soccerballs) informed the technical study. The new surface details, lighting and models are built in this project. Nine 1024 × 512 WebP derivatives use the same map credits as their original JPEG counterparts. The larger JPEGs remain available for fallback. Earth retains its existing four layers.

Football artwork was drawn from references in the [FIFA catalogue](https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/articles/ball-balls-history), [adidas ball history](https://www.adidas.com/us/blog/the-complete-history-of-adidas-world-cup-match-balls), the [Brazuca design sheet](https://preview.thenewsmarket.com/Previews/ADID/DocumentAssets/310378_v2.pdf) and [World Cup Balls archive](https://www.worldcupballs.info/balls/). The project ships custom panel artwork. The photographs used for comparison stay out of the distribution. Some early designs, including 1938 and 1966, use display or retail markings for identification. Fine lettering, emblems, seams and finishes are illustrative. The designs and marks belong to their respective rights holders. This project has no official affiliation.

`scripts/cup-print` projects the drawings onto the modern panel meshes. To rebuild the six colour maps, use `node scripts/cup-print/bake.mjs` with Playwright, a Chromium browser and esbuild available. The normal build uses the six checked-in WebP files under `public/ball-prints`. The site paints the 1930–2002 editions locally at runtime.

## Miniature worlds and match balls, December 2026

The local review uses [Three.js](https://github.com/mrdoob/three.js) under its [MIT license](https://github.com/mrdoob/three.js/blob/dev/LICENSE). New work includes `src/world-model.ts`, `src/tiny-world.ts`, `src/world-light.ts`, `src/matchballs.ts`, `src/ball-art-panels.ts` and `src/ball-art-paint.ts`. The site keeps its existing map assets, text, gestures, cover orbits and six particle transitions. The legacy football, toy planet and particle library modules are outside the main entry point's dependency graph.

The design draws on the supplied Anywhere screenshot and [星布谷地](https://planet.hoyoverse.com/m/zh-cn/home) for the scale, lighting and miniature landscape. [Tinyplanet](https://github.com/lasseastrup/Tinyplanet), [soccerballs](https://github.com/johnprovazek/soccerballs) and [ballgen](https://github.com/mustitz/ballgen) were technical references. Their assets and source files are not distributed with this work.

The illustrated panels reference [FIFA's ball history](https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/articles/ball-balls-history), [adidas on Trionda](https://news.adidas.com/world-cup-2026/adidas-unveils--trionda----the-official-match-ball-of-the-fifa-world-cup26-/s/27042e3a-12ba-482d-8839-8a96e056b33e) and [FIFA on Al Rihla](https://inside.fifa.com/media-releases/al-rihla-by-adidas-revealed-as-fifa-world-cup-qatar-2022-tm-official-match). Names identify editions. Panel geometry, colors and motifs are stylized interpretations. The project has no official affiliation. Third-party materials retain their existing rights under the [asset notices](docs/ASSET-NOTICES.md).

The notes below describe the versions in which each change was introduced. Historical uses of "current" apply to the respective entries.

## Wabi & More

- Source: https://github.com/ImCitizen13/quattro4maggi
- Local skill snapshot: `quattro4maggi local skill snapshot`, revision recorded by that skill as `2aeaa62`.
- Main reference: `src/components/wabi-and-more/WabiTimerExperiment.tsx` and the supplied `assets/demos/wabi_demo.gif`.
- `src/prism.ts` ports `BShader.ts`: same six prism colors, refraction 0.5, dispersion 0.9, edge width 0.1, specular 1, white halo 0.15 / spread 0.2. SkSL types and texture sampling are translated to GLSL; reversed smoothsteps are replaced with the equivalent defined GLSL expression.
- `src/scene.ts` ports the hash, density, and twinkle formula from `src/components/common/StarsShader.tsx`. Source pixels and particle textures are rendered to a framebuffer, then refracted by the prism.
- The 46 original 256px particle PNGs are copied from `assets/Bubbles/256`. Original order, 200ms stagger, 600ms start delay, 70px image size, 45-degree cone, and 0.5–1.8 speed multiplier are retained.
- Original spatial constants: 200px resting radius; 50px revealed radius; resting Y = 100% height; revealed Y = 40%; greeting baseline approximately 55%; social footer bottom 10%. Follow and snap springs keep the original stiffness, damping, and mass values.
- The initial recreation kept the original author's name and account. The requested personalized revision uses YUEB1NG, the supplied avatar plus 悦饼 instead of Arabic, Learn / Build / Share everything, and https://x.com/yueb1ng.

## Blueprint opening

- Reference: https://imdaryl.com/ (browser observed 2026-10-14).
- Inspected public assets: `/assets/index-Dh3HYY9Y.js`, `/assets/index-aWq5jlSI.css`.
- Matched mechanics: measure the actual final layout, blue drafting sheet, grid, staggered outlines and hatched text blocks, text reveal, top-to-bottom wipe.
- Matched values: `#2E6FFF`, 20/100px grid, 560ms initial element delay, 110ms stagger, 340ms outline draw, 1200ms wipe with `p*p*(3-2*p)`, cyan/white/magenta wipe edge.
- The measured elements are Wabi's actual back button, start text, and prism. Daryl's portfolio sections are not added to Wabi. Intro holding time is adapted to this much smaller set of elements.

## Font and click-to-reveal

- Reference: https://ped.ro/ (browser observed 2026-10-14).
- Main font: the site's served Neue Montreal WOFF; drafting labels: its Geist Mono WOFF2. The personalized Chinese name uses the system Chinese sans-serif fallback.
- Matched interaction values: 1px rounded word button, 0.8em trigger type, 4px closed blur, full closed opacity, 1s reveal, white active trigger. The requested revision replaces the original red hover accent with blueprint blue `#2E6FFF`.
- Pedro's original reveals extended paragraphs; this port keeps Wabi's three original lines and uses the same blur interaction within them.

## Personalized night globe and avatar

- `public/earth-night.jpg`: NASA Earth Observatory, Black Marble 2016, 3600 × 1800 color map, downloaded unchanged from https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_01deg.jpg . Source page: https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/ . Credit: NASA Earth Observatory / NASA's Goddard Space Flight Center.
- The 2026-10-15 revision uses Three.js sphere geometry with physical lighting, a soft painted albedo treatment, night-light emission, a small face, and a restrained atmospheric rim. Rotation is 0.065 radians/second. The 50px revealed sphere and 200px resting prism keep the original spring path. Re-entry cycles Earth, Mars, Jupiter, Saturn, Uranus, Neptune, Mercury, Venus, then Earth. Other planet maps are original procedural bands/craters; these are stylized illustrations, not scientific surface maps.
- `public/avatar.jpg` is an unchanged copy of the user-supplied square photo. Circular cropping and its thin, separated border are CSS only. No identity inference or image generation is involved.
- The name remains still until clicked, then uses a 24-second English/avatar cycle and 1.6-second crossfades. Learn/Build/Share stays still until clicked, waits 8 seconds between changes, and fades whole words within a fixed-width container. Reduced-motion mode stops decorative rotation and automatic text changes.

## Browser implementation

- This is a browser implementation, not an Expo/React Native build. Original glass/starfield uses WebGL 1; the small planetary surface uses Three.js/WebGL 2. Accessible DOM text, Pointer Events, and requestAnimationFrame control the interaction.
- Stars and particles are refracted. DOM text remains accessible and selectable by browser assistive technology; unlike the native Skia canvas, text is not refracted when the prism is dragged across it.
- Native haptics are omitted. Pointer movement subtly steers the particle cone; orientation events are used only when the browser already permits them. iOS motion permission is not requested automatically.
- Pixel ratio is capped at 1.5 to limit full-screen GPU cost. When WebGL is unavailable, the page remains operable with a simplified CSS prism. Reduced-motion mode skips the opening, snaps positions, and stops continuous decorative motion.
- No mobile-device or Safari hardware test has been performed. Chromium mobile viewport checks are not a physical-device test.
- Upstream README states MIT; the supplied quattro4maggi snapshot has no standalone LICENSE. Fonts and art retain their original ownership. This reference build includes provenance and is published on the configured Sites origin.

## Three.js and theme revision, 2026-10-15

- Three.js: https://threejs.org/docs/ (MIT). Day Earth map is served locally, downloaded unchanged from https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_atmos_2048.jpg .
- Local day mode runs 07:00–18:59 and night mode 19:00–06:59 in the visitor device timezone. Theme refreshes on minute boundaries (within 60 seconds), page restore, and foreground return. No location request is made.
- Safari mitigation keeps html/body and a fixed top safe-area strip in the current theme, updates theme-color, and reapplies on intro completion/pageshow. Related WebKit documentation: https://webkit.org/blog/11989/new-webkit-features-in-safari-15/ . Actual iPhone status-bar behavior still requires hardware verification.
- X following-list access was unavailable without configured authorization. User explicitly deferred avatar replacement; existing source particles remain. No unverified accounts are represented as followed by YUEB1NG.
- Skills discovered through find-skills: CloudAI-X/threejs-skills, fundamentals and materials, installed and read locally. https://github.com/CloudAI-X/threejs-skills

## Pure planets, manual theme, and mooncake revision

This section supersedes the earlier Q-style face, procedural planet maps, automatic time-of-day switching, and flat 2D orbit.

- Planet surfaces: Solar System Scope / INOVE, CC BY 4.0, https://www.solarsystemscope.com/textures/ . The original download host returned a CAPTCHA page; no challenge was bypassed. Unchanged textures were obtained from the attributed public distribution https://github.com/elymas/solar-simulator/tree/main/public/textures . Attribution is included in the deployed `/credits.txt`.
- Earth normal/specular: https://github.com/mrdoob/three.js/tree/dev/examples/textures/planets . Cloud shell, hemisphere/directional lighting, faint atmosphere and night emission use Three.js. No cartoon face or pastel albedo tint remains. Planets and mooncake rotate at 0.035 radians/sec (about three minutes per revolution), disabled with reduced motion.
- Orbital portraits are billboard sprites in the same depth-tested Three.js scene as the sphere, in a tilted orbital plane. Far-side sprites are occluded by the globe; near-side sprites overlap its front. Rotation is 0.11 radians/sec. Existing particle images remain until the user supplies the deferred X following list.
- The spherical mooncake is original procedural geometry: shallow flutes, baked crust grain, and raised floral stamps. No emoji artwork is used. Clicking 悦饼 toggles back to the selected planet.
- Avatar and 悦饼 are separate keyboard-accessible buttons, shifted left by 0.375em. Name reveal exposes and retains these buttons. Avatar toggles day/night and persists `yueb1ng-theme` in localStorage; unavailable storage falls back to session state. Night preserves the Wabi starfield with slower 0.22-rad/sec twinkling.
- `user-select`, iOS touch callout, contextmenu, selection, dragstart, and copy are disabled as explicitly requested. This prevents ordinary accidental long-press UI, not screenshotting or source inspection.

## World Cup interaction revision, 2026-10-15

This section supersedes the earlier spherical mooncake, retained profile, eight-body list, and separate fading particle layers.

- Ten celestial surfaces now include Moon and Sun from the same attributed Solar System Scope distribution. Spin: 0.045 rad/s; orbital angular speed: 0.16 rad/s. Reduced-motion disables decorative motion.
- A full-viewport Three.js layer renders the same20 sprites along continuously blended free-flight/orbit paths. Alpha remains1; depth provides occlusion. The native ring material fades out before avatars occupy the ring. WebGL1 still renders the underlying starfield/prism; the new Three.js sprites are not refracted by the WebGL1 composite.
- Mooncake: original short scalloped cylinder, fluted edge, floral top relief. Trophy/crest: original simplified sculptures based on FIFA/AFA references below; no official CAD mesh or logo image was copied.
- Football:24 principal designs covering every men's tournament1930–2026 and both1930 final balls. Original procedural stylizations, not exact manufacturing patterns, and not every finals/knockout recolour. Classic Telstar uses12 pentagon /20 hexagon topology.
- Google reference visually inspected: https://doodles.google/doodle/2022-world-cup-finals/ . The user-supplied Xiaohongshu short link could not be read due to connection closure. No Xiaohongshu asset was copied or claimed as inspected.
- Additional charms and team-number keychains are original SVG code. Q-style real-player portrait generation was rejected by the image tool; the deployed fallback is explicitly team-number badges, not portraits. New background image has not been provided, so no photograph was substituted.
- Profile now shares the exact horizontal center; clicking 悦饼 schedules a sequential crossfade back to English after2.2 seconds. Learn first begins its change after1 second, subsequent intervals7.5 seconds, opacity fades0.3 seconds. Footer dimming begins with downward drag and also observes actual text clearance.

### Primary football and sculpture references

- FIFA ball history: https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/articles/ball-balls-history
- adidas design history: https://www.adidas-group.com/en/magazine/innovation/how-adidas-has-shaped-the-history-of-world-cup-balls-from-1970-to-the-present-day
- adidas Trionda: https://news.adidas.com/world-cup-2026/adidas-unveils--trionda----the-official-match-ball-of-the-fifa-world-cup26-/s/27042e3a-12ba-482d-8839-8a96e056b33e
- FIFA trophy: https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/articles/trophy-design-history-jules-rimet
- FIFA malachite base: https://inside.fifa.com/tournaments/mens/worldcup/2018russia/news/april-1--wc-countdown-74-days-to-go-2934121
- AFA brand manual (search indexed, large PDF not fully fetched): https://assets1.afa.com.ar/torneo/Lea/2025/ENERO/Boletin-Complementario-6624-01-Manual-de-Marca-de-AFA-%2806-02-2025%29.pdf

## Transition refinement, 2026-10-15

- Transparent prism and planet now share the exact projected radius and center throughout entry/exit. Only surface opacity changes; Earth shaders and textures are prepared before the opening finishes.
- Everything is plain text. The plane flyover and Argentina-mode entry were removed at the user's request; trophy, avatar charms, day/night, and other established interactions remain.
- Like samples 1500 points and texture colors from the outgoing object, disperses them, then reassembles the next historical ball over2.15 seconds. Rapid taps coalesce into one queued change; other mode changes cancel and dispose the transition. Reduced motion changes the ball immediately.

## Supplied sticker and level orbit revision

- Click celebrations use29 stickers from the user's Argentina sheet, extracted and rearranged with the built-in imagegen tool into a transparent PNG atlas. This is a generated extraction, not a claim of pixel-for-pixel lossless processing. Dark-background gallery inspection checks separation, internal white detail and clean contours. Sprite UV windows preserve each sticker's aspect ratio.
- There is now ordinary text; the rotating trophy-case interaction is removed. Like still uses its particle-reassembly transition.
- Mooncake top face stands upright (local X90 degrees), with no parent roll, and rotates around the vertical axis. Portrait orbit has zero image-plane roll; its horizontal elliptical projection retains real front/back occlusion.

## Portrait depth and spacing refinement (current behavior)

- Existing local skills used: impeccable-design-polish and emilkowalski-motion. The local catalog search did not identify a dedicated portrait-orbit layout skill. Existing page layout and assets are preserved.
- A512-segment projected ellipse arc-length lookup spaces20 portraits evenly on screen. Radius2.15 sphere units, incline1.23 radians with front/below and rear/above depth direction, phase speed0.11 rad/s. Portrait diameters vary gently from0.29 to0.43 sphere units with depth; opacity remains1 and depth testing retains real globe occlusion.
- Profile ring background follows the page in both themes, with identical2px padding and a1px border. Day mode no longer fills the gap with black.
- 悦饼 is ordinary text. The mooncake mode/trigger is removed; the revealed profile remains available for day/night switching until leaving the scene. Like, stickers and all ten celestial bodies remain.


## Video-inspired miniature models, 2026-10-16 (current)

- User-supplied MOV is the visual reference for raised coastlines, little trees/buildings, rounded pink clouds and soft toy-like materials. It was viewed at multiple timestamps locally; neither the video nor extracted frames ship with the public site. These are new procedural models, not meshes extracted from that video.
- `toy-planets.ts`: ten original rounded miniature planet models. Earth land geometry uses the public-domain Natural Earth 1:110m coastline, stored locally at `/models/land-110m.json`. Source: https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson . Terms: https://www.naturalearthdata.com/about/terms-of-use/ . The stylized geography is not a precise scientific globe.
- PBR clay/enamel materials and a Three.js RoomEnvironment provide soft studio illumination. Trees, buildings and cloud clusters are baked per material to bound draw calls. Previous photographic planet maps remain attributed assets but are no longer used on the current models.
- Footballs use real curved puffy panels and recessed seams, with the previous original stylized historical artwork. Historical arrays stay stable; display indices sort years descending: 2026, 2022, ... 1930 Tiento, 1930 T-model, then wrap. No claim of exact official manufacturing meshes or licensed textures.
- Football reconstruction now samples vertex colors as well as maps so continental green and gas-giant bands survive the particle morph. 1500 particles, 2.15s, queued taps and reduced motion remain unchanged. Physical planet rotation is 0.045 rad/s and football rotation 0.08 rad/s.
- Applied installed skills: CloudAI-X Three.js fundamentals/materials, impeccable-design-polish, emilkowalski-motion; Sites source/deploy workflow and agent-browser QA. img2threejs was evaluated but its separate reconstruction pipeline was not used.


## Planet-only restoration, 2026-10-16 (current)

- Restored all ten photographic planet surfaces, original Earth cloud/night layers, atmosphere, rings and lighting from source revision 4d3aa00adc3fe0f76a2968f357fc492c75c6b0ae. The toy-planet factory is no longer imported or loaded.
- Kept the current football meshes, materials, studio environment, rotation speed, 2026-to-1930 order and particle reconstruction. Football source and transition source are unchanged.


## Football transition and reveal cadence fixes, 2026-10-16 (current)

- Football geometry, samples, shaders, and GPU buffers are prepared ahead of demand with a bounded three-model cache. Triangle areas and texture pixels are weakly cached, and the same 1500-point buffers are reused. No new visual football design or year-order change.
- Opaque surfaces use a stable alpha-hash shader variant, avoiding per-click transparent/opaque recompilation. Outgoing objects are explicitly removed from visibility during the particle-only interval, then restored on cancellation. Rings cannot overwrite their transition opacity.
- Name and word sequences use absolute frame-clock deadlines: 1000ms to first change, then every2222ms, with300ms fades included in the interval. The name alternates English/profile; words cycle Learn/Build/Share. Reduced motion reveals once without repetition.


## React Bits Fluid Glass adaptation, 2026-10-16 (current)

- Reference: https://reactbits.dev/components/fluid-glass?shape=pill&interaction=drag . The live preview and its current Code tab were inspected. The live component now uses direct WebGL SDF optics; the older GitHub/indexed MeshTransmissionMaterial demo is not the reference used here.
- Adapted its studio reflections, Fresnel rim, RGB dispersion, and volume-preserving spring into the existing Three.js renderer. All ten photographic celestial bodies and all24 historical footballs retain their round shapes, surface artwork, slow rotations, and descending year order. No React runtime or pill-shaped planet is introduced.
- A shared analytic spherical glass shell samples a persistent256px HDR scene target. Drag stretches the painted body and glass together; a substepped spring settles on release. Captures are limited to the immediate scene around the object. This is a sphere-specific adaptation, not the original component's arbitrary shape morphing, DOM text/media plane, or full ray-marched renderer.
- Glass fades with the particle transition and is fully absent during the particle-only interval. Reduced motion disables elastic deformation. The rest-state transparent Wabi ring, text reveal1000ms/2222ms cadence, themes, orbit, and supplied stickers remain intact.
- React Bits copyright and MIT + Commons Clause notice ship at `/licenses/react-bits.txt`. Source attribution: https://github.com/DavidHDev/react-bits .


## Clearer, independently animated glass and runtime polish, 2026-10-17

- Continued the inspected open-source React Bits / Three.js implementation. Replaced fixed rectangular studio lights with two lower-intensity, rounded lobes, moving in opposite azimuths at0.11 and0.083rad/s, with distinct elevation oscillations. This motion uses its own clock and freezes with reduced motion. No extra model spin or uncontrolled idle deformation.
- Thinner shell (1.025 radius), IOR1.32, dispersion0.15, softer rim and less background mixing. Drag target stretch reduced from15% to11.76%, with more damping; the whole painted body still follows the same volume-preserving deformation.
- Removed redundant full-screen canvas-to-texture uploads while Three.js draws portraits; the WebGL fallback still uploads its own layer and clears it on recovery. Reused temporary orbit vectors and skipped hidden Three.js draws in the resting state. Existing particle transitions and typography are preserved; name cadence is3000ms including the first reveal.
- Project relocated and hash-verified at a standalone project directory. Standalone Node.js and a reusable Python launcher allow preview outside the desktop application's process job. Public hosting serves standard static output independently. Source licensing and existing public audience unchanged.


## cool-particles point surfaces, 2026-12-04 (local review)

- Source: https://skills.klvn.dev/cool-particles by Kelvin Adithya, MIT as declared in the user-supplied skill. Kit and provenance: src/vendor/cool-particles/.
- Adapted its Pen API, seeded dots, spherical occlusion and light/dark dot language to the existing Three.js scene. Original planet textures and football art retain their separate existing rights.
- All ten celestial bodies and historical footballs now render as 6000-point surfaces. Morphing shares exact destination buffers and shader; glass rendering is disabled. Existing text, cover motion and football year order remain unchanged.
- Validation and known limits: docs/development/review-20261204.md. Not yet deployed.

## Built-in library objects and random transitions, 2026-12-04 (local review)

The former football sequence now uses all 24 original cool-particles objects and both scenes, with the original Pen methods and static/poster live geometry. Objects keep the site's slow rotation. Six one-shot transitions adapt the kit motion curves and shader formulae (assemble, disperse, morph, scan, repel, twinkle), selected by a non-repeating shuffle bag. Planet behavior and music covers remain. Original football code is retained as history but no longer imported by the scene. Node compatibility adds explicit .ts extensions in vendor imports. Validation: docs/development/review-20261204-library.md. Local only.

## Juice detail polish, 2026-12-05 (local review)

Juice supplied a generated reference through its official API. Incorporated only the object ink (#3159c1 / #dce4ff), like accent (#4356ff / #5b73ff), 150 ms / 0.96 press feedback, and 180 ms / 250 ms caption handoff. The user's existing layout, actual music covers and original cool-particles geometry take precedence over incompatible generated replacements. No generated photographs, third-party tracker or remote fonts were integrated. Full validation and generation usage: docs/development/review-20261205-juice.md.

## Release correction, 2026-12-05

The like accent from the Juice review was reverted at the user's request. It now uses the existing day/night text color, including hover; press and caption transitions remain. Earlier local-review entries describe historical snapshots. Current delivery status: docs/development/release-20261205.md.

### Sticker atlas transport

The three WebP atlases under `public/stickers/` are lossless delivery derivatives of the matching original PNGs in that directory. Their artwork, permissions, UV windows and dimensions are unchanged. Each decoded 1536 × 1024 RGBA buffer was checked byte-for-byte against the original. Reproduction with ImageMagick: `magick input.png -define webp:lossless=true -define webp:method=6 -define webp:exact=true -strip output.webp`. Only the corresponding PNG is retried if a WebP fails.
