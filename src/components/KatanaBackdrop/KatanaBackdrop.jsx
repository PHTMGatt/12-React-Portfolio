import { useEffect, useRef, useState } from 'react';
import { chooseMode } from '../ArmourShowcase/mode.js';
import { KATANA_FROM } from '../ArmourShowcase/armour.js';
import { createFollower } from '../../utils/follow.js';
import { backdropPose, fallProgress } from './backdrop.js';
import { blendPose, slashPose, slashState } from './slash.js';
import './KatanaBackdrop.css';

// The Ivory Katana, faint and behind everything, falling slowly down the
// featured rows from the first one to the 3D showcase, where the showcase's
// own katana takes over and lands beside the armour. Decoration only: hidden
// from assistive technology, never above any text or card, and left out for
// reduced motion, no WebGL, saved data or low-power devices.

const SMOOTH_MS = 320;

// The slash prototype, for comparing with the plain fall: add ?slash to the
// address.
const slashing = () => new URLSearchParams(window.location.search).has('slash');

// Split each row's image into two halves that can part along the cut. Returns
// a function that puts the images back as they were.
function prepareImages(section) {
  const done = [];
  for (const media of section.querySelectorAll('.featured-study__media')) {
    if (media.closest('.armour-stage')) continue;
    const image = media.querySelector('img');
    if (!image) continue;
    const copy = image.cloneNode(true);
    // The copy must never wait for lazy loading: the original is already there.
    copy.loading = 'eager';
    copy.classList.add('slash-half--b');
    copy.alt = '';
    // Hidden, and the image left whole and uncut, until BOTH halves have
    // really loaded: if either is slow or fails, the reader sees the plain
    // picture, never an empty box (Bryen, 2026-12-21).
    copy.hidden = true;
    const mirror = done.length % 2 === 1;
    const entry = { media, image, copy, live: true };
    const ready = (picture) =>
      picture.complete && picture.naturalWidth > 0
        ? Promise.resolve()
        : new Promise((resolve, reject) => {
            picture.addEventListener('load', resolve, { once: true });
            picture.addEventListener('error', reject, { once: true });
          });
    Promise.all([ready(image), ready(copy)]).then(
      () => {
        // Still the same picture? (React may have replaced it meanwhile.)
        if (!entry.live || !media.contains(image)) return;
        image.classList.add('slash-half--a');
        copy.hidden = false;
        // The cuts zig-zag: every other one leans the other way.
        if (mirror) media.classList.add('slash-ready--mirror');
        media.classList.add('slash-ready');
      },
      () => {
        if (entry.live) copy.remove();
      },
    );
    media.append(copy);
    done.push(entry);
  }
  return {
    list: done.map((entry) => entry.media),
    restore() {
      for (const entry of done) {
        const { media, image, copy } = entry;
        entry.live = false;
        copy.remove();
        image.classList.remove('slash-half--a');
        media.classList.remove('slash-ready', 'slash-ready--mirror');
        for (const name of ['--slash-cut', '--slash-split', '--slash-line']) media.style.removeProperty(name);
      }
    },
  };
}

const capable = () => {
  let webgl = false;
  try {
    const canvas = document.createElement('canvas');
    webgl = Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    webgl = false;
  }
  const connection = navigator.connection || {};
  return (
    chooseMode({
      reducedMotion: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
      webgl,
      saveData: Boolean(connection.saveData),
      effectiveType: connection.effectiveType || '',
      hardwareConcurrency: navigator.hardwareConcurrency,
      deviceMemory: navigator.deviceMemory,
    }).mode === 'live'
  );
};

// The page box of an element: { top, bottom } in px from the top of the page.
const pageBox = (element) => {
  const rect = element.getBoundingClientRect();
  return { top: rect.top + window.scrollY, bottom: rect.bottom + window.scrollY };
};

