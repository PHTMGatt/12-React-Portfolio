import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { chooseMode } from '../Scroll3D/scroll3d.js';
import { openingPose, scrollProgress } from './openingPose.js';
import './Opening.css';

// VITE_FEATURED_3D=true: the helmet that opens the home page. It stands in
// front of the hero's giant type, then turns and crosses into the next section
// as the page scrolls. It is the same helmet that completes the armour on the
// last featured row.
//
// Layers, back to front: the hero's colour and type, this stage, then all
// text and buttons. The stage never takes clicks. A still image stands in
// until the model is ready, and stays for reduced motion, data saving, no
// WebGL, low-power devices and missing models.

// Review copies, not in the repository. A build without them has no helmet.
const models = import.meta.glob('../../assets/3d/review/ivory-dragon-mask-*.glb', {
  query: '?url',
  import: 'default',
  eager: true,
});
const stills = import.meta.glob('../../assets/3d/review/opening-*.webp', {
  query: '?url',
  import: 'default',
  eager: true,
});
const find = (files, name) => Object.entries(files).find(([path]) => path.includes(name))?.[1];
const still = find(stills, 'opening-helmet');

const SMALL = '(max-width: 760px), (max-height: 500px)';
const STACKED = '(max-width: 760px)';
const REDUCED = '(prefers-reduced-motion: reduce)';

// How quickly the helmet catches up with the scroll and the cursor, in ms.
const FOLLOW_MS = 120;
const LOOK_MS = 260;
const LOOK = { yaw: 0.2, pitch: 0.12 };

// The still has a little room around the helmet, as a share of its height.
const STILL_ROOM = 1.15;

const hasWebGL = () => {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'));
  } catch {
    return false;
  }
};

const detect = () => {
  const connection = navigator.connection || {};
  const { mode } = chooseMode({
    reducedMotion: window.matchMedia(REDUCED).matches,
    webgl: hasWebGL(),
    saveData: Boolean(connection.saveData),
    effectiveType: connection.effectiveType || '',
    hardwareConcurrency: navigator.hardwareConcurrency,
    deviceMemory: navigator.deviceMemory,
  });
  return mode === 'live';
};

const pageBox = (element) => {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + window.scrollY + rect.height / 2, size: rect.height };
};

