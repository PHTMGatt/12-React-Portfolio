import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import FeaturedStudy from '../FeaturedStudy/FeaturedStudy';
import { caseStudies, featuredCaseStudies } from '../../data/caseStudies';
import { chooseMode } from '../Scroll3D/scroll3d.js';
import { HEADER, armourLayout, armourPose, rowProgress } from './featured3d.js';
import { startFalling } from './falling.js';
import FeaturedRow from './FeaturedRow.jsx';
import LayeredScreen from './LayeredScreen.jsx';
import { SCREENS } from './layers.js';
import { ROWS } from './rows.js';
import Shelf from './Shelf.jsx';
import SwingRow from './SwingRow.jsx';
import './Featured3D.css';

// VITE_FEATURED_3D=true: the home page's featured projects stand on a 3D shelf
// (Shelf.jsx), with a row after it for the 3D modding showcase. On that row the
// Ivory Dragon helmet and the Ivory Scale Cuirass stand free of the page: they
// start apart and turned away, and come together into one armour display as
// the row scrolls in. vite.config.js points the `featured3d-entry` alias here.
//
// The armour row's normal image stays in place while the models load, and for anyone
// who prefers reduced motion, saves data, has no WebGL or a low-power device,
// or whose models are missing or fail to load. three.js and the models are
// fetched as the row gets near; nothing is drawn while it is off the screen.

// The 3D modding showcase joins the featured list only here, as the last row.
const finale = caseStudies.find((study) => study.slug === '3d-modding-showcase');

// The models are review copies that are not in the repository, so a build
// without them still works: the row keeps its image.
const files = import.meta.glob('../../assets/3d/review/*.glb', { query: '?url', import: 'default', eager: true });
const file = (name) => Object.entries(files).find(([path]) => path.endsWith(`/${name}.glb`))?.[1];
const MODELS = {
  full: { helmet: file('ivory-dragon-mask-web'), cuirass: file('ivory-scale-cuirass-v3d-web') },
  // Fewer triangles and smaller textures for phones.
  light: { helmet: file('ivory-dragon-mask-phone'), cuirass: file('ivory-scale-cuirass-v3d-phone') },
};
const complete = (set) => Boolean(set.helmet && set.cuirass);
const chooseModels = () => {
  const small = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 760px), (max-height: 500px)').matches;
  const order = small ? [MODELS.light, MODELS.full] : [MODELS.full, MODELS.light];
  return order.find(complete) || null;
};

// The looks being compared. A build always gets the first one; the local dev
// server adds a small switcher (TryBar.jsx) and remembers the last choice.
const LOOKS = ['shelf', 'swing', 'plain', 'old'];
const TRYING = import.meta.env.DEV;
const TryBar = import.meta.env.DEV ? lazy(() => import('./TryBar.jsx')) : null;
const TRY_KEY = 'portfolio-try-look';
const remembered = () => {
  const first = { look: LOOKS[0], falling: true, screen: true };
  if (!TRYING) return first;
  try {
    const saved = JSON.parse(localStorage.getItem(TRY_KEY));
    return LOOKS.includes(saved?.look)
      ? { look: saved.look, falling: saved.falling !== false, screen: saved.screen !== false }
      : first;
  } catch {
    return first;
  }
};

function Projects({ look, screen }) {
  if (look === 'shelf') return <Shelf studies={featuredCaseStudies} />;
  return featuredCaseStudies.map((study, index) => {
    if (look === 'swing') return <SwingRow key={study.slug} study={study} index={index} />;
    if (look === 'old' && ROWS[study.slug]) {
      return <FeaturedRow key={study.slug} study={study} index={index} row={ROWS[study.slug]} />;
    }
    // A sample: only the projects whose screenshot has been measured.
    if (look === 'plain' && screen && SCREENS[study.slug]) {
      return <LayeredScreen key={study.slug} study={study} index={index} />;
    }
    return <FeaturedStudy key={study.slug} study={study} index={index} />;
  });
}

// How quickly the pose catches up with the scroll position, in milliseconds.
const FOLLOW_MS = 110;
// Phones and tablets stack the image above the text.
const STACKED = '(max-width: 900px)';