export default function KatanaBackdrop() {
  const layerRef = useRef(null);
  const canvasRef = useRef(null);
  const [on, setOn] = useState(false);
  const [shown, setShown] = useState(false);
  const [front, setFront] = useState(false);

  useEffect(() => {
    setOn(capable());
  }, []);

  useEffect(() => {
    if (!on) return undefined;
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    let mounted = null;
    let disposed = false;
    let frame = 0;
    let last = 0;
    let visible = false;
    // The page's scroll position, smoothed: everything is drawn for it, so the
    // katana and the cuts move as one, without the wheel's steps.
    const follow = createFollower(SMOOTH_MS, 0.5);
    const images = slashing() ? prepareImages(layer.parentElement) : null;
    let inFront = false;

    const target = (scrollY) => {
      const section = layer.parentElement;
      const first = section.querySelector('.featured-study');
      const showcase = section.querySelector('.armour-stage');
      if (!first || !showcase) return -1;
      return fallProgress({
        first: pageBox(first),
        last: pageBox(showcase),
        scrollY,
        viewHeight: window.innerHeight,
        handOff: KATANA_FROM,
      });
    };

    const draw = (now) => {
      frame = 0;
      if (disposed || !mounted) return;
      const elapsed = last && now ? now - last : 16;
      last = now || 0;
      const goal = window.scrollY;
      // With ?slash nothing is smoothed: everything is drawn for exactly where
      // the page is, so nothing moves on its own and a fling never overshoots.
      const smoothY = images ? goal : follow.step(goal, elapsed);
      const fall = target(smoothY);
      let pose = backdropPose(fall, mounted.aspect);
      if (images) {
        // Point down all the way, swaying a little as it turns, so it is
        // already lined up for each downward cut.
        const p = Math.min(1, Math.max(0, fall));
        pose = { ...pose, tilt: Math.PI / 2 + 0.22 * Math.sin(p * Math.PI * 3) };
        const offset = 0;
        const box = canvas.getBoundingClientRect();
        const view = window.innerHeight;
        let busiest = null;
        for (const [index, media] of images.list.entries()) {
          const rect = media.getBoundingClientRect();
          const top = rect.top + offset;
          const state = slashState((top + rect.height / 2 - view / 2) / view);
          media.style.setProperty('--slash-cut', state.sweep.toFixed(4));
          media.style.setProperty('--slash-split', state.split.toFixed(4));
          media.style.setProperty('--slash-line', state.line.toFixed(4));
          if (state.weight > 0 && (!busiest || state.weight > busiest.state.weight)) {
            const local = { left: rect.left - box.left, right: rect.right - box.left, top: top - box.top - offset, bottom: top + rect.height - box.top - offset };
            busiest = { state, local, dir: index % 2 ? -1 : 1 };
          }
        }
        if (busiest) {
          pose = blendPose(pose, slashPose(busiest.state, busiest.local, box.width, box.height, busiest.dir), busiest.state.weight);
        }
        const nowFront = Boolean(busiest && busiest.state.weight > 0.02);
        if (nowFront !== inFront) {
          inFront = nowFront;
          setFront(nowFront);
        }
      }
      canvas.style.opacity = String(pose.opacity);
      layer.katanaPose = pose;
      if (pose.opacity > 0.001) mounted.render(pose);
      if ((smoothY !== goal || !follow.settled) && visible) frame = requestAnimationFrame(draw);
      else last = 0;
    };
    const schedule = () => {
      if (!frame && !disposed && visible) frame = requestAnimationFrame(draw);
    };

    // Fetch three.js and the model as the featured rows get near.
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || mounted) return;
        near.disconnect();
        import('./backdropScene.js')
          .then((scene) => scene.mountBackdrop(canvas, { onLost: () => setOn(false) }))
          .then((scene) => {
            if (disposed) return scene.dispose();
            mounted = scene;
            setShown(true);
            schedule();
          })
          .catch(() => setOn(false));
      },
      // A quarter screen ahead of the first row's top: never at the top of the
      // page, still ready before the katana appears. The huge top margin counts
      // a row that is already above the screen as near, for a reader who jumps
      // past it (the Back button, a link further down).
      { rootMargin: '1000000px 0px 25% 0px' }
    );
    near.observe(layer.parentElement.querySelector('.featured-study') || layer);
    const onScreen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
      else {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        last = 0;
      }
    });
    onScreen.observe(layer);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      near.disconnect();
      onScreen.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      mounted?.dispose();
      images?.restore();
    };
  }, [on]);

  if (!on) return null;
  return (
    <div ref={layerRef} className={`katana-backdrop${shown ? ' katana-backdrop--shown' : ''}${front ? ' katana-backdrop--front' : ''}`} aria-hidden="true">
      <canvas ref={canvasRef} className="katana-backdrop__canvas" />
    </div>
  );
}
