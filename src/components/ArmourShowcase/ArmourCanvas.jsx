import { useEffect, useRef, useState } from 'react';
import { createFollower } from '../../utils/follow.js';
import { HEADER, armourLayout, armourPose, rowProgress } from './armour.js';

// The live half of the armour display (ArmourShowcase.jsx): fetches three.js
// and the models as the row gets near, then draws the display where the row
// is and follows the scroll. Loaded only for visitors who get the live scene,
// so none of it is in the home page's first download.

// How quickly the pose catches up with the scroll position, in milliseconds.
// A spring (utils/follow.js), so the armour has a little weight: it eases
// off when the scroll starts and glides to rest when it stops.
const SMOOTH_MS = 260;
// The ?slash prototype sheathes the katana on the samurai's back.
const ending = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('slash') ? 'back' : 'side';
// Phones and tablets stack the image above the text.
const STACKED = '(max-width: 639px), (max-width: 900px) and (min-height: 521px)';

const box = (rect) => ({ left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom });

//   stageRef  the row's stage (ArmourShowcase.jsx)
//   models    { helmet, cuirass } model URLs
//   onLost    called if the scene cannot be loaded or drawn
//   onLive    called with true once the display is drawn, false when it stops
export default function ArmourCanvas({ stageRef, models, onLost, onLive }) {
  const [loaded, setLoaded] = useState(null);
  const canvasRef = useRef(null);

  // Fetch three.js and the models once the row is within about a screen and a
  // half of the reader.
  useEffect(() => {
    if (loaded) return undefined;
    let cancelled = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        import('./armourScene.js')
          .then(async (scene) => {
            const assets = await scene.loadAssets(models);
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
  }, [loaded, onLost, stageRef, models]);

  // Free the models when the page is left.
  useEffect(() => () => loaded?.scene.disposeAssets(loaded.assets), [loaded]);

  // Draw the display where the row is, and follow the scroll.
  useEffect(() => {
    if (!loaded) return undefined;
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

    const stacked = window.matchMedia(STACKED);
    let frame = 0;
    let last = 0;
    let visible = false;
    let ready = false;
    let over = false;
    let shownLive = false;
    // What the last frame drew. A frame that would draw the same picture is
    // skipped: the canvas keeps showing it, so the GPU does no work while the
    // page scrolls with the display already in place.
    let drawn = '';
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
    const follow = createFollower(SMOOTH_MS);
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
      const layout = armourLayout({
        ending,
        viewWidth,
        viewHeight,
        stage: box(stageRect),
        media: box(media.getBoundingClientRect()),
        content: box(content.getBoundingClientRect()),
        stacked: stacked.matches,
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
      // The first frame after a pause counts as one frame, so the move starts
      // at once instead of a frame late.
      const elapsed = last && now ? now - last : 16;
      last = now || 0;
      // The ?slash prototype follows the page exactly, with no smoothing.
      shown = ending === 'back' ? target : follow.step(target, elapsed);

      const light = document.documentElement.getAttribute('data-theme') === 'light';
      pose = armourPose(shown, layout.side, ending);
      const picture = `${shown}:${layout.side}:${width}x${height}:${view.x}:${view.y}:${view.size}:${light}:${window.devicePixelRatio}`;
      if (picture !== drawn) {
        drawn = picture;
        mounted.render({ view, pose, light });
      }
      if (!shownLive) {
        shownLive = true;
        onLive(true);
      }
      if ((shown !== target || !follow.settled) && visible) frame = requestAnimationFrame(draw);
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
          follow.reset();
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
    stage.armourDisplay = {
      get frames() {
        return mounted.frames;
      },
      settle() {
        shown = null;
        follow.reset();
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
      delete stage.armourDisplay;
      mounted.dispose();
      onLive(false);
    };
  }, [loaded, onLost, onLive, stageRef]);

  return loaded ? <canvas ref={canvasRef} className="armour-stage__canvas" aria-hidden="true" /> : null;
}
