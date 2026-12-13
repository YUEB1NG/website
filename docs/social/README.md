# Link previews

The initial HTML carries Open Graph and X/Twitter metadata without JavaScript.
The two same-origin images require neither authentication nor a client SDK:

- `public/social/yueb1ng-card-v4.png` (1200 × 630) is the primary Open Graph image and X large card.
- `public/social/yueb1ng-square-v3.png` (480 × 480) is the secondary Open Graph image and `image_src` fallback.

Both images are composed for a centred subject. Some clients extract a
square from the first image even when a separate square is available. For
the 1200 × 630 card, keep the portrait and all lettering inside the middle
630 × 630 (x = 285 through 914). Check both the native crop and a small
thumbnail before release. With ImageMagick:

```sh
magick public/social/yueb1ng-card-v4.png -gravity center -crop 630x630+0+0 +repage -resize 177x177 preview.png
```

The HTML, Open Graph and X descriptions all end at “Learn, build and share.”
The visible page copy is independent of the preview.

The square v1 image remains the touch icon and PNG favicon. Keep all legacy
artwork available for previously shared links. These images are share artwork,
not screenshots of the interactive site. The original `card.html` template
describes the legacy v1 artwork only; do not regenerate the current assets from it.

Keep the website title YUEB1NG. When updating the image version, update every
matching initial-HTML tag and the smoke check.

WeChat: these static tags and the existing profile image supply crawlable
metadata, but are not a replacement for the authorized WeChat JS-SDK share
interfaces. There is currently no WeChat official-account AppID/signature
service configured. Do not claim custom WeChat chat/Moments cards are verified.
A real WeChat share is needed to confirm that client's fallback behavior.
Already-shared URLs may retain platform-controlled cached previews.

Run: python tests/social-preview-smoke.py https://yueb1ng.com
This checks raw HTML at `/`, `/share` and `/share/`, image formats/dimensions, crawler access and robots.txt;
it does not publish a post or assert a platform has refreshed its cache.

## X card refresh entry (2026-10-30)

Use https://yueb1ng.com/share as a fresh sharing URL. It returns the same HTML as the homepage with no redirect; canonical stays https://yueb1ng.com/. Both crawlers and visitors receive identical content. The image path for that release was /social/yueb1ng-card-v2.png; the old asset remains available.

A successful raw fetch does not prove an actual X card rendered. No post was sent during verification. Platform caching and remote crawler reachability can still differ. No credentials or SDK are required for these static tags.
