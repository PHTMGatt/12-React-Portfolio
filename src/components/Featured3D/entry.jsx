import { useCallback, useEffect, useRef, useState } from 'react';
import FeaturedStudy from '../FeaturedStudy/FeaturedStudy';
import { caseStudies, featuredCaseStudies } from '../../data/caseStudies';
import { chooseMode } from '../Scroll3D/scroll3d.js';
import { VARIANTS, cardPose, katanaPose, rowProgress } from './featured3d.js';
import './Featured3D.css';

// VITE_FEATURED_3D=true: the home page's featured rows keep their layout and
// their normal scrolling, and each row's image becomes a solid 3D panel that
// swings in as its row crosses the screen. The last row is the 3D modding
// showcase, where the Ivory Katana comes out through the panel.
// vite.config.js points the `featured3d-entry` alias here.
//
// The rows are the same FeaturedStudy rows as the flat page, and that is what
// stays on screen for anyone who prefers reduced motion, saves data, has no
// WebGL or a low-power device, or whose model fails to load. three.js, the
// model and the images are fetched as the section gets near. One canvas, one
// WebGL context, drawn only when the scroll position changes.

// The 3D modding showcase joins the featured list only here, as the last row.
const finale = caseStudies.find((study) => study.slug === '3d-modding-showcase');
const studies = finale ? [...featuredCaseStudies, finale] : featuredCaseStudies;

// How quickly the panels catch up with the scroll position, in milliseconds.
const FOLLOW_MS = 110;
// The canvas is taller than the screen by this share at the top and bottom,
// so native scrolling never shows its edge before the next frame is drawn.
const OVERSCAN = 0.2;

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

export default function Featured3D() {
  const [{ mode, reason }, setChoice] = useState(detect);
  const [loaded, setLoaded] = useState(null);
  const [failed, setFailed] = useState(false);
  const [live, setLive] = useState(false);
  const rootRef = useRef(null);
  const canvasRef = useRef(null);
  const capable = mode === 'live' && !failed;
  const onLost = useCallback(() => setFailed(true), []);

  // A reduced-motion preference can change while the page is open.
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!query) return undefined;
    const onChange = () => setChoice(detect());
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  // Fetch everything once the section is within a screen of the reader.
  useEffect(() => {
    if (!capable || loaded) return undefined;
    let cancelled = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        import('./featuredScene.js')
          .then(async (scene) => {
            const assets = await scene.loadAssets(studies.map((study) => study.image.src));
            if (cancelled) scene.disposeAssets(assets);
            else setLoaded({ scene, assets });
          })
          .catch(() => {
            if (!cancelled) setFailed(true);
          });
      },
      { rootMargin: '100% 0px' }
    );
    observer.observe(rootRef.current);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [capable, loaded]);

  // Draw the panels where the rows' images are, and follow the scroll.
  useEffect(() => {
    if (!capable || !loaded) return undefined;
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const medias = [...root.querySelectorAll('.featured-study__media')];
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
    // How far the drawn poses trail the real scroll position, in pixels.
    let trail = 0;
    let lastTop = null;
    let sized = '';

    const draw = (now) => {
      frame = 0;
      const viewWidth = document.documentElement.clientWidth;
      const viewHeight = window.innerHeight;
      const rootRect = root.getBoundingClientRect();
      // Ease the poses toward the scroll position, so wheel steps read as one
      // move. The panels themselves never trail: the canvas scrolls with the
      // page, so each stays locked to its row.
      const elapsed = last && now ? Math.min(100, now - last) : 16;
      last = now || 0;
      if (lastTop !== null) trail += lastTop - rootRect.top;
      lastTop = rootRect.top;
      trail *= Math.exp(-elapsed / FOLLOW_MS);
      if (Math.abs(trail) < 0.5) trail = 0;

      const pad = Math.round(viewHeight * OVERSCAN);
      const size = { width: viewWidth, height: viewHeight + pad * 2 };
      if (sized !== `${size.width}x${size.height}`) {
        sized = `${size.width}x${size.height}`;
        canvas.style.width = `${size.width}px`;
        canvas.style.height = `${size.height}px`;
      }
      canvas.style.transform = `translate(${-rootRect.left}px, ${-rootRect.top - pad}px)`;

      // Phones stack the image above the text and get a smaller motion.
      const stacked = viewWidth <= 900;
      const amount = viewWidth <= 760 ? 0.62 : viewHeight <= 500 ? 0.8 : 1;
      let katana = null;
      const rows = medias.map((media, index) => {
        const rect = media.getBoundingClientRect();
        if (rect.bottom < -pad * 2 || rect.top > viewHeight + pad * 2) return null;
        const centre = rect.top + rect.height / 2;
        const progress = rowProgress(centre + trail, 0, viewHeight);
        const pose = cardPose(progress, VARIANTS[index % VARIANTS.length], amount);
        const row = {
          ...pose,
          x: rect.left + rect.width / 2 - viewWidth / 2,
          y: viewHeight / 2 - centre,
          width: rect.width,
          lift: pose.lift * rect.width,
        };
        if (index === medias.length - 1) {
          const blade = katanaPose(progress, stacked ? 'stacked' : 'wide');
          if (blade.build > 0.002) {
            katana = {
              ...blade,
              x: row.x + blade.x * rect.width,
              y: row.y + blade.y * rect.width,
              z: row.lift + blade.z * rect.width,
              halfLength: blade.halfLength * rect.width,
            };
          }
        }
        return row;
      });
      mounted.render({ size, rows, katana });
      setLive(true);
      if (trail !== 0) frame = requestAnimationFrame(draw);
      else last = 0;
    };
    const schedule = () => {
      if (!frame && visible) frame = requestAnimationFrame(draw);
    };

    // Only draw while the rows are on, or about to be on, the screen.
    const onScreen = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        schedule();
      },
      { rootMargin: '30% 0px' }
    );
    onScreen.observe(root);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    // For the capture scripts: draw the exact pose for the current position.
    root.featured3d = {
      get frames() {
        return mounted.frames;
      },
      settle() {
        trail = 0;
        lastTop = null;
        if (frame) cancelAnimationFrame(frame);
        draw();
      },
    };
    draw();

    return () => {
      if (frame) cancelAnimationFrame(frame);
      onScreen.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      delete root.featured3d;
      mounted.dispose();
      setLive(false);
    };
  }, [capable, loaded, onLost]);

  const state = live && capable ? 'live' : 'flat';

  return (
    <div
      ref={rootRef}
      className={`featured3d-root${state === 'live' ? ' featured3d-root--live' : ''}`}
      data-featured3d-state={state}
      data-featured3d-reason={failed ? 'scene-failed' : reason}
    >
      {studies.map((study, index) => (
        <FeaturedStudy key={study.slug} study={study} index={index} />
      ))}
      {capable && loaded && <canvas ref={canvasRef} className="featured3d__canvas" aria-hidden="true" />}
    </div>
  );
}
