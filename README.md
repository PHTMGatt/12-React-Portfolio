# Bryen Gatt · Developer Portfolio

The source for my live developer portfolio: real projects, case studies with the honest story behind each one, a one-page résumé and a working contact form. Built with React and Vite.

**Live site:** [one2-react-portfolio.onrender.com](https://one2-react-portfolio.onrender.com) · **Résumé:** [/resume](https://one2-react-portfolio.onrender.com/resume) · **LinkedIn:** [bryen-gatt](https://www.linkedin.com/in/bryen-gatt-8b3b69321)

<p>
  <img src="docs/screenshots/home-desktop.jpg" alt="Portfolio home page at 1440 px wide, dark theme" width="720">
  <img src="docs/screenshots/home-mobile.jpg" alt="Portfolio home page at 390 px wide, dark theme" width="170">
</p>

More screenshots: [Work page](docs/screenshots/work-desktop.jpg) · [Case study](docs/screenshots/case-study-desktop.jpg). All four were captured from a production build of this code.

> The canonical site runs on Render's free tier, so the first visit after a quiet spell can take up to a minute to wake up. Some linked project demos run on the same tier and cold-start the same way.
## About me

I have spent more than a decade running kitchen lines as a lead and team supervisor, and I still do: hard deadlines, training new people, and owning the result when service gets busy. I build software with the same habits. I set the direction and run AI coding agents in parallel to ship faster. Nothing goes live until tests pass, CI is green, and I sign off. This site is where that work lives.

## Start here

Short on time? Read one case study. Each of the first three covers the problem, what I built, the decisions (linked to the code) and the outcome.

| Project | What it shows | Links |
|---|---|---|
| **Zombies Hub 2.0** | Seven dedicated Easter Egg guides in one React app with CI-gated deploys. Solo build. | [Case study](https://one2-react-portfolio.onrender.com/work/zombies-hub-2) · [Live](https://zombies-hub-2-0.onrender.com/) · [Source](https://github.com/PHTMGatt/Zombies-Hub-2.0) |
| **Fairway Finder** | MERN + GraphQL golf trip planner. Primary developer on a five-person project. | [Case study](https://one2-react-portfolio.onrender.com/work/fairway-finder) · [Live](https://fairway-finder.onrender.com) · [Source](https://github.com/PHTMGatt/Fairway-Finder) |
| **The Daily Bytes** | Gaming and tech news dashboard: a server-side news proxy with RSS fallback, MongoDB reader accounts and a one-click demo. A fork of a teammate's project (n6dd's); I maintain it. | [Case study](https://one2-react-portfolio.onrender.com/work/daily-bytes) · [Live](https://the-daily-bytes-o4jo.onrender.com) · [Source](https://github.com/PHTMGatt/The-Daily-Bytes) |
| **Clash of Clans Discord Suite** | Two Discord bots (War Oracle and Legacy Bot) and a Raspberry Pi installer that sets each up as its own systemd service. Physical Pi deployment is not yet verified. | [Case study](https://one2-react-portfolio.onrender.com/work/clash-automation) · [Source](https://github.com/PHTMGatt/Clash-Commander-Bot) |

Every other project is on the [Work page](https://one2-react-portfolio.onrender.com/work), with its source where the repository is public, a live demo where one exists, and an honest status label (legacy, paused, inactive). Forge & Mod and Mithrandir are private, and their cards say so.

## What's in the site

- **Work:** every project, filterable by type, plus an archive of retired apps
- **Case studies:** problem, approach, outcome and current status, plus the main decisions with links to the exact code in the three featured ones
- **3D on the home page:** my Ivory Katana falls behind the featured projects as you scroll, drawn live with three.js. Reduced motion, no WebGL, data saver and low-power devices get the plain page and download nothing 3D. See [docs/SCROLL-3D.md](docs/SCROLL-3D.md)
- **Résumé:** an on-page résumé and a one-page PDF export with working links
- **Contact:** a validated form that sends through EmailJS, with an optional Middle-earth mode
- **Details:** light and dark themes, a skip link and full keyboard support, reduced-motion support, responsive layouts from phone to desktop, share metadata for every route, and a strict Content-Security-Policy with the usual security headers on both hosts

## Stack

| Area | Tools |
|---|---|
| UI | React 19, React Router 7, hand-written CSS (no UI framework) |
| Build | Vite 6, Sharp for responsive WebP artwork, Terser |
| Features | EmailJS (contact), jsPDF (résumé export), three.js (home-page 3D), react-icons, and a local copy of the Lucide icons the site uses |
| Quality | ESLint, Node's built-in test runner, Playwright browser checks, a bundle-size budget |
| CI/CD | GitHub Actions (validate and security pipelines), Render hosting |

## Run it locally

Requires Node.js 20.9 or newer (Sharp 0.35 needs it); Node 22 recommended.

```bash
git clone https://github.com/PHTMGatt/12-React-Portfolio.git
cd 12-React-Portfolio
npm ci
npm run dev        # http://localhost:5173
```

`npm run dev` generates the responsive artwork first, so the first start takes a few extra seconds. If you change an image while the server is running, run `npm run artwork:generate` or restart it.

No environment variables are required. The contact form sends through the EmailJS service configured in `src/utils/Email.js`.

**Optional: live footer quotes.** Every footer quote comes from [The One API](https://the-one-api.dev); none are stored in the site. It needs `VITE_ONE_API_KEY` set at build time (on Render: an environment variable; locally: an untracked `.env` file containing `VITE_ONE_API_KEY=your-key`). Without a key, the quote box is left out. If a request fails, the footer says so and shows a "Try again" button. The value is inlined into the public bundle by nature, so use a free read-only key and rotate it if it is abused. Never commit a key. See [docs/SECURITY-TODO.md](docs/SECURITY-TODO.md).

## Test and build

```bash
npm run lint           # ESLint
npm test               # unit and regression tests: data, résumé PDF, artwork, route metadata
npm run build          # production build into dist/
npm run check:bundle   # fails if the main bundle grows past 100 kB gzipped
```

The home page's 3D is on by default. Build with `VITE_SCROLL_3D=false` to leave it out entirely (no three.js in the output); `node scripts/scroll3d-flag-check.mjs <outDir>` confirms that build is clean.

Browser checks run against a production build, in two terminals. They use Playwright's Chromium, or fall back to an installed Google Chrome:

```bash
npx playwright install chromium                    # first time only, if Chrome isn't installed
npm run preview -- --host 127.0.0.1 --port 4174    # terminal 1, after npm run build
npm run test:browser                               # terminal 2
```

They cover every route at desktop, tablet and mobile widths in both themes: one `h1` and one `main` per page, no horizontal overflow, no console errors, skip-link focus, the theme toggle, a mocked contact send (no real email goes out), the résumé PDF download, artwork delivery, font loading, and an axe-core accessibility scan (WCAG 2.2 A and AA). `node scripts/scroll3d-browser-check.mjs http://127.0.0.1:4174` checks the home page's 3D at 1440×900, 390×844 and 844×390: the live scene, and plain pictures for reduced motion, no WebGL and low-power devices.

Every check starts its browser through `scripts/lib/launch-browser.mjs`. The browser always runs headless and is closed in `finally`. If a run gets killed, the next run closes any browser it left behind.

## How it's built

```
src/
  pages/        one folder per route: About (home), Portfolio (work), CaseStudy, Resume, Contact, NotFound
  components/   Nav, Footer, ProjectCard, FeaturedStudy, ProjectImage
  data/         projects, case studies, profile and page metadata, kept out of the components
  assets/       self-hosted fonts, and photos (the single artwork library)
scripts/        artwork generation, route metadata, tests and browser checks
```

- **Fast first load.** Only the home page ships in the main bundle (about 82 kB gzipped, mostly React; routing is declarative, so the data router stays out). Every other route, the footer and the 404 page load on demand, the PDF library loads only when you click Download, and three.js and the 0.57 MB model load only when you scroll near the featured projects.
- **Right-sized images.** Originals stay in `src/assets/photos/`. The build writes 480, 800 and 1280 px WebP versions (up to 1920 px for case studies) into the git-ignored `src/assets/photos/generated/` folder, never upscales, and each image declares `sizes` for its layout.
- **Shareable routes.** Every route gets its own title, description and canonical link at build time, so shared links preview correctly before any JavaScript runs.
- **Self-hosted fonts.** Typography loads from the site itself, with no third-party font service.

## Continuous integration

Every push runs `.github/workflows/validate.yml`: lint, tests, build, the bundle budget, then the full Playwright browser suite. A separate security pipeline runs dependency audits and secret scanning, and CodeQL scans the code and the workflows.

## Contact

The quickest way to reach me is the [contact form](https://one2-react-portfolio.onrender.com/contact) or [PHTMGatt@gmail.com](mailto:PHTMGatt@gmail.com).
