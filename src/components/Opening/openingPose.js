// The helmet's path down the top of the home page, as plain numbers.
//
// It starts beside the headline (`from`) and ends beside the "Selected work"
// heading (`to`). Both are boxes in screen pixels: { x, y } is the centre and
// `size` is the helmet's height. In between the page keeps scrolling normally
// while the helmet hangs in place, so the edge between the two sections slides
// up behind it.

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const mix = (a, b, t) => a + (b - a) * t;
// Slow at both ends, so it neither jumps off its mark nor slams into the next.
export const ease = (t) => t * t * t * (t * (6 * t - 15) + 10);

// 0 at the top of the page, 1 once the page has scrolled `travel` pixels.
export const scrollProgress = (scroll, travel) => (travel > 0 ? clamp01(scroll / travel) : 0);

// Where it faces, in radians. At rest it looks a little toward the text beside
// it; on the way down it makes one full turn.
const REST = { yaw: -0.42, pitch: 0.05 };
const LAND = { yaw: -0.5 - Math.PI * 2, pitch: 0.02 };

// turns: false on phones, where the helmet stays in its own slot and only
// turns partway as it scrolls past.
export function openingPose(progress, from, to, { turns = true } = {}) {
  const p = clamp01(progress);
  if (!turns) {
    return {
      x: from.x,
      y: from.y,
      size: from.size,
      yaw: mix(REST.yaw, 0.6, p),
      pitch: mix(REST.pitch, 0.16, p),
      roll: 0,
      // There is text right below it.
      shadow: 0,
    };
  }
  const t = ease(p);
  // Nearest the reader as the section edge passes behind it.
  const near = Math.sin(Math.PI * p);
  return {
    x: mix(from.x, to.x, t),
    y: mix(from.y, to.y, t),
    size: mix(from.size, to.size, t) * (1 + 0.08 * near),
    // The turn starts late: the face is still showing as the edge goes by.
    yaw: mix(REST.yaw, LAND.yaw, ease(clamp01((p - 0.14) / 0.86))),
    pitch: mix(REST.pitch, LAND.pitch, t) + 0.2 * near,
    roll: 0.07 * Math.sin(2 * Math.PI * p),
    // Gone before the section edge passes: it belongs to the hero.
    shadow: 1 - ease(clamp01(p / 0.32)),
  };
}
