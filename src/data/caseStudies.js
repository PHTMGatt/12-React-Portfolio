// Case-study summaries: everything the home page and the Work page show.
// The long-form story (problem, approach, outcome, current status) lives in
// ./caseStudyStories.js so it only loads with the case-study route.
// Descriptions are drawn from each project's own README so they stay factual.

// Case-study artwork comes from the same canonical Portfolio image library used
// by Work cards. Each image is imported on its own so the home page bundle
// carries only these four, not the whole Work library (see screenshots.js).
import zombiesHubArt from '../assets/photos/generated/Zombies Hub.png.js';
import fairwayFinderArt from '../assets/photos/generated/Fairway Finder.png.js';
import dailyBytesArt from '../assets/photos/generated/Daily Bytes.png.js';
import clashSuiteArt from '../assets/photos/generated/Clash Suite.webp.js';

export const caseStudies = [
  {
    slug: 'zombies-hub-2',
    featured: true,
    kicker: 'Front-end architecture · CI/CD',
    title: 'Zombies Hub 2.0',
    tagline: 'Step-by-step guides to the hidden quests in Call of Duty Zombies: seven guides in one React app, made to be read on a phone mid-game.',
    image: zombiesHubArt,
    imageAlt: 'Zombies Hub home page with featured guide cards for Origins, Revelations and Mob of the Dead.',
    role: 'Solo project: architecture, UI, content, CI and deployment.',
    stack: ['React', 'Vite', 'React Router', 'GitHub Actions', 'Render'],
    links: [
      { label: 'Source on GitHub', href: 'https://github.com/PHTMGatt/Zombies-Hub-2.0', primary: true },
      { label: 'Live site', href: 'https://zombies-hub-2-0.onrender.com/' },
    ],
    highlights: [
      { value: '7', label: 'dedicated map guides in one app' },
      { value: '1', label: 'router, codebase and Render service' },
      { value: 'CI', label: 'gated deploys with production smoke checks' },
    ],
  },
  {
    slug: 'fairway-finder',
    featured: true,
    kicker: 'Full-stack · MERN + GraphQL',
    title: 'Fairway Finder',
    tagline: 'A golf trip planner that puts courses, routes, weather and handicaps in one app.',
    image: fairwayFinderArt,
    imageAlt: 'Fairway Finder home page with a Start a Round button and a link to see a sample round.',
    role: 'Primary developer on a five-person project.',
    stack: ['React', 'TypeScript', 'Apollo GraphQL', 'Node.js', 'Express', 'MongoDB', 'JWT', 'Google Maps API'],
    links: [
      { label: 'Source on GitHub', href: 'https://github.com/PHTMGatt/Fairway-Finder', primary: true },
      { label: 'Live site', href: 'https://fairway-finder.onrender.com' },
    ],
    highlights: [
      { value: '3', label: 'provider integrations for tee data, maps and weather' },
      { value: '5', label: 'people on the project; I am the primary developer' },
      { value: 'JWT', label: 'auth with instant, reload-free UI updates' },
    ],
  },
  {
    slug: 'daily-bytes',
    featured: true,
    kicker: 'Full-stack · React + Express',
    title: 'The Daily Bytes',
    tagline: 'A gaming and tech news dashboard with a server-side news proxy, MongoDB reader accounts and a one-click demo.',
    image: dailyBytesArt,
    imageAlt: 'Gaming news dashboard with game and topic filters above a lead GTA 6 story.',
    role: 'One of the developers on the original 2025 class project (n6dd’s The-Daily-Bytes). In my own fork I turned it into a gaming and tech dashboard, moved accounts to MongoDB and news calls behind the server, and added the tests and CI.',
    stack: ['React', 'TypeScript', 'Vite', 'Express', 'MongoDB Atlas', 'Mediastack', 'Render'],
    links: [
      { label: 'Source on GitHub', href: 'https://github.com/PHTMGatt/The-Daily-Bytes', primary: true },
      { label: 'Live site', href: 'https://the-daily-bytes-o4jo.onrender.com' },
    ],
    highlights: [
      { value: '15 min', label: 'bounded news cache, with a stale-cache fallback' },
      { value: 'RSS', label: 'free feed fallback when the news API is rate limited or empty' },
      { value: '0', label: 'provider keys in the browser: every call goes through the server' },
    ],
  },
  {
    slug: 'clash-automation',
    kicker: 'Automation · Discord bots',
    title: 'Clash of Clans Discord Suite',
    tagline: 'War intelligence and server operations bots, each designed to run as its own service.',
    image: clashSuiteArt,
    imageAlt: 'Illustration of Clash of Clans troops outside a fortress beside a server rack bearing the Discord logo.',
    role: 'Designed and built all three projects: two bots and the installer that sets them up as services.',
    stack: ['Node.js', 'discord.js', 'Clash of Clans API', 'systemd', 'Raspberry Pi'],
    links: [
      { label: 'War Oracle on GitHub', href: 'https://github.com/PHTMGatt/Clash-Commander-Bot', primary: true },
      { label: 'Legacy Bot on GitHub', href: 'https://github.com/PHTMGatt/Discord-Legacy-Bot' },
      { label: 'raspbi-pilot on GitHub', href: 'https://github.com/PHTMGatt/raspbi-pilot' },
    ],
    highlights: [
      { value: '2', label: 'independent Discord bots; the installer defines a systemd service for each' },
      { value: '1×', label: 'each alert threshold fires once per war, unless the bot restarts' },
      { value: '4', label: 'moderator commands that check Discord permissions before they run' },
    ],
  },
];

export const featuredCaseStudies = caseStudies.filter((study) => study.featured);
export const listedCaseStudies = caseStudies.filter((study) => !study.unlisted);
