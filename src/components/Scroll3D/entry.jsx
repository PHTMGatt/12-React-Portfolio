// The home page's 3D: the faint katana behind the featured rows, and the armour
// that comes together in the last row. vite.config.js points the
// `scroll3d-entry` alias here unless the build sets VITE_SCROLL_3D=false.
// Both parts are small; three.js and the models are fetched later, and only for
// visitors whose device and settings suit them.
export { default as KatanaBackdrop } from '../KatanaBackdrop/KatanaBackdrop';
export { default as ShowcaseRow } from '../ArmourShowcase/ArmourShowcase';
