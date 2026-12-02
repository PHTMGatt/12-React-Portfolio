import { landingOrder, nextMove, pieceStart } from './fall.js';
import './falling.css';

// Words and letters that fall into place as the reader scrolls down, and lift
// out again on the way back up. Scrolling starts a fall; it then runs at its
// own speed. (Tied to the scroll position, the page would move up faster than
// the letters come down, and they would seem to rise.)
//
// The page's own text is never split up or changed. While a block falls its
// text is see-through, and copies of its letters or words fall to exactly
// where the browser drew the real ones. When they land the copies go. So
// screen readers, search, copying, links and line breaks all stay normal, and
// text at rest is ordinary sharp text. With reduced motion nothing happens.

const REDUCED = '(prefers-reduced-motion: reduce)';

// What falls, and as what. `whole` blocks drop their children in one piece.
const TITLE = '.section-title, .featured-study__title';
const PARTS = [
  [TITLE, 'letter'],
  ['.eyebrow, .section-lede, .featured-study__tagline, .featured-study__role', 'word'],
  ['.featured-study__stats, .chip-list, .featured-study__actions', 'whole'],
];

// The small line above a title falls with the title, but lands after it, so
// the letters have clear space to fall through.
const ABOVE = '.eyebrow';
const ABOVE_WAIT = 620;
// Other text starts at most this far above its own block, clear of the text
// before it.
const GAP = 10;
// Beside its picture, a title can start this far above its row. The space
// between rows is never smaller than this.
const ROW_ROOM = 50;

// Anything with a hyphen can break across lines there, so it is split there.
const SPLIT = { letter: /\S/gu, word: /[^\s-]+-*|-+/gu };

const place = (x, y, z, flip, spin) =>
  `translate(${x}px, ${y}px) perspective(900px) translateZ(${z}px) rotateX(${flip}deg) rotateZ(${spin}deg)`;

// Comes down quickly at first, slows, and settles into place. One soft move:
// no impact and no bounce.
const frames = ({ x, y, z, flip, spin }) => [
  { offset: 0, opacity: 0, transform: place(x, y, z, flip, spin), easing: 'cubic-bezier(0.16, 0.8, 0.28, 1)' },
  { offset: 0.35, opacity: 1 },
  { offset: 1, opacity: 1, transform: place(0, 0, 0, 0, 0) },
];

// Copies of a block's letters or words, exactly over the real ones.
function copyText(block, kind, layer) {
  const origin = layer.getBoundingClientRect();
  const range = document.createRange();
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  const found = [];
  const add = (node, start, text, split) => {
    range.setStart(node, start);
    range.setEnd(node, start + text.length);
    const rects = range.getClientRects();
    if (rects.length > 1 && split !== 'letter') {
      // A long word the browser broke in two: use its letters.
      for (const one of text.matchAll(SPLIT.letter)) add(node, start + one.index, one[0], 'letter');
    } else if (rects.length) {
      found.push({ text, rect: rects[0], style: getComputedStyle(node.parentElement) });
    }
  };
  while (walker.nextNode()) {
    const node = walker.currentNode;
    for (const one of node.data.matchAll(SPLIT[kind])) add(node, one.index, one[0], kind);
  }
  // Everything is measured before anything is added to the page.
  return found.map(({ text, rect, style }) => {
    const copy = document.createElement('span');
    copy.className = 'fall-piece';
    copy.textContent = text;
    Object.assign(copy.style, {
      left: `${rect.left - origin.left}px`,
      top: `${rect.top - origin.top}px`,
      height: `${rect.height}px`,
      lineHeight: `${rect.height}px`,
      color: style.color,
      fontFamily: style.fontFamily,
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
      fontStyle: style.fontStyle,
      letterSpacing: style.letterSpacing,
      textTransform: style.textTransform,
    });
    return { element: copy, rect };
  });
}