// slot: the empty box in the hero. dock: the one beside the next heading.
export default function OpeningStage({ slot, dock }) {
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const stillRef = useRef(null);
  const [capable, setCapable] = useState(detect);
  const [live, setLive] = useState(false);

  // A reduced-motion preference can change while the page is open.
  useEffect(() => {
    const query = window.matchMedia(REDUCED);
    const change = () => setCapable(detect());
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);

  // Before the first paint, so nothing moves once it is on the screen.
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    let mounted = null;
    let scene = null; // the mounted scene, once it is ready to draw
    let quality = 1;
    let slow = 0; // a running average of the frame time, in ms
    let frame = 0;
    let last = 0;
    let stopped = false;
    let visible = true;
    let marks = null;
    let shown = null; // the smoothed progress
    const look = { yaw: 0, pitch: 0 };
    const aim = { yaw: 0, pitch: 0 };

    const measure = () => {
      const width = document.documentElement.clientWidth;
      const height = canvas.parentElement.clientHeight;
      const stacked = window.matchMedia(STACKED).matches;
      const from = pageBox(slot.current);
      const to = stacked ? from : pageBox(dock.current);
      const top = stage.getBoundingClientRect().top + window.scrollY;
      // The stage ends where the dock reaches the middle of the screen, so
      // from there on the helmet scrolls away with the page.
      const travel = stacked ? from.y + from.size / 2 : Math.max(1, to.y - height / 2);
      const bottom = stacked ? from.y + from.size : travel + height;
      stage.style.height = `${bottom - top}px`;
      // On phones the hero's colour stops partway down the helmet.
      stage.parentElement.style.setProperty('--edge', `${from.y + from.size * 0.14}px`);
      marks = { width, height, from, to, travel, stacked };
      Object.assign(stillRef.current.style, {
        left: `${from.x}px`,
        top: `${from.y - top}px`,
        height: `${from.size * STILL_ROOM}px`,
      });
    };

    const schedule = () => {
      if (!frame && scene && visible && !stopped) frame = requestAnimationFrame(draw);
    };

    function draw(now) {
      frame = 0;
      if (!scene || stopped || !visible) return;
      const elapsed = last ? Math.min(64, now - last) : 16;
      // Below about 50 frames a second, trade a little sharpness for speed.
      slow = last ? slow * 0.94 + elapsed * 0.06 : slow;
      if (slow > 20 && quality > 0.65) {
        quality -= 0.15;
        slow = 0;
      }
      last = now;
      const { width, height, from, to, travel, stacked } = marks;
      const scroll = window.scrollY;
      const target = scrollProgress(scroll, travel);
      if (shown === null) shown = target;
      shown += (target - shown) * (1 - Math.exp(-elapsed / FOLLOW_MS));
      if (Math.abs(target - shown) < 0.0005) shown = target;
      for (const axis of ['yaw', 'pitch']) {
        look[axis] += (aim[axis] - look[axis]) * (1 - Math.exp(-elapsed / LOOK_MS));
        if (Math.abs(aim[axis] - look[axis]) < 0.0005) look[axis] = aim[axis];
      }
      // On phones the helmet stays on its slot, so it moves with the page.
      const start = stacked ? { ...from, y: from.y - scroll - canvas.getBoundingClientRect().top } : from;
      scene.render({
        view: { width, height },
        pose: openingPose(shown, start, { ...to, y: height / 2 }, { turns: !stacked }),
        look,
        quality,
        light: document.documentElement.getAttribute('data-theme') === 'light',
      });
      setLive(true);
      if (shown !== target || look.yaw !== aim.yaw || look.pitch !== aim.pitch) schedule();
      else last = 0;
    }

    const resize = () => {
      measure();
      schedule();
    };
    const point = (event) => {
      if (event.pointerType !== 'mouse') return;
      aim.yaw = ((event.clientX / window.innerWidth) * 2 - 1) * LOOK.yaw;
      aim.pitch = ((event.clientY / window.innerHeight) * 2 - 1) * LOOK.pitch;
      schedule();
    };
    const fail = () => {
      stopped = true;
      setLive(false);
      setCapable(false);
    };

    measure();
    const sizes = new ResizeObserver(resize);
    sizes.observe(document.body);
    window.addEventListener('resize', resize);
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      last = 0;
      schedule();
    });
    seen.observe(stage);
    const theme = new MutationObserver(schedule);

    const small = window.matchMedia(SMALL).matches;
    const url = find(models, small ? 'mask-phone' : 'mask-web') || find(models, 'mask-');
    const load = async () => {
      try {
        const { loadHelmet, mountOpening } = await import('./openingScene.js');
        const model = await loadHelmet(url);
        if (stopped) return;
        mounted = mountOpening(canvas, model, { onLost: fail });
        if (!(await mounted.warm())) return;
        scene = mounted;
        resize();
      } catch {
        if (!stopped) fail();
      }
    };
    let wait = 0;
    if (capable && url) {
      window.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('pointermove', point, { passive: true });
      theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      // The text and the still come first.
      wait = window.setTimeout(load, 200);
    }

    return () => {
      stopped = true;
      window.clearTimeout(wait);
      cancelAnimationFrame(frame);
      sizes.disconnect();
      seen.disconnect();
      theme.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('pointermove', point);
      mounted?.dispose();
      setLive(false);
    };
  }, [capable, slot, dock]);

  return (
    <div ref={stageRef} className={`opening-stage${live ? ' is-live' : ''}`} aria-hidden="true">
      <img ref={stillRef} className="opening-stage__still" src={still} alt="" hidden={!still} />
      <div className="opening-stage__view">
        {/* A new canvas when the mode changes: the old one's context is gone. */}
        <canvas key={String(capable)} ref={canvasRef} />
      </div>
    </div>
  );
}
