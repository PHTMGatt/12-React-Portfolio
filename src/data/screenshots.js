// Canonical Portfolio Work-card visuals.
// Replace a file in src/assets/photos/ to update the Portfolio card and every
// matching repository README that references the same main-branch asset.
// npm run build/dev regenerates delivery variants from those approved originals.

import { artwork as generatedArtwork } from '../assets/photos/generated/index.js';

// `presentation` adds display hints. `fit: 'detail'` marks a cropped capture
// that is smaller than the frames it appears in: it is shown whole and centred
// instead of being cropped and enlarged to fill a 16:9 box. `illustration: true`
// marks a drawn picture that shows screens, people or features the project does
// not have, or not in that form: the card says "Illustration" on the picture.
// Take the mark off only when a real capture has replaced the picture.
const artwork = (filename, presentation) => {
  const image = generatedArtwork[filename];
  return image && presentation ? { ...image, ...presentation } : image;
};

export const screenshots = {
  'zombies-hub-2': artwork('Zombies Hub.png'),
  'fairway-finder': artwork('Fairway Finder.png', { illustration: true }),
  mithrandir: artwork('Mithrandir.png'),
  // Mithrandir's usage panel (4:3), redrawn for clarity from a real capture; shown whole in the case-study gallery
  'mithrandir-usage': artwork('Mithrandir Usage Panel.png', { fit: 'detail' }),
  'war-oracle': artwork('War Oracle.png', { illustration: true }),
  'clash-commander': artwork('Clash Commander.webp', { illustration: true }),
  'clash-suite': artwork('Clash Suite.webp'),
  'raspbi-pilot': artwork('raspbi.png', { illustration: true }),
  'captain-hook': artwork('Captain Hook.png', { illustration: true }),
  'mern-book-search': artwork('Book Search Live.png'),
  'daily-bytes': artwork('Daily Bytes.png'),
  'kanban-board': artwork('Kanban.png'),
  'candidate-search': artwork('Candidate Search.png', { illustration: true }),
  'weather-app': artwork('Weather App.png', { illustration: true }),
  'social-network-api': artwork('Social Network API.png'),
  // Real output of the component tests, the running quiz, and the bank program
  // taking one deposit. Cropped, not redrawn.
  'tech-quiz-tests': artwork('Tech Quiz Test Run.png'),
  'ci-cd-quiz': artwork('Tech Quiz Live.png'),
  'banking-system': artwork('Banking System Run.png'),
  'zombies-hub-1': artwork('Zombies Hub.png'),
  origins: artwork('Origins.png'),
  'mob-of-the-dead': artwork('MOTD.png'),
  'der-eisendrache': artwork('DE.png'),
  zetsubou: artwork('Zetsubou.png'),
  'gorod-krovi': artwork('GK.png'),
  revelations: artwork('Rev.png'),
  portfolio: artwork('Portfolio.png', { illustration: true }),
  '3d-modding-showcase': artwork('3D Modding Showcase.webp'),
};

export const screenshotFor = (id) => screenshots[id] ?? null;
