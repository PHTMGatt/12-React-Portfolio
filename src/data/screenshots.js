// Canonical Portfolio Work-card visuals.
// Replace a file in src/assets/photos/ to update the Portfolio card and every
// matching repository README that references the same main-branch asset.
// npm run build/dev regenerates delivery variants from those approved originals.

import { artwork as generatedArtwork } from '../assets/photos/generated/index.js';

// `presentation` adds display hints. `fit: 'detail'` marks a cropped capture
// that is smaller than the frames it appears in: it is shown whole and centred
// instead of being cropped and enlarged to fill a 16:9 box.
const artwork = (filename, presentation) => {
  const image = generatedArtwork[filename];
  return image && presentation ? { ...image, ...presentation } : image;
};

export const screenshots = {
  'zombies-hub-2': artwork('Zombies Hub.png'),
  'fairway-finder': artwork('Fairway Finder.png'),
  mithrandir: artwork('Mithrandir.png'),
  // Mithrandir's usage panel (4:3), redrawn for clarity from a real capture; shown whole in the case-study gallery
  'mithrandir-usage': artwork('Mithrandir Usage Panel.png', { fit: 'detail' }),
  'war-oracle': artwork('War Oracle.png'),
  'clash-commander': artwork('Clash Commander.webp'),
  'clash-suite': artwork('Clash Suite.webp'),
  'raspbi-pilot': artwork('raspbi.png'),
  'captain-hook': artwork('Captain Hook.png'),
  'mern-book-search': artwork('Mern Book.png'),
  'daily-bytes': artwork('Daily Bytes.png'),
  'kanban-board': artwork('Kanban.png'),
  'candidate-search': artwork('Candidate Search.png'),
  'weather-app': artwork('Weather App.png'),
  'social-network-api': artwork('Social Network API.png'),
  'tech-quiz-tests': artwork('Tech Quiz.png'),
  // Same quiz app as 19, so the CI/CD card shares its capture.
  'ci-cd-quiz': artwork('Tech Quiz.png'),
  'banking-system': artwork('Banking System.webp'),
  'zombies-hub-1': artwork('Zombies Hub.png'),
  origins: artwork('Origins.png'),
  'mob-of-the-dead': artwork('MOTD.png'),
  'der-eisendrache': artwork('DE.png'),
  zetsubou: artwork('Zetsubou.png'),
  'gorod-krovi': artwork('GK.png'),
  revelations: artwork('Rev.png'),
  portfolio: artwork('Portfolio.png'),
};

// Held back from their cards: each of these pictures shows people, data or
// features the project does not have. The card shows its plain summary instead.
// The files stay, because repository READMEs load them by name. Take an id off
// this list only when a real capture has replaced its picture.
export const withheld = new Set([
  'mern-book-search', // category and year filters
  'candidate-search', // invented people and numbers
  'weather-app', // pressure and visibility readings
  'ci-cd-quiz', // login and API tests (shares the Tech Quiz picture)
  'tech-quiz-tests', // login and API tests
  'banking-system', // a transactions view
  'war-oracle', // roster buttons and a top-performers table
  'clash-commander', // commands that were never built
  'raspbi-pilot', // four pm2 processes; the installer sets up two systemd services
  'captain-hook', // old name, pull request and issue alerts
]);

export const screenshotFor = (id) => (withheld.has(id) ? null : screenshots[id] ?? null);
