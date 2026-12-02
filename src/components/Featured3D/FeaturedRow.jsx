import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import ProjectImage from '../ProjectImage/ProjectImage';
import { FeaturedStudyContent } from '../FeaturedStudy/FeaturedStudy';
import { HEADER, rowProgress } from './featured3d.js';
import {
  FRAME,
  PERSPECTIVE,
  SETTLE_AT,
  anchorOffset,
  arriveFrom,
  coverFit,
  eyePoint,
  eyeRange,
  fitStrength,
  liftHeight,
  pieceBox,
  piecePose,
  pieceRise,
  poseTransform,
  rowTravel,
  shaped,
} from './rows.js';

// A featured row whose screenshot comes apart in depth as it scrolls in. The
// row is the normal FeaturedStudy row: same image, same link, same text. Over
// the image sit copies of a few of its own parts (see rows.js). They start
// lifted off the picture and come down into it with the scroll; once they are
// down they are hidden, and the row is the plain image.
//
// Everything is ordinary HTML moved with CSS transforms. The pieces are
// decoration: hidden from assistive technology, never focusable, and they
// never take a click, so the image link under them works as before. With
// reduced motion, before the image has loaded, or if it fails, there are no
// pieces at all.

// How quickly the pose catches up with the scroll position, in milliseconds.
const FOLLOW_MS = 110;
// Phones and tablets stack the image above the text.
const STACKED = '(max-width: 900px)';
// Below this share of its full move a row is not worth lifting.
const MIN_STRENGTH = 0.3;

const reducedMotion = () => (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) ?? false;

const radius = (value, scale) => {
  const corner = (one) => (one === FRAME ? 'calc(var(--radius-lg) - 1px)' : `${Math.round(one * scale)}px`);
  return Array.isArray(value) ? value.map(corner).join(' ') : corner(value || 0);
};

function Piece({ piece, pieces, source }) {
  const riders = pieces.filter((other) => other.on === piece.id);
  return (
    <div className="featured3d-piece" data-piece={piece.id}>
      {piece.step && <div className="featured3d-cast" data-cast={piece.id} />}
      <div className="featured3d-face" data-face={piece.id}>
        <img {...source} alt="" decoding="sync" draggable={false} />
        {riders.map((rider) => (
          <Under key={rider.id} piece={rider} />
        ))}
        {piece.step && <div className="featured3d-edge" data-edge={piece.id} />}
      </div>
      {riders.map((rider) => (
        <Piece key={rider.id} piece={rider} pieces={pieces} source={source} />
      ))}
    </div>
  );
}

// What a lifted piece leaves on the surface under it: a plain plate where it
// was, and its shadow.
const Under = ({ piece }) => (
  <>
    <div className="featured3d-plate" data-plate={piece.id} />
    <div className="featured3d-shade" data-shade={piece.id} />
  </>
);

