# Scroll-driven 3D section (prototype)

Status: **prototype, off by default, awaiting Bryen's live design review.**

A section on the home page (after Selected work) where the Ivory Katana moves through three shots as you scroll, one for each short note on how it was made, then the 3D Modding Showcase project card.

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
- The three shots are in `scroll3d.js` (`SHOTS`): the whole katana, a 3.3x close-up on the guard with the model's triangles drawn as lines, then the katana raised and filling the stage. Each shot holds while its note is current. The pose depends only on the scroll position, so scrolling back up retraces the same path.
- `fitScale()` sizes the katana from the stage's shape, so the first and last shots fill a square desktop stage, a tall phone stage and a short landscape one.
- The stage is a dark framed panel in both themes, so the ivory reads the same on the light page. That is a design choice for Bryen to confirm.
- From 761 px wide, the showcase card lies across the same two columns as the notes and the stage. `ProjectCard` takes an optional `imageSizes` for this; its default is unchanged.
- The site's Content-Security-Policy is unchanged. Draco needs WebAssembly and `blob:` workers, so the model doesn't use it. Textures load as images because the policy blocks `fetch()` on `blob:` URLs.

## Still-image fallback

Visitors get the same text, image and card, with no canvas, three.js or model download, when any of these is true:

- they prefer reduced motion
- WebGL is unavailable
- data saver is on, or the connection is reported as 2G or slower
- the browser reports fewer than 4 CPU cores or less than 4 GB of memory

Browsers that don't report cores or memory are treated as capable. If the scene fails after the section has mounted, the poster stays in place.

## Model and rights

`src/assets/3d/ivory-katana-web.glb` is Bryen's own Ivory Katana, made with Meshy AI (v2 remaster). The showcase lists it as `ai-generated` and `public`. Blender reduced it from 118,868 to 11,999 triangles with 1K WebP textures: 569 kB. The close-up uses this same file. `ivory-katana-poster.webp` (960×902, 19 kB) is the first shot, rendered from the same scene by `scripts/scroll3d-poster.mjs`.

## Checks

| Command | What it covers |
|---|---|
| `npm test` | fallback rules, scroll progress, one shot per note, no jumps or dead stretches in the motion, the whole katana on stage in the first and last shots at six stage shapes, still-image size and budget, flag wiring |
| `node scripts/scroll3d-flag-check.mjs` | no 3D code or assets in the default `dist/` |
| `node scripts/scroll3d-browser-check.mjs http://127.0.0.1:4175` | at 1440×900, 390×844 and 844×390: the right note and shot at the start, middle and end, the opening frame returning exactly after scrolling back up, keyboard focus reaching the card, and the fallbacks; screenshots in `artifacts/scroll3d/` |
| `node scripts/scroll3d-perf.mjs <url> <label> [runs]` | CLS and bytes loaded while scrolling the home page (its LCP is only a rough guide) |
| `node scripts/scroll3d-lcp.mjs <width> <height> <cpu> name=url ...` | LCP compared between builds, alternating on every run |

Before measuring, check which build each port serves: compare the `index-*.js` name in the page with the one in the build folder.

## Performance (2026-11-28, local preview, headless Chromium)

Median LCP in ms, 12 runs per build, alternating. "Before" is `a8ba551`; "after" is the art-direction change. The phone sizes use a 4x CPU slowdown; the network isn't throttled, so these are not real-world phone timings.

| Size | Flag off, before | Flag off, after | Flag on, before | Flag on, after |
|---|---|---|---|---|
| 1440×900 | 224 | 248 | 228 | 224 |
| 390×844 | 1492 | 1420 | 1396 | 1584 |
| 844×390 | 1344 | 1436 | 1396 | 1372 |

The differences are within run-to-run spread (390×844, flag on, after: 1084 to 1876), and other work was running on the machine during the test. In all 144 loads the section had not mounted when LCP was recorded, and the page had loaded only the entry, footer and metadata scripts. The flag-on "after" build in this test predates a final change to shot timing in the lazy 3D code.

| | Budget | Measured |
|---|---|---|
| CLS over a full-page scroll, flag on | 0 | 0 at all three sizes |
| Main bundle, gzipped | 100 kB | 81.79 kB flag off, 82.01 kB flag on (both unchanged) |
| 3D code, loaded near the section, gzipped | 160 kB | 141.59 kB (three.js and the scene; was 141.25), plus 2.81 kB for the section (was 2.37) |
| Model | 600 kB | 569 kB (unchanged) |
| Still image | 30 kB | 19 kB (was 15) |

With the flag on, home-page JavaScript over a full scroll is 238 kB transferred. The 88 kB figure for the flag off was measured at `a8ba551` and not re-run. Not measured: real phones, GPU frame rate and battery use.
