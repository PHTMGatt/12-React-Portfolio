// Case-study summaries: everything the home page and the Work page show.
// The long-form story (problem, approach, outcome, current status) lives in
// ./caseStudyStories.js so it only loads with the case-study route.
// Descriptions are drawn from each project's own README so they stay factual.

// Case-study artwork comes from the same canonical Portfolio image library used
// by Work cards. Each image is imported on its own so the home page bundle
// carries only these four, not the whole Work library (see screenshots.js).
import zombiesHubArt from '../assets/photos/generated/Zombies Hub.png.js';
import fairwayFinderArt from '../assets/photos/generated/Fairway Finder.png.js';
import mithrandirArt from '../assets/photos/generated/Mithrandir.png.js';
import clashSuiteArt from '../assets/photos/generated/Clash Suite.webp.js';

export const caseStudies = [
  {
    slug: 'zombies-hub-2',
    featured: true,
    kicker: 'Front-end architecture · CI/CD',
    title: 'Zombies Hub 2.0',
    tagline: 'Six separate guide sites and a new Shadows of Evil guide, in one fast React app.',
    image: zombiesHubArt,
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
    slug: 'mithrandir',
    featured: true,
    kicker: 'AI orchestration · Personal command center',
    title: 'Mithrandir',
    tagline: 'My personal AI command center: one chat that runs Claude Code across every project, remembers what matters in MongoDB and works inside my usage limits.',
    image: mithrandirArt,
    role: 'Sole designer and builder: architecture, orchestration, memory model and interface, built with Claude Code. Currently parked.',
    stack: ['React', 'TypeScript', 'Node.js', 'Claude Code', 'MongoDB Atlas', 'CircleCI', 'MCP'],
    // The repository is private, so there is no public link to offer.
    links: [],
    sourceNote: 'The source code is in a private repository.',
    highlights: [
      { value: '1 chat', label: 'orchestrating an isolated Claude Code worker per repository' },
      { value: '5h · 7d', label: 'real usage readings that schedule work around the limits' },
      { value: 'α → β', label: 'session rollover: a long chat hands off to a fresh session and keeps going' },
    ],
  },
  {
    slug: 'clash-automation',
    kicker: 'Automation · Discord bots',
    title: 'Clash of Clans Discord Suite',
    tagline: 'War intelligence and server operations bots, each designed to run as its own service.',
    image: clashSuiteArt,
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
