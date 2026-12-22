# Scroll-driven 3D on the home page

Status: **on this branch, on by default; the look is waiting for Bryen's live review.**

Two parts share the "Selected work" section:

- **The katana** (`src/components/KatanaBackdrop/`) falls slowly behind the featured rows as you scroll. It is faint (20% at most), sits under every row and is hidden from assistive technology.
- **The armour** (`src/components/ArmourShowcase/`) is the last row, the 3D Modding Showcase. A helmet turns once and settles onto a chest piece as the row scrolls in, and the katana lands beside it.

Nothing is pinned, and the page never moves by itself.

## Prototype: `?slash`

Add `?slash` to the home page's address. The katana then cuts each featured picture along a 45-degree line; the halves part and close again within one screen of scroll. The default page doesn't use it. Each picture is only split once both halves have loaded, so an empty box can't appear.

## Turn it off

The flag is read at build time. With `VITE_SCROLL_3D=false`, none of the 3D code or models is in the build, and the showcase is a normal row with its picture.

```bash
VITE_SCROLL_3D=false npx vite build --outDir dist-3d-off
node scripts/scroll3d-flag-check.mjs dist-3d-off
```

In PowerShell, set `$env:VITE_SCROLL_3D = 'false'` first, and remove it afterwards.

## How it works

- `vite.config.js` points the `scroll3d-entry` alias at `entry.jsx` (on) or `entry-off.js` (off) in `src/components/Scroll3D/`. A dynamic import behind an `if` isn't enough: Vite still emits the models from it.
- three.js and the katana load when the first featured row is within a quarter of a screen. The armour models load about a screen and a half before their row.
- Every pose is a pure function of the scroll position, so scrolling back up retraces the same path. On the default page a short spring takes the steps out of a mouse wheel; `?slash` follows the page exactly.
- Frames are drawn only while the rows are on the screen and something has changed.
- The Content-Security-Policy is unchanged. Draco needs WebAssembly and `blob:` workers, so the models don't use it. Textures load as images because the policy blocks `fetch()` on `blob:` URLs.

## Who gets pictures instead

These visitors see the normal pictures and download no three.js and no model:

- they prefer reduced motion
- WebGL is unavailable
- data saver is on, or the connection is reported as 2G or slower
- the browser reports fewer than 4 CPU cores or less than 4 GB of memory

Everyone else never sees the armour row's picture, not even while the armour loads: its space stays empty until the armour is drawn.

Browsers that don't report cores or memory are treated as capable. If the armour fails to load, the row shows its picture; if the katana fails, it is left out.

## Models and rights

- `src/assets/3d/ivory-katana-web.glb` is Bryen's own Ivory Katana, made with Meshy AI (v2 remaster): 11,999 triangles, 569 kB.
- The helmet and chest piece are **not in this repository**. They are local review copies in `src/assets/3d/review/`, and publishing them is Bryen's decision. A build without them, including CI and production, shows the row's picture (`data-armour-reason="no-model"`).

## Checks

| Command | What it covers |
|---|---|
| `npm test` | who gets 3D, the poses, the layout at every screen size, the katana's budget, the off switch |
| `node scripts/scroll3d-flag-check.mjs dist-3d-off` | no 3D code or models in a `VITE_SCROLL_3D=false` build |
| `node scripts/scroll3d-browser-check.mjs http://127.0.0.1:4174` | at 1440×900, 390×844 and 844×390: nothing 3D loads at the top, the katana follows the scroll, the page never moves on its own, the armour row is never empty, keyboard focus, every `?slash` picture through its cut, and the fallbacks; screenshots go to `artifacts/scroll3d/` |
| `node scripts/scroll3d-perf.mjs <url> <label> [runs]` | layout shift and bytes loaded while scrolling the home page (its LCP is only a rough guide) |
| `node scripts/scroll3d-lcp.mjs <width> <height> <cpu> name=url ...` | LCP compared between builds, alternating on every run |

Before measuring, check which build each port serves: compare the `index-*.js` name in the page with the one in the build folder.