export function startFalling(section) {
  const reduced = window.matchMedia(REDUCED);
  const shelf = section.querySelector('.shelf__stage');
  const groups = [
    ...section.querySelectorAll(':scope > .section-header, .shelf__panel'),
    ...section.querySelectorAll('.featured3d-root > .featured-study > .featured-study__content'),
  ];
  const layers = [];
  const blocks = [];
  let frame = 0;
  let width = window.innerWidth;

  for (const group of groups) {
    const layer = document.createElement('span');
    layer.className = 'fall-layer';
    layer.setAttribute('aria-hidden', 'true');
    group.append(layer);
    layers.push(layer);
    // Nothing starts higher than this: the bottom of the picture when that is
    // above the text, otherwise a little above the row, or the section's top
    // for its heading.
    const picture = group.matches('.shelf__panel') ? shelf : group.previousElementSibling;
    const ceiling = () => {
      if (group.matches('.section-header')) return section.getBoundingClientRect().top;
      const above = picture.getBoundingClientRect().bottom;
      return above <= group.getBoundingClientRect().top ? above : group.parentElement.getBoundingClientRect().top - ROW_ROOM;
    };
    for (const [selector, kind] of PARTS) {
      for (const element of group.querySelectorAll(selector)) {
        const above = element.matches(ABOVE);
        blocks.push({
          element,
          kind,
          layer,
          ceiling: kind === 'letter' ? ceiling : () => element.getBoundingClientRect().top - GAP,
          // What decides when it falls, and how long it waits after that.
          anchor: (above && group.querySelector(TITLE)) || element,
          wait: above ? ABOVE_WAIT : 0,
          placed: true,
          moves: null,
          copies: [],
        });
      }
    }
  }

  // Straight to in place, or to waiting, with no movement.
  const settle = (block, placed) => {
    block.moves?.forEach((move) => {
      move.onfinish = null;
      move.cancel();
    });
    block.copies.forEach((copy) => copy.remove());
    block.moves = null;
    block.copies = [];
    block.placed = placed;
    block.element.classList.remove('fall-moving');
    block.element.classList.toggle('fall-waiting', !placed);
  };

  const move = (block, down) => {
    // Already moving: turn round from where it is.
    if (block.moves) {
      block.placed = down;
      block.moves.forEach((one) => one.reverse());
      return;
    }
    const { element, kind, layer } = block;
    // The text of a project that is not the chosen one is hidden.
    if (getComputedStyle(element).visibility === 'hidden') {
      settle(block, down);
      return;
    }
    const top = block.ceiling();
    const pieces =
      kind === 'whole'
        ? [...element.children].map((child) => ({ element: child, rect: child.getBoundingClientRect() }))
        : copyText(element, kind, layer);
    pieces.sort(landingOrder);
    if (!pieces.length) {
      settle(block, down);
      return;
    }
    if (kind !== 'whole') {
      block.copies = pieces.map((piece) => piece.element);
      layer.append(...block.copies);
      element.classList.add('fall-moving');
    }
    element.classList.remove('fall-waiting');
    block.placed = down;
    block.moves = pieces.map((piece, i) => {
      // Half a letter's height is kept clear, for its tumble.
      const room = piece.rect.top - top - (kind === 'letter' ? piece.rect.height / 2 : 0);
      const start = pieceStart(kind, { i, count: pieces.length, room });
      const one = piece.element.animate(frames(start), {
        delay: block.wait + start.delay,
        duration: start.time,
        fill: 'both',
      });
      if (!down) one.reverse();
      return one;
    });
    const finished = () => {
      if (block.moves?.every((one) => one.playState === 'finished')) settle(block, block.placed);
    };
    block.moves.forEach((one) => {
      one.onfinish = finished;
    });
  };

  const update = () => {
    frame = 0;
    if (reduced.matches) return;
    const viewHeight = window.innerHeight;
    // All the measuring comes first, so the page is laid out only once.
    const boxes = blocks.map((block) => block.anchor.getBoundingClientRect());
    blocks.forEach((block, i) => {
      const { top, bottom } = boxes[i];
      const next = nextMove({ placed: block.placed, top, bottom, viewHeight });
      if (next === 'set') settle(block, true);
      else if (next === 'fall') move(block, true);
      else if (next === 'lift' && !block.element.contains(document.activeElement)) {
        // Off the screen there is nothing to see.
        if (top > viewHeight) settle(block, false);
        else move(block, false);
      }
    });
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  // Text that is already on the screen stays; only text further down waits.
  const reset = () => {
    for (const block of blocks) {
      settle(block, reduced.matches || block.anchor.getBoundingClientRect().top < window.innerHeight);
    }
  };
  // The copies only fit the line breaks they were made for. Phones change the
  // height of the page as their toolbars move, which changes no line breaks.
  const onResize = () => {
    if (window.innerWidth !== width) {
      width = window.innerWidth;
      for (const block of blocks) if (block.moves) settle(block, block.placed);
    }
    schedule();
  };
  // Whatever has keyboard focus is always in place.
  const onFocus = (event) => {
    for (const block of blocks) if (block.element.contains(event.target)) settle(block, true);
  };

  reset();
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', onResize);
  section.addEventListener('focusin', onFocus);
  reduced.addEventListener('change', reset);
  return () => {
    if (frame) cancelAnimationFrame(frame);
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', onResize);
    section.removeEventListener('focusin', onFocus);
    reduced.removeEventListener('change', reset);
    for (const block of blocks) settle(block, true);
    for (const layer of layers) layer.remove();
  };
}