const hasWebGL = () => {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
};

const detect = () => {
  if (typeof window === 'undefined') return { mode: 'static', reason: 'no-window' };
  if (!finale || !chooseModels()) return { mode: 'static', reason: 'no-model' };
  const connection = navigator.connection || {};
  return chooseMode({
    reducedMotion: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    webgl: hasWebGL(),
    saveData: Boolean(connection.saveData),
    effectiveType: connection.effectiveType || '',
    hardwareConcurrency: navigator.hardwareConcurrency,
    deviceMemory: navigator.deviceMemory,
  });
};

const box = (rect) => ({ left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom });

export default function Featured3D() {
  const [{ mode, reason }, setChoice] = useState(detect);
  const [loaded, setLoaded] = useState(null);
  const [failed, setFailed] = useState(false);
  const [live, setLive] = useState(false);
  const [{ look, falling, screen }, setTrying] = useState(remembered);
  const rootRef = useRef(null);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  // After a failure the row goes back to its image. The room the display had
  // around it is given up only if the row is still below the screen; once it
  // is on the screen, or above it, the room stays so the page does not jump.
  const [held, setHeld] = useState(false);
  const capable = mode === 'live' && !failed;
  const onLost = useCallback(() => {
    const stage = stageRef.current;
    if (stage && stage.getBoundingClientRect().top < window.innerHeight) setHeld(true);
    setFailed(true);
  }, []);

  // The section's heading and the projects' text fall into place.
  useLayoutEffect(
    () => (falling ? startFalling(rootRef.current.closest('section')) : undefined),
    [look, falling, screen]
  );

  // A new choice starts again from the top of the section, so its motion can
  // be seen by scrolling down.
  const tryThis = (choice) => {
    const next = { look, falling, screen, ...choice };
    try {
      localStorage.setItem(TRY_KEY, JSON.stringify(next));
    } catch {
      // Only a convenience: without storage, the choice lasts until a reload.
    }
    flushSync(() => setTrying(next));
    const top = rootRef.current.closest('section').getBoundingClientRect().top;
    window.scrollBy({ top: top - window.innerHeight * 0.45, behavior: 'instant' });
  };

  // A reduced-motion preference can change while the page is open.
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!query) return undefined;
    const onChange = () => setChoice(detect());
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  // Fetch three.js and the models once the row is within about a screen and a
  // half of the reader.
  useEffect(() => {
    if (!capable || loaded) return undefined;
    let cancelled = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        import('./armourScene.js')
          .then(async (scene) => {
            const assets = await scene.loadAssets(chooseModels());
            if (cancelled) scene.disposeAssets(assets);
            else setLoaded({ scene, assets });
          })
          .catch(() => {
            if (!cancelled) onLost();
          });
      },
      { rootMargin: '150% 0px' }
    );
    observer.observe(stageRef.current);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [capable, loaded, onLost]);

  // Free the models when the page is left.
  useEffect(() => () => loaded?.scene.disposeAssets(loaded.assets), [loaded]);

  // Draw the display where the row is, and follow the scroll.
  useEffect(() => {
    if (!capable || !loaded) return undefined;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const media = stage.querySelector('.featured-study__media');
    const content = stage.querySelector('.featured-study__content');
    let mounted = null;
    try {
      mounted = loaded.scene.mountScene(canvas, loaded.assets, { onLost });
    } catch {
      onLost();
      return undefined;
    }

    let frame = 0;
    let last = 0;
    let visible = false;
    let ready = false;
    let over = false;
    mounted
      .warm()
      .then((ok) => {
        if (over || !ok) return;
        ready = true;
        schedule();
      })
      .catch(() => {
        if (!over) onLost();
      });
    // The scroll position the pose is drawn for; it trails the real one a
    // little so wheel steps read as one move.
    let shown = null;
    let view = null;
    let pose = null;
    let centre = 0;
    let placed = '';

    const draw = (now) => {
      frame = 0;
      if (!ready) return;
      const viewWidth = document.documentElement.clientWidth;
      const viewHeight = window.innerHeight;
      const stageRect = stage.getBoundingClientRect();
      const mediaRect = media.getBoundingClientRect();
      const layout = armourLayout({
        viewWidth,
        viewHeight,
        stage: box(stageRect),
        media: box(mediaRect),
        content: box(content.getBoundingClientRect()),
        stacked: window.matchMedia(STACKED).matches,
      });
      const left = Math.floor(layout.canvas.left);
      const top = Math.floor(layout.canvas.top);
      const width = Math.max(1, Math.ceil(layout.canvas.right) - left);
      const height = Math.max(1, Math.ceil(layout.canvas.bottom) - top);
      // The canvas is part of the page: it scrolls with the row, so the
      // display stays locked to it with no help from this loop.
      const where = `${Math.round(left - stageRect.left)},${Math.round(top - stageRect.top)},${width},${height}`;
      if (where !== placed) {
        placed = where;
        canvas.style.left = `${Math.round(left - stageRect.left)}px`;
        canvas.style.top = `${Math.round(top - stageRect.top)}px`;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
      }
      view = { width, height, x: layout.anchor.x - left, y: layout.anchor.y - top, size: layout.height };

      // 0 when the display is centred in the part of the screen under the
      // header.
      centre = layout.anchor.y;
      const target = rowProgress(centre, HEADER, viewHeight - HEADER);
      const elapsed = last && now ? Math.min(100, now - last) : 0;
      last = now || 0;
      if (shown === null) shown = target;
      else if (elapsed) shown += (target - shown) * (1 - Math.exp(-elapsed / FOLLOW_MS));
      if (Math.abs(target - shown) < 0.0005) shown = target;

      const light = document.documentElement.getAttribute('data-theme') === 'light';
      pose = armourPose(shown, layout.side);
      mounted.render({ view, pose, light });
      setLive(true);
      if (shown !== target && visible) frame = requestAnimationFrame(draw);
      else last = 0;
    };
    const schedule = () => {
      if (!frame && visible) frame = requestAnimationFrame(draw);
    };

    // Draw only while the row is on, or about to be on, the screen. Off the
    // screen nothing runs; on the way back the pose starts from where the
    // page is, not from where it was.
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
    onScreen.observe(stage);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const theme = new MutationObserver(schedule);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    // For the capture and clearance scripts: draw the exact pose for the
    // current position, and report where the pieces are on the screen.
    stage.featured3d = {
      get frames() {
        return mounted.frames;
      },
      settle() {
        shown = null;
        last = 0;
        if (frame) cancelAnimationFrame(frame);
        draw();
      },
      boxes() {
        if (!view) return null;
        const origin = canvas.getBoundingClientRect();
        const found = mounted.boxes({ width: origin.width, height: origin.height });
        for (const piece of Object.values(found)) {
          piece.left += origin.left;
          piece.right += origin.left;
          piece.top += origin.top;
          piece.bottom += origin.top;
        }
        return { ...found, canvas: box(origin), centre, pose, drawn: mounted.drawn };
      },
    };
    draw();

    return () => {
      if (frame) cancelAnimationFrame(frame);
      onScreen.disconnect();
      over = true;
      theme.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      delete stage.featured3d;
      mounted.dispose();
      setLive(false);
    };
  }, [capable, loaded, onLost]);

  const state = live && capable ? 'live' : 'flat';

  return (
    <div ref={rootRef} className="featured3d-root" data-featured3d-state={state} data-featured3d-reason={failed ? 'scene-failed' : reason}>
      <Projects look={look} screen={screen} />
      {TRYING && (
        <Suspense fallback={null}>
          <TryBar
            look={look}
            onLook={(id) => tryThis({ look: id })}
            falling={falling}
            onFalling={(on) => tryThis({ falling: on })}
            screen={screen}
            onScreen={(on) => tryThis({ screen: on })}
          />
        </Suspense>
      )}
      {finale && (
        <div
          ref={stageRef}
          className={`featured3d-stage${capable || held ? ' featured3d-stage--armed' : ''}${state === 'live' ? ' featured3d-stage--live' : ''}`}
        >
          <FeaturedStudy study={finale} index={featuredCaseStudies.length} />
          {capable && loaded && <canvas ref={canvasRef} className="featured3d__canvas" aria-hidden="true" />}
        </div>
      )}
    </div>
  );
}
