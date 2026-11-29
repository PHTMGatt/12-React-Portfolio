# Scroll-driven 3D section (prototype)

Status: **prototype, off by default, awaiting Bryen's live design review.**

A section on the home page (after Selected work) where the Ivory Katana turns as you scroll, with three short notes on how it was made, then the 3D Modding Showcase project card.

> [MOTION-PLAN.md](MOTION-PLAN.md) (an unapproved plan) rules out any 3D runtime. This prototype was requested later and uses three.js. Decide which direction wins before turning the flag on.

## Turn it on

The flag is read at build time. With it off, none of the 3D code, model or image is in the build.

```bash
VITE_SCROLL_3D=true npx vite build --outDir dist-3d
npx vite preview --outDir dist-3d --host 127.0.0.1 --port 4175 --strictPort
```

In PowerShell, set `$env:VITE_SCROLL_3D = 'true'` first, and remove it afterwards.

## How it works

- `vite.config.js` points the `scroll3d-entry` alias at `entry.jsx` (on) or `entry-off.js` (off). A dynamic import behind an `if` isn't enough: Vite still emitted the model and image from it.
- The section mounts about two screens before the reader reaches it. three.js and the model load about one screen before.
- It draws only when the scroll position changes, and caps the pixel ratio at 2 (1.5 on narrow stages).
- The site's Content-Security-Policy is unchanged. Draco needs WebAssembly and `blob:` workers, so the model doesn't use it. Textures load as images because the policy blocks `fetch()` on `blob:` URLs.

## Still-image fallback

Visitors get the same text, image and card, with no canvas, three.js or model download, when any of these is true:

- they prefer reduced motion
- WebGL is unavailable
- data saver is on, or the connection is reported as 2G or slower
- the browser reports fewer than 4 CPU cores or less than 4 GB of memory

Browsers that don't report cores or memory are treated as capable. If the scene fails after the section has mounted, the poster stays in place.

## Model and rights

`src/assets/3d/ivory-katana-web.glb` is Bryen's own Ivory Katana, made with Meshy AI (v2 remaster). The showcase lists it as `ai-generated` and `public`. Blender reduced it from 118,868 to 11,999 triangles with 1K WebP textures: 569 kB. `ivory-katana-poster.webp` (15 kB) is rendered from the same scene by `scripts/scroll3d-poster.mjs`.

## Checks

| Command | What it covers |
|---|---|
| `npm test` | fallback rules, scroll progress, poses, flag wiring |
| `node scripts/scroll3d-flag-check.mjs` | no 3D code or assets in the default `dist/` |
| `node scripts/scroll3d-browser-check.mjs http://127.0.0.1:4175` | live scene and fallbacks at 1440×900, 390×844 and 844×390; screenshots in `artifacts/scroll3d/` |
| `node scripts/scroll3d-perf.mjs <url> <label> [runs]` | CLS and bytes loaded while scrolling the home page (its LCP is only a rough guide) |
| `node scripts/scroll3d-lcp.mjs <width> <height> <cpu> name=url ...` | LCP compared between builds, alternating on every run |

Before measuring, check which build each port serves: compare the `index-*.js` name in the page with the one in the build folder.

## Performance (2026-11-28, local preview, headless Chromium)

Median LCP in ms, 12 runs per build, alternating. The phone sizes use a 4x CPU slowdown; the network isn't throttled, so these are not real-world phone timings.

| Size | Before | Flag off | Flag on |
|---|---|---|---|
| 1440×900 | 256 | 252 | 248 |
| 390×844 | 1048 | 1088 | 1068 |
| 844×390 | 1480 | 1472 | 1544 |

The differences are within run-to-run spread (844×390, flag on: 1108 to 1948). An earlier comparison ran the builds in blocks and showed phone portrait about 670 ms slower. That gap did not appear in this test.

| | Budget | Measured |
|---|---|---|
| CLS over a full-page scroll, before and flag on | 0 | 0 at all three sizes |
| Main bundle, gzipped | 100 kB | 81.78 kB before, 81.79 kB flag off, 82.01 kB flag on |
| 3D code, loaded near the section, gzipped | 160 kB | 141 kB (three.js and the scene), plus 2.4 kB for the section |
| Model | 600 kB | 569 kB |
| Still image | 30 kB | 15 kB |

With the flag on, home-page JavaScript over a full scroll goes from 88 kB to 238 kB transferred. Not measured: real phones, GPU frame rate and battery use.

These LCP figures predate a later camera-framing fix in the lazy 3D code, which doesn't load until the reader is near the section. With the flag off, the home page's DOM and stylesheets matched the original build at all three sizes in both themes.
