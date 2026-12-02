import { useEffect, useRef, useState } from 'react';
import FeaturedStudy from '../FeaturedStudy/FeaturedStudy';
import { chooseMode } from '../Scroll3D/scroll3d.js';
import { HEADER, rowProgress } from './featured3d.js';
import { LOOK, ramLayout, ramPose } from './ram.js';

// The Daily Bytes row, with a memory module in its own space above it. The
// module starts open and closes as the page scrolls; scrolling back opens it
// again. The row itself is the normal FeaturedStudy row, and nothing is ever
// drawn over it: the canvas fills the space above and stops there.
//
// A still image takes its place for reduced motion, data saving, no WebGL,
// low-power devices and a model that fails to load. A build without the
// review files (they are not in the repository) shows only the row.
const files = import.meta.glob('../../assets/3d/review/witcher-ram-*', { query: '?url', import: 'default', eager: true });
const find = (name) => Object.entries(files).find(([path]) => path.endsWith(`/witcher-ram-${name}`))?.[1];
const still = find('still.webp');
const models = { full: find('web.glb'), light: find('phone.glb') };

const SMALL = '(max-width: 760px), (max-height: 500px)';
const REDUCED = '(prefers-reduced-motion: reduce)';
// How quickly the module catches up with the scroll and the cursor, in ms.
const FOLLOW_MS = 110;
const LOOK_MS = 260;

const hasWebGL = () => {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'));
  } catch {
    return false;
  }
};

const detect = () => {
  const connection = navigator.connection || {};
  return (
    chooseMode({
      reducedMotion: window.matchMedia(REDUCED).matches,
      webgl: hasWebGL(),
      saveData: Boolean(connection.saveData),
      effectiveType: connection.effectiveType || '',
      hardwareConcurrency: navigator.hardwareConcurrency,
      deviceMemory: navigator.deviceMemory,
    }).mode === 'live'
  );
};

export default function RamRow({ study, index }) {
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const [capable, setCapable] = useState(detect);
  const [live, setLive] = useState(false);
  const url = window.matchMedia(SMALL).matches ? models.light || models.full : models.full || models.light;

  // A reduced-motion preference can change while the page is open.
  useEffect(() => {
    const query = window.matchMedia(REDUCED);
    const change = () => setCapable(detect());
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);

  useEffect(() => {
    if (!capable || !url) return undefined;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    let mounted = null;
    let ready = false;
    let stopped = false;
    let visible = false;
    let frame = 0;
    let last = 0;
    let slow = 0; // a running average of the frame time, in ms
    let quality = 1;
    let shown = null; // the scroll position it is drawn for
    let size = null;
    const look = { yaw: 0, pitch: 0 };
    const aim = { yaw: 0, pitch: 0 };

    const fail = () => {
      if (stopped) return;
      setLive(false);
      setCapable(false);
    };

    const measure = () => {
      const width = document.documentElement.clientWidth;
      const height = stage.clientHeight;
      canvas.style.left = `${-stage.getBoundingClientRect().left}px`;
      canvas.style.width = `${width}px`;
      size = { width, height, layout: ramLayout(width, height) };
    };

    const schedule = () => {
      if (!frame && ready && visible && !stopped) frame = requestAnimationFrame(draw);
    };

    function draw(now) {
      frame = 0;
      if (!ready || !visible || stopped) return;
      const elapsed = last ? Math.min(100, now - last) : 0;
      // Below about 50 frames a second, trade a little sharpness for speed.
      slow = elapsed ? slow * 0.94 + elapsed * 0.06 : slow;
      if (slow > 20 && quality > 0.65) {
        quality -= 0.15;
        slow = 0;
      }
      last = now;
      const rect = stage.getBoundingClientRect();
      const target = rowProgress(rect.top + rect.height / 2, HEADER, window.innerHeight - HEADER);
      if (shown === null) shown = target;
      shown += (target - shown) * (1 - Math.exp(-elapsed / FOLLOW_MS));
      if (Math.abs(target - shown) < 0.0005) shown = target;
      for (const axis of ['yaw', 'pitch']) {
        look[axis] += (aim[axis] - look[axis]) * (1 - Math.exp(-elapsed / LOOK_MS));
        if (Math.abs(aim[axis] - look[axis]) < 0.0005) look[axis] = aim[axis];
      }
      mounted.render({
        ...size,
        pose: ramPose(shown, size.layout.tilt),
        look,
        quality,
        light: document.documentElement.getAttribute('data-theme') === 'light',
      });
      setLive(true);
      if (shown !== target || look.yaw !== aim.yaw || look.pitch !== aim.pitch) schedule();
      else last = 0;
    }

    const load = async () => {
      try {
        const { loadRam, mountRam } = await import('./ramScene.js');
        const model = await loadRam(url);
        if (stopped) return;
        mounted = mountRam(canvas, model, { onLost: fail });
        if (!(await mounted.warm())) return;
        measure();
        ready = true;
        schedule();
      } catch {
        fail();
      }
    };

    // Fetch three.js and the model once the space is within about a screen
    // and a half of the reader. Draw only while it is on, or close to, the
    // screen.
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        load();
      },
      { rootMargin: '150% 0px' }
    );
    near.observe(stage);
    const onScreen = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        last = 0;
        if (visible) schedule();
        else shown = null;
      },
      { rootMargin: '15% 0px' }
    );
    onScreen.observe(stage);

    const resize = () => {
      if (!ready) return;
      measure();
      schedule();
    };
    const point = (event) => {
      if (event.pointerType !== 'mouse') return;
      aim.yaw = ((event.clientX / window.innerWidth) * 2 - 1) * LOOK.yaw;
      aim.pitch = ((event.clientY / window.innerHeight) * 2 - 1) * LOOK.pitch;
      schedule();
    };
    const theme = new MutationObserver(schedule);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('pointermove', point, { passive: true });
    window.addEventListener('resize', resize);

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      near.disconnect();
      onScreen.disconnect();
      theme.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('pointermove', point);
      window.removeEventListener('resize', resize);
      mounted?.dispose();
      setLive(false);
    };
  }, [capable, url]);

  const animated = capable && Boolean(url);
  if (!url || (!animated && !still)) {
    return (
      <div className="featured3d-ram">
        <FeaturedStudy study={study} index={index} />
      </div>
    );
  }

  return (
    <div className="featured3d-ram featured3d-ram--shown">
      <figure className={`featured3d-ram__figure${live ? ' is-live' : ''}`}>
        <div ref={stageRef} className="featured3d-ram__stage" aria-hidden="true">
          {animated ? <canvas ref={canvasRef} /> : <img src={still} alt="" loading="lazy" />}
        </div>
        <figcaption>
          Witcher RAM heat spreader. Base model: Bryen · Final production model: Andre (CadCrowd). Memory stick: illustration.
        </figcaption>
      </figure>
      <FeaturedStudy study={study} index={index} />
    </div>
  );
}
