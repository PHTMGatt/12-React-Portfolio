// The parts of a project's screenshot that stand off it in layers
// (LayeredScreen.jsx). No DOM here, so the node tests cover it directly.
//
// Each part is measured on the full-size picture, in its pixels:
// [left, top, right, bottom]. `floor` is the height of what the part stands
// on and `lift` how far it rises above that, in pixels on a 620px-wide
// picture. `round` is its corner radius in the picture's pixels. `touch`
// parts rise a little more under the pointer.
export const SCREENS = {
  'zombies-hub-2': {
    width: 1672,
    height: 941,
    parts: [
      { name: 'hero', rect: [181, 137, 1503, 640], floor: 0, lift: 15, round: 16 },
      { name: 'stats', rect: [1028, 548, 1450, 620], floor: 15, lift: 16, round: 10 },
      { name: 'button', rect: [255, 553, 468, 601], floor: 15, lift: 24, round: 10 },
      { name: 'origins', rect: [175, 743, 608, 905], floor: 0, lift: 32, round: 12, touch: true },
      { name: 'revelations', rect: [628, 743, 1057, 905], floor: 0, lift: 32, round: 12, touch: true },
      { name: 'mob-of-the-dead', rect: [1076, 743, 1509, 905], floor: 0, lift: 32, round: 12, touch: true },
    ],
  },
};

const share = (value) => `${(value * 100).toFixed(4)}%`;

// Where a part sits on the picture (`box`), how to place a full copy of the
// picture inside it so the part shows exactly its own pixels (`picture`), and
// its corners, all as shares so they hold at any size.
export function cut({ rect: [left, top, right, bottom], round = 0 }, width, height) {
  const w = right - left;
  const h = bottom - top;
  return {
    box: { left: share(left / width), top: share(top / height), width: share(w / width), height: share(h / height) },
    picture: { left: share(-left / w), top: share(-top / h), width: share(width / w), height: share(height / h) },
    corners: `${share(round / w)} / ${share(round / h)}`,
  };
}

// The eye never strays too far from the picture, so a very wide or tall
// window cannot stretch the view of it.
export const inside = (value, size) => Math.min(size * 2.2, Math.max(-size * 1.2, value));
