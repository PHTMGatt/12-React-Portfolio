// Long-form case-study content, imported only by the case-study route so it
// stays out of the main bundle. Summaries live in ./caseStudies.js.

import { caseStudies } from './caseStudies';
import originsPhone from '../assets/showcases/guide-origins-phone.jpg';
import revelationsDesktop from '../assets/showcases/guide-revelations-desktop.jpg';

const stories = {
  'zombies-hub-2': {
    // Original release captures from Zombies Hub d26a7260, docs/images.
    gallery: [
      {
        src: originsPhone, width: 390, height: 844, fit: 'detail',
        map: 'Origins', view: 'on a phone',
        alt: 'Origins guide showing staff tabs, field notes and the first two quest steps.',
        caption: 'Players can open a staff guide or expand the next step during a round.',
        guide: 'https://zombies-hub-2-0.onrender.com/maps/origins',
      },
      {
        src: revelationsDesktop, width: 1440, height: 900, fit: 'detail',
        map: 'Revelations', view: 'on desktop',
        alt: 'Revelations guide with a twelve-step index beside the selected tombstone and engine instructions.',
        caption: 'The numbered index keeps the full quest in view while the selected step shows the order of play.',
        guide: 'https://zombies-hub-2-0.onrender.com/maps/revelations',
      },
    ],
    problem:
      'The earlier hub depended on standalone map guides hosted on separate Render services. Moving between maps meant jumping between independent deployments, with duplicated code, duplicated dependencies and repeated cold-start delays.',
    approach: [
      'Rebuilt the project as one React application with a single router, so each dedicated map guide loads as an internal route instead of a separate website.',
      'Organized the codebase into a main hub app, self-contained map modules and shared UI, with map CSS scoped per module so one guide cannot restyle another or the hub.',
      'Designed each guide around one question, “what do I do next?”, with short visual steps, puzzle solvers, boss references and video timestamps where seeing a location beats reading about it.',
      'Added a quality gate: source verification and a production compile on every pull request and every push to main, Render deploys only after CI passes, and every build writes build-info.json so the live site maps to an exact commit.',
      'Set up scheduled production smoke checks plus an on-demand desktop and mobile screenshot pass of the key pages for visual QA.',
    ],
    decisions: [
      {
        text: 'Seven guides with their own stylesheets share one page. A small PostCSS plugin prefixes each guide’s rules with its own wrapper at build time, and a test fails if a guide is missing from the list.',
        code: 'https://github.com/PHTMGatt/Zombies-Hub-2.0/blob/18aeaac2da3c99a3cef3d0d0686004b0d9f0180b/postcss.config.js',
      },
      {
        text: 'A guide you have already opened can still load without a connection. Pages ask the network first and fall back to the saved copy after four seconds; fingerprinted files come from the cache first. The trade-off is a cap of 400 saved files, with the oldest dropped.',
        code: 'https://github.com/PHTMGatt/Zombies-Hub-2.0/blob/18aeaac2da3c99a3cef3d0d0686004b0d9f0180b/public/sw.js',
      },
      {
        text: 'CI fails if the first-load JavaScript passes 115 kB gzipped. The limit lives in the code, so raising it is a visible change instead of a slow drift.',
        code: 'https://github.com/PHTMGatt/Zombies-Hub-2.0/blob/18aeaac2da3c99a3cef3d0d0686004b0d9f0180b/scripts/bundle-budget.mjs',
      },
    ],
    outcome:
      'One codebase and one hosting service replace a fleet of separate sites. Moving between maps no longer loads a separate website, each guide keeps its own visual identity, and releases follow a repeatable, verified pipeline.',
  },
  'fairway-finder': {
    problem:
      'Planning a golf trip usually means juggling separate tools for course details, driving directions, the weather on tee-off day and handicap math.',
    approach: [
      'Built secure sign-up and login with JSON Web Tokens, using React Context so the interface updates the moment auth state changes, with no page reloads.',
      'Integrated the Golf Course API for course search with tee-box ratings and slopes, saved straight to a trip itinerary.',
      'Added route planning with the Google Maps API, including amenities such as courses, fuel and rest areas along the way.',
      'Added Open-Meteo trip-date forecasts, a separate weather view with a Fahrenheit and Celsius toggle, and an 18-hole score differential based on gross score, course rating and slope.',
      'Trip and account data use Apollo GraphQL and MongoDB Atlas. Express routes handle course, map and weather requests. The app deploys to Render with GitHub Actions CI.',
    ],
    decisions: [
      {
        text: 'The free golf course API key allows about 35 requests a day, so the server keeps searches for up to a day and course details for up to a week. The trade-off: the cache lives in memory, so a restart empties it.',
        code: 'https://github.com/PHTMGatt/Fairway-Finder/blob/04129cc43592cc04aaf14a67817a1aee33a8d62f/server/src/routes/golfRoutes.ts',
      },
      {
        text: 'No account needed: “See a sample round” opens a private demo that expires after 24 hours. MongoDB deletes it with indexes limited to guest records, so a real account cannot match, and a sweep every 15 minutes backs them up.',
        code: 'https://github.com/PHTMGatt/Fairway-Finder/blob/04129cc43592cc04aaf14a67817a1aee33a8d62f/server/src/utils/guestCleanup.ts',
      },
      {
        text: 'The score differential math lives in one small file with its own tests. Gross score, course rating and slope are checked against allowed ranges before anything is calculated.',
        code: 'https://github.com/PHTMGatt/Fairway-Finder/blob/04129cc43592cc04aaf14a67817a1aee33a8d62f/client/src/pages/Handicap/handicapMath.ts',
      },
    ],
    outcome:
      'A single-page app that replaces four separate planning tools, with a responsive interface that works on the phone in your golf bag.',
  },
  'daily-bytes': {
    problem:
      'Gaming and PC-hardware news is spread across general news sites and noisy feeds. I wanted one dashboard built around the topics I actually follow (games, Witcher and CDPR, NVIDIA RTX and AMD Radeon, GPU, RAM and SSD pricing) that could use a news API without ever putting its key in the browser.',
    approach: [
      'A React and TypeScript client (Vite) talks only to an Express and TypeScript server. The server proxies Mediastack with the key held in an environment variable, so no provider key reaches the browser or the repo.',
      'When Mediastack is rate limited, failing or empty, free RSS feeds (IGN, PC Gamer, GameSpot, Eurogamer and others) fill in. A 15-minute bounded cache with a stale-cache fallback means a provider hiccup does not have to blank the page.',
      'Server-side relevance ranking and deduplication handle keyword matches, duplicate headlines and URLs, and freshness. Gaming and Tech hubs, global search, trending and category feeds all have real loading, error, empty, retry and pagination states.',
      'Reader accounts use MongoDB Atlas, bcrypt-hashed passwords (cost 12) and 12-hour signed JWTs, with saved articles protected by a per-user unique URL. A one-click demo session is issued by the server, so visitors can try it without signing up.',
      'Abuse limits and checks: rate limits on login, register, demo and news routes, a 100 KB request cap, a restrictive set of security headers, and a gated build that runs the client and server tests, with CI running secret scanning and a dependency audit on every pull request.',
    ],
    decisions: [
      {
        text: 'When several visitors ask for the same feed at once, they share one call to the news provider instead of each spending quota.',
        code: 'https://github.com/PHTMGatt/The-Daily-Bytes/blob/a6ced6d679591ebc4cce9a8dd25e168ecc55e3c4/server/src/lib/inflightRequests.ts',
      },
      {
        text: 'After the provider fails, the server leaves it alone for 30 seconds, doubling up to 10 minutes. A search rejected as invalid does not start that pause, so one invalid search cannot pause the feed for everyone.',
        code: 'https://github.com/PHTMGatt/The-Daily-Bytes/blob/a6ced6d679591ebc4cce9a8dd25e168ecc55e3c4/server/src/lib/providerCooldown.ts',
      },
      {
        text: 'Each demo start gets its own guest identity, and saved articles belong to that identity. The session lasts 24 hours.',
        code: 'https://github.com/PHTMGatt/The-Daily-Bytes/blob/a6ced6d679591ebc4cce9a8dd25e168ecc55e3c4/server/src/lib/authSession.ts',
      },
    ],
    outcome:
      'A live dashboard on Render with a demo session that needs no sign-up, and fallbacks that can keep stories on the page when the main news provider fails.',
    currentStatus:
      'Live on Render’s free plan, so the first visit after a quiet spell can take up to a minute to wake up. The repository is a fork of n6dd’s The-Daily-Bytes and keeps the original author’s commits.',
  },
  'clash-automation': {
    problem:
      'Competitive clans were checking war progress by hand and moderating busy servers manually, and running every bot as its own hosted service duplicated infrastructure cost.',
    approach: [
      'War Oracle polls the Clash of Clans API on a fixed interval and saves the latest war snapshot. Slash commands post who still has attacks left, plus stars, destruction and missed attacks.',
      'Each time threshold fires once per war, and only while someone still has attacks left, so the channel is not spammed. That memory resets if the bot restarts, so a restart can repeat an alert.',
      'War Oracle handles war alerts and basic permission-gated Discord channel lockdown, unlock, own-message cleanup and /whoami commands.',
      'raspbi-pilot installs separate hardened systemd units for Legacy Bot and War Oracle on a Raspberry Pi; no confirmed Pi live runtime yet.',
    ],
    outcome:
      'Automated, low-noise war oversight and server operations for clan leadership, designed so two independently maintained bots can run as separate services instead of each needing its own paid host.',
    currentStatus:
      'Clash Commander and Captain Hook have been superseded by War Oracle and Legacy Bot. The two-service Raspberry Pi installation is documented, but production Pi operation is not yet verified.',
  },
  '3d-modding-showcase': {
    problem:
      'My game mods and 3D models lived as Blender files, screenshots and zip archives. None of those let a visitor turn a model around, compare versions, or read what a mod actually changes.',
    approach: [
      'A React and Vite gallery with filters by game, project, asset type and rights. Each model opens in an interactive viewer with three lighting setups, exposure control and markers that explain its parts.',
      'Panels built for each kind of work: a side-by-side comparison of a Witcher-themed RAM module, from my base model to the version a commissioned designer finished, and stat cards with the XML changes behind a Witcher 3 armor mod.',
      'Remasters of my Dragon & Ivory set, made with Meshy AI, sit behind a v1 / v2 toggle next to the originals. Every asset is labelled as my own work, commissioned, AI-generated or third-party, and an automated test fails if a private one reaches the production build.',
      'A Node script runs Blender without its interface to prepare models for the web: it bakes shading into the texture, reduces the triangle count, compresses with Draco and WebP, and lowers the texture size until the file fits its limit.',
      'The 3D viewer is only downloaded when someone opens a model, which cut the first load of JavaScript from about 320 kB to 56 kB gzipped when I made the change.',
    ],
    outcome:
      'One gallery that brings together modding, 3D assets and front-end engineering, with every public model under 8 MB and clear credit for anything I did not make alone.',
    currentStatus:
      'In private development while I review the third-party content. The repository is private and there is no public demo yet.',
  },
};

// Full case study: the summary merged with its story, or undefined if unknown.
export const getCaseStudy = (slug) => {
  const summary = caseStudies.find((study) => study.slug === slug);
  return summary && { ...summary, ...stories[slug] };
};
