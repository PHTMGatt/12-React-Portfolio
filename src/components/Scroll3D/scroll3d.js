// Pure helpers for the scroll-driven 3D section. No DOM or three.js here, so
// the node tests can cover them directly.

// Decide whether this visitor gets the live WebGL scene or the static image.
// Anything that suggests the scene would be unwelcome or slow wins: a reduced
// motion preference, no WebGL, a data saver, a very slow connection, or a
// low-power device (under 4 cores or under 4 GB of memory, as reported).
export function chooseMode({
  reducedMotion = false,
  webgl = false,
  saveData = false,
  effectiveType = '',
  hardwareConcurrency,
  deviceMemory,
} = {}) {
  if (reducedMotion) return { mode: 'static', reason: 'reduced-motion' };
  if (!webgl) return { mode: 'static', reason: 'no-webgl' };
  if (saveData) return { mode: 'static', reason: 'save-data' };
  if (effectiveType === 'slow-2g' || effectiveType === '2g') return { mode: 'static', reason: 'slow-network' };
  if (typeof hardwareConcurrency === 'number' && hardwareConcurrency < 4) return { mode: 'static', reason: 'low-power' };
  if (typeof deviceMemory === 'number' && deviceMemory < 4) return { mode: 'static', reason: 'low-power' };
  return { mode: 'live', reason: 'capable' };
}

const clamp01 = (value) => Math.min(1, Math.max(0, value));

// How far the reader is through the pinned part of the section: 0 when its top
// reaches the top of the sticky area, 1 when its bottom reaches the bottom.
export function sectionProgress(top, height, viewport, offset = 0) {
  const travel = height - (viewport - offset);
  if (travel <= 0) return 0;
  return clamp01((offset - top) / travel);
}

// Which of the copy beats is current for a given progress.
export function activeBeat(progress, beats = 3) {
  return Math.min(beats - 1, Math.floor(clamp01(progress) * beats));
}

const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

// Model pose for a given progress. The katana starts tilted with its edge to
// the viewer, turns a half revolution about its length and settles level, so
// the scroll reads as one continuous move.
export function poseAt(progress) {
  const p = smooth(clamp01(progress));
  return {
    rotX: mix(-0.35, Math.PI * 0.92, p),
    rotY: mix(-0.55, 0.18, p),
    rotZ: mix(0.62, 0.08, p),
    scale: mix(0.92, 1.08, p),
  };
}
