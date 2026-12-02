// The colour of each project case's edges, from its own screenshot.
const EDGES = { 'zombies-hub-2': '#0f3442', 'fairway-finder': '#0f4429', 'daily-bytes': '#7d1230' };

export const edgeColour = (slug) => EDGES[slug] || '#15243a';