export default function FeaturedRow({ study, index = 0, row }) {
  const shotRef = useRef(null);
  // The file the browser chose for the row's image; the pieces use the same.
  const [src, setSrc] = useState('');
  const [still, setStill] = useState(reducedMotion);

  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!query) return undefined;
    const onChange = () => setStill(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  // Wait for the row's own image. If it fails, ProjectImage swaps it for the
  // typographic summary and there is nothing to lift.
  useEffect(() => {
    if (still) return undefined;
    const image = shotRef.current.querySelector('.featured-study__media img');
    if (!image) return undefined;
    const onLoad = () => setSrc(image.naturalWidth ? image.currentSrc || image.src : '');
    const onError = () => setSrc('');
    if (image.complete) onLoad();
    image.addEventListener('load', onLoad);
    image.addEventListener('error', onError);
    return () => {
      image.removeEventListener('load', onLoad);
      image.removeEventListener('error', onError);
      setSrc('');
    };
  }, [still]);

  useEffect(() => {
    if (!src) return undefined;
    const shot = shotRef.current;
    const article = shot.closest('.featured-study');
    const content = article.querySelector('.featured-study__content');
    const image = shot.querySelector('.featured-study__media img');
    const layers = shot.querySelector('.featured3d-layers');
    if (!image || !layers) return undefined;
    const find = (name, id) => layers.querySelector(`[data-${name}="${id}"]`);
    const parts = row.pieces.map((piece) => ({
      piece,
      element: find('piece', piece.id),
      face: find('face', piece.id),
      plate: find('plate', piece.id),
      shade: find('shade', piece.id),
      cast: find('cast', piece.id),
      edge: find('edge', piece.id),
      box: null,
      hinge: [0.5, 0.5],
      shown: '',
      under: '',
    }));

    let cancelled = false;
    let ready = false;
    let frame = 0;
    let last = 0;
    let visible = false;
    let shown = null;
    let lifted = false;
    let width = 0;
    let height = 0;
    let from = 1;
    let strength = 0;
    let compact = false;
    let travel = 1;
    let settle = SETTLE_AT;
    let eyeX = null;

    const lift = (on) => {
      if (on === lifted) return;
      lifted = on;
      if (on) shot.setAttribute('data-lifted', '');
      else shot.removeAttribute('data-lifted');
    };

    // The eye's height over the image, following the screen only so far.
    const followed = (y, tall) => tall / 2 + (y - tall / 2) * (row.follow ?? 1);

    // Sizes and places: only when the image's size changes, never per frame.
    const layout = () => {
      // The image fills its frame inside a 1px border. Measured on the frame,
      // which the hover zoom does not change.
      const frame = image.parentElement.getBoundingClientRect();
      const wide = frame.width - 2;
      const tall = frame.height - 2;
      if (wide < 50 || tall < 50) {
        strength = 0;
        return;
      }
      compact = window.matchMedia(STACKED).matches;
      layers.style.setProperty('--w', `${wide}px`);
      layers.style.setProperty('--h', `${tall}px`);
      layers.style.perspective = `${(wide * PERSPECTIVE).toFixed(1)}px`;
      const scale = coverFit(wide, tall).scale;
      const boxes = new Map();
      for (const part of parts) {
        const piece = shaped(part.piece, compact);
        const box = pieceBox(piece.rect, wide, tall);
        const parent = piece.on ? boxes.get(piece.on) : { left: 0, top: 0 };
        boxes.set(piece.id, box);
        part.box = box;
        part.hinge = piece.hinge || [0.5, 0.5];
        const rounded = radius(piece.radius, scale);
        if (part.cast) part.cast.style.borderRadius = rounded;
        if (part.edge) part.edge.style.borderRadius = rounded;
        for (const element of [part.element, part.plate, part.shade]) {
          element.style.left = `${box.left - parent.left}px`;
          element.style.top = `${box.top - parent.top}px`;
          element.style.width = `${box.right - box.left}px`;
          element.style.height = `${box.bottom - box.top}px`;
        }
        part.element.style.setProperty('--l', `${box.left}px`);
        part.element.style.setProperty('--t', `${box.top}px`);
        part.element.style.transformOrigin = `${part.hinge[0] * 100}% ${part.hinge[1] * 100}%`;
        part.face.style.borderRadius = rounded;
        part.plate.style.borderRadius = rounded;
        part.plate.style.backgroundColor = piece.plate;
        part.shade.style.borderRadius = rounded;
        part.shown = '';
        part.under = '';
      }

      // The room around the image: up to the text, the next row and the edge
      // of the screen, with a little air left.
      const viewWidth = document.documentElement.clientWidth;
      const media = shot.getBoundingClientRect();
      const text = content.getBoundingClientRect();
      const whole = article.getBoundingClientRect();
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const between = Math.min(6 * rem, Math.max(3.5 * rem, window.innerWidth * 0.08)) * 0.45;
      let room;
      if (compact) {
        room = { left: media.left - 4, right: viewWidth - media.right - 4, top: between, bottom: text.top - media.bottom - 8 };
      } else {
        const textRight = text.left >= media.right;
        const toText = (textRight ? text.left - media.right : media.left - text.right) - 14;
        const toEdge = (textRight ? media.left : viewWidth - media.right) - 8;
        room = {
          left: textRight ? toEdge : toText,
          right: textRight ? toText : toEdge,
          top: media.top - whole.top + between,
          bottom: whole.bottom - media.bottom + between,
        };
      }
      const frameBox = { left: media.left + 1, top: media.top + 1, right: media.left + 1 + wide, bottom: media.top + 1 + tall };
      // Beside the text the space is uneven, and it changes with the window.
      // Try the middle first, so the steps come out about evenly on both
      // sides. Move the eye sideways only if that lets them come out further.
      const range = eyeRange(frameBox, viewWidth).map((eye) => ({ ...eye, y: followed(eye.y, tall) }));
      const tries = compact ? [0.5] : [0.5, range[0].x / wide, 0.6, 0.4, 0.3];
      strength = 0;
      for (const share of tries) {
        const x = share * wide;
        const fits = fitStrength(row, { width: wide, height: tall, eyes: range.map((eye) => ({ ...eye, x })), room, compact });
        if (fits > strength) {
          strength = fits;
          eyeX = x;
        }
        if (strength === 1) break;
      }
      if (strength < MIN_STRENGTH) strength = 0;
      width = wide;
      height = tall;
      const view = window.innerHeight - HEADER;
      from = arriveFrom(tall, view);
      // A picture taller than the screen shows its lower part later.
      settle = (row.settle ?? SETTLE_AT) - Math.max(0, tall - view) / view;
    };

    const draw = (now) => {
      frame = 0;
      if (!ready || !strength) {
        lift(false);
        return;
      }
      // Where the image is laid out, not where the site's scroll reveal has
      // slid it to for the moment: the same place on the page then always
      // gives the same pose.
      const rect = { left: -window.scrollX, top: -window.scrollY };
      for (let node = shot; node; node = node.offsetParent) {
        rect.left += node.offsetLeft;
        rect.top += node.offsetTop;
      }
      const viewHeight = window.innerHeight - HEADER;
      const target = rowProgress(rect.top + 1 + anchorOffset(height, viewHeight), HEADER, viewHeight);
      const elapsed = last && now ? Math.min(100, now - last) : 0;
      last = now || 0;
      if (shown === null) shown = target;
      else if (elapsed) shown += (target - shown) * (1 - Math.exp(-elapsed / FOLLOW_MS));
      if (Math.abs(target - shown) < 0.0005) shown = target;

      travel = rowTravel(shown, from, settle);
      if (travel >= 1 || parts.every((part) => !pieceRise(part.piece, travel))) {
        lift(false);
      } else {
        const media = { left: rect.left + 1, top: rect.top + 1, right: rect.left + 1 + width, bottom: rect.top + 1 + height };
        const eye = eyePoint(media, document.documentElement.clientWidth, HEADER + viewHeight / 2);
        layers.style.perspectiveOrigin = `${(eyeX ?? eye.x).toFixed(1)}px ${followed(eye.y, height).toFixed(1)}px`;
        for (const part of parts) {
          const piece = shaped(part.piece, compact);
          const rise = pieceRise(piece, travel);
          const pose = piecePose(piece, travel, strength * rise);
          const out = pose.gone * rise;
          const transform = out ? poseTransform(pose, width) : 'none';
          if (transform !== part.shown) {
            part.shown = transform;
            part.element.style.transform = transform;
          }
          // The plate comes in over the first hair of the lift, while the
          // piece still covers its own place. The shadow slides out from
          // under the piece and softens as it rises.
          const high = liftHeight(pose, part.box, part.hinge, width) / width;
          const plate = Math.min(1, out * 16);
          const shade = Math.min(1, high / 0.03) * (0.62 - 0.22 * Math.min(1, high / 0.2));
          const under = `${plate.toFixed(3)},${shade.toFixed(3)},${high.toFixed(4)}`;
          if (under !== part.under) {
            part.under = under;
            part.plate.style.opacity = plate.toFixed(3);
            part.shade.style.opacity = shade.toFixed(3);
            // A step is high enough to throw its shadow off the picture; its
            // own cast shadow carries it there, so this one stays close.
            const drop = Math.min(high, 0.1) * width;
            part.shade.style.transform = `translate(${(drop * 0.22).toFixed(2)}px,${(drop * 0.42).toFixed(2)}px)`;
            if (part.cast) part.cast.style.opacity = out.toFixed(3);
            if (part.edge) part.edge.style.opacity = out.toFixed(3);
          }
        }
        lift(true);
      }
      if (shown !== target && visible) frame = requestAnimationFrame(draw);
      else last = 0;
    };
    const schedule = () => {
      if (!frame && visible) frame = requestAnimationFrame(draw);
    };
    const relayout = () => {
      layout();
      schedule();
    };

    // Nothing runs while the row is off the screen.
    const onScreen = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (!visible) {
          if (frame) cancelAnimationFrame(frame);
          frame = 0;
          last = 0;
          shown = null;
          return;
        }
        schedule();
      },
      { rootMargin: '25% 0px' }
    );
    const resized = new ResizeObserver(relayout);

    // The pieces are shown only once every copy of the image is decoded, so
    // none of them is ever an empty hole.
    Promise.all(parts.map((part) => part.face.firstElementChild.decode()))
      .then(() => {
        if (cancelled) return;
        ready = true;
        layout();
        onScreen.observe(shot);
        resized.observe(image);
        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', relayout);
        // For the capture and clearance scripts: draw the exact pose for the
        // current position, and report where the pieces are.
        shot.featuredRow = {
          settle() {
            shown = null;
            last = 0;
            if (frame) cancelAnimationFrame(frame);
            draw();
          },
          state: () => ({ travel, strength, lifted, compact, from, visible, running: Boolean(frame), shown }),
          boxes: () =>
            parts.map((part) => {
              const box = part.face.getBoundingClientRect();
              return { id: part.piece.id, left: box.left, top: box.top, right: box.right, bottom: box.bottom, transform: part.shown };
            }),
        };
        schedule();
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (frame) cancelAnimationFrame(frame);
      onScreen.disconnect();
      resized.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', relayout);
      delete shot.featuredRow;
      lift(false);
    };
  }, [src, row]);

  const pieces = row.pieces;
  // The steps come out larger than the picture, so beside the text their
  // copies ask for a larger file than the row's own image does.
  const source = study.image?.srcSet
    ? { src: study.image.src, srcSet: study.image.srcSet, sizes: '(max-width: 900px) calc(100vw - 2rem), 900px' }
    : { src };
  const ground = pieces.filter((piece) => !piece.on);

  return (
    <article className={`featured-study${index % 2 ? ' featured-study--flip' : ''}`}>
      <div className="featured3d-shot" ref={shotRef}>
        <Link to={`/work/${study.slug}`} className="featured-study__media" tabIndex={-1} aria-hidden="true">
          <ProjectImage
            image={study.image}
            alt=""
            sizes="(max-width: 900px) calc(100vw - 2rem), 620px"
            title={study.title}
            stack={study.stack}
            summary={study.tagline}
          />
        </Link>
        {src && (
          <div className="featured3d-layers" aria-hidden="true">
            <div className="featured3d-ground">
              {ground.map((piece) => (
                <Under key={piece.id} piece={piece} />
              ))}
            </div>
            <div className="featured3d-space">
              {ground.map((piece) => (
                <Piece key={piece.id} piece={piece} pieces={pieces} source={source} />
              ))}
            </div>
          </div>
        )}
      </div>
      <FeaturedStudyContent study={study} />
    </article>
  );
}
