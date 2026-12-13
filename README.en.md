<h1 align="center">Hi There. I’m YUEB1NG.</h1>

<p align="center">I gave Earth a ring made of album covers from my playlist. Press and hold the planet to see it.</p>
<p align="center"><a href="https://yueb1ng.com/"><strong>Visit the site</strong></a>　·　<a href="#run-locally">Run locally</a>　·　<a href="README.md">简体中文</a></p>

<a href="https://yueb1ng.com/"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/orbit-night.png"><img src="docs/images/orbit-desktop.png" alt="Desktop view: album covers pass behind a miniature Earth and reappear on the other side." width="100%"></picture></a>

<p align="center">
  <a href="docs/images/home-mobile.png"><img src="docs/images/home-mobile.png" width="24%" alt="Start: tap or swipe up on the glass dome under a starry sky."></a>
  <a href="docs/images/earth-mobile.png"><img src="docs/images/earth-mobile.png" width="24%" alt="Earth: mountains, trees and oceans under clouds and an aurora."></a>
  <a href="docs/images/football-mobile.png"><img src="docs/images/football-mobile.png" width="24%" alt="Football: a World Cup match ball appears after tapping like."></a>
  <a href="docs/images/aurora-mobile.png"><img src="docs/images/aurora-mobile.png" width="24%" alt="Christmas tree: gold particles spell Merry Christmas along the rim, with 悦饼 inside the dome after a long press."></a>
</p>

## Three lines worth tapping

**Hi There.** Tap the greeting. The planet sinks back into the glass dome and a Christmas tree lights up under the aurora. Tap the tree to watch colour sweep from the tip down. Double-tap to replay, or drag slightly left or right. Release and the tree settles back to centre. Hold the tree to toggle snowfall. Hold the dome to reveal 悦饼. Double-tap the signature to switch between Chinese and English, or tap anywhere on the dome to return to your planet or football.

**I’m YUEB1NG.** Reveal the blurred name. In a few seconds my avatar takes its place. Tap it to switch between daylight and a starry night. The site remembers your choice.

**I like to Build everything.** Tap `like` and Earth breaks into 6,000 particles that settle into a football. Keep tapping to explore 24 World Cup match balls, from the 2026 Trionda back to the Tiento and T-model of 1930. Tap the blurred word to cycle through Learn, Build and Share.

<details>
<summary>Gestures, keyboard shortcuts and full-size screenshots</summary>

| To… | Try this |
| --- | --- |
| Enter the scene | Drag the glass dome up, tap the start prompt or press `Enter` / `↑` |
| Visit the next world | Tap the planet to leave, then enter again. The sequence includes all eight planets, the Moon and the Sun |
| Gather or release the ring | Hold the planet for 550 ms or press `O`. Tapping a cover releases stickers instead of playing a track |
| Open the tree by keyboard | `Tab` to `Hi There.` and press `Enter` or Space |
| Use the keyboard in the tree scene | Use `←` or `→` to rotate, `C` for colour, `R` to replay, `S` for snow and `N` to switch the visible signature. With the dome focused, hold `Enter` or Space for 550 ms to reveal the name. A short press returns you to the previous scene. Browser Back also works. |

The homepage respects your system’s reduced-motion setting for rotation and transitions. [Interaction notes in Chinese](docs/INTERACTIONS.zh-CN.md)

The screenshots show a local build in Chromium using bundled artwork. The mobile viewport is an emulation, not a physical device test.

Desktop: [Start](docs/images/home-desktop.png) · [Earth](docs/images/earth-desktop.png) · [Day orbit](docs/images/orbit-desktop.png) · [Night orbit](docs/images/orbit-night.png) · [Football](docs/images/football-desktop.png) · [Tree](docs/images/aurora-desktop.png)<br>
Mobile: [Start](docs/images/home-mobile.png) · [Earth](docs/images/earth-mobile.png) · [Orbit](docs/images/orbit-mobile.png) · [Football](docs/images/football-mobile.png) · [Tree](docs/images/aurora-mobile.png)

</details>

## Run locally

The site uses TypeScript and Three.js. You’ll need Node.js 24 and a browser with WebGL support.

```sh
git clone https://github.com/YUEB1NG/website.git
cd website
npm ci
npm run dev
```

Open the URL printed in the terminal, usually `http://127.0.0.1:5173`. To check and preview a production build:

```sh
npm run build
node --test tests/*.test.mjs
npm run preview
```

## Inside the scene

- **Orbit.** The [scene renderer](src/scene.ts) gathers and releases the album covers. [Cover motion](src/cover-motion.ts) lets the floating covers drift apart on contact and ease back into place. The [cover picker](src/cover-picker.ts) avoids recently shown artwork when possible.
- **Football.** [Ball artwork](src/matchballs.ts) separates the print from the seams. A [single point cloud](src/football-transition.ts) moves between surfaces, drawing from [six motions](src/particle-motions.ts) in shuffled order.
- **Christmas tree.** The [scene switcher](src/aurora.ts) loads a [standalone tree](public/aurora-christmas-tree.html) with no music or playback controls. The [main loop](src/main.ts) pauses while it’s open and resumes when you leave.

<details>
<summary>Hosting, verification and asset rights</summary>

The build writes the static frontend to `dist/client/` and the Worker to `dist/server/`. Static hosting works with bundled covers. Refreshing the playlist requires a backend.

- [Aliyun](deploy/aliyun/README.md): the main site uses a Node.js adapter, local storage and a server timer set to midnight in Asia/Shanghai. [Umami setup](deploy/umami/README.md)
- [Cloudflare](docs/DEPLOY.md): the alternative Worker + R2 setup needs a `BUCKET` binding, a server-side `PLAYLIST_UPDATER_TOKEN` secret and a separate scheduler. [Playlist refresh](docs/playlist-refresh.md)

[Link preview crops and description](docs/development/review-20261213-share-center.md) · [Tree colour, tab recovery and link previews](docs/development/review-20261213-aurora-round4.md) · [Tree gestures and rendering checks](docs/development/review-20261213-aurora-round3.md) · [Tree interactions and cover motion](docs/development/review-20261213-aurora-round2.md) · [Showcase notes](docs/development/review-20261213-showcase.md) · [Local tree checks](docs/development/review-20261213-aurora.md) · [Earlier production checks](docs/development/release-20261213.md) · [Development archive](docs/development/README.md)

[Contributing](CONTRIBUTING.md) · [Credits](SOURCES.md) · [Asset notices](docs/ASSET-NOTICES.md). Fonts, artwork, maps and third-party code retain their own terms. This repository does not grant a blanket MIT license.

</details>
