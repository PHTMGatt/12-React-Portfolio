// Who gets the live armour display and who keeps the row's normal image. Pure,
// so the node tests cover it directly.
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
