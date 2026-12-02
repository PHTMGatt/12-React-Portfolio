import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FeaturedStudyContent } from '../FeaturedStudy/FeaturedStudy';
import ProjectImage from '../ProjectImage/ProjectImage';
import { SCREENS, cut, inside } from './layers.js';
import './LayeredScreen.css';

// A featured project whose screenshot is a physical thing: a slab standing a
// little off the page, with parts of the real interface lifted off it in
// layers. Nothing turns. The scene's vanishing point stays at the middle of
// the window, so as the row scrolls past it is seen from below, straight on,
// then from above, the way a real object on the page would be. Opening the
// case study packs the layers flat, then the picture grows into the case
// study's own picture (a view transition, where the browser has one).

const REDUCED = '(prefers-reduced-motion: reduce)';
const SIZES = '(max-width: 900px) calc(100vw - 2rem), 620px';
const SLICES = [0, 1, 2, 3, 4, 5];
const PACK_MS = 240;
const clamp01 = (value) => Math.min(1, Math.max(0, value));
const smooth = (t) => t * t * (3 - 2 * t);

// The case study is a separate chunk: fetch it early so it is ready to show.
const warm = () => import('../../pages/CaseStudy/CaseStudy');

// Resolves once the case study's picture is on the page, or after a moment.
// A timer, not an animation frame: the browser holds the page's frames still
// while it waits for this.
const pictureReady = () =>
  new Promise((resolve) => {
    const started = performance.now();
    const look = () => {
      const picture = document.querySelector('.case-study__hero img');
      if (picture?.complete || performance.now() - started > 1200) resolve();
      else window.setTimeout(look, 20);
    };
    look();
  });

export default function LayeredScreen({ study, index = 0 }) {
  const sceneRef = useRef(null);
  const navigate = useNavigate();
  const to = `/work/${study.slug}`;
  const { width, height, parts } = SCREENS[study.slug];

  useEffect(() => {
    const scene = sceneRef.current;
    const reduced = window.matchMedia(REDUCED);
    let frame = 0;
    const place = () => {
      frame = 0;
      const rect = scene.getBoundingClientRect();
      const view = window.innerHeight;
      // With reduced motion the layers are simply out, seen straight on.
      const still = reduced.matches;
      const out = still ? 1 : smooth(clamp01((view * 0.96 - rect.top) / (view * 0.42)));
      // Up and down the eye is truly the middle of the window. Sideways it only
      // leans that way, so the layers stay in register while the row is read.
      const middle = rect.width / 2;
      const eyeX = still ? middle : middle + 0.3 * (inside(window.innerWidth / 2 - rect.left, rect.width) - middle);
      const eyeY = still ? rect.height / 2 : inside(view / 2 - rect.top, rect.height);
      scene.style.setProperty('--out', out.toFixed(4));
      scene.style.setProperty('--eye-x', `${eyeX.toFixed(1)}px`);
      scene.style.setProperty('--eye-y', `${eyeY.toFixed(1)}px`);
      // Heights are given for a 620px picture; a smaller one stands less tall.
      scene.style.setProperty('--k', Math.min(1.1, Math.max(0.55, rect.width / 620)).toFixed(3));
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(place);
    };
    place();
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        warm().catch(() => {});
        near.disconnect();
      },
      { rootMargin: '600px' }
    );
    near.observe(scene);
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    reduced.addEventListener('change', queue);
    return () => {
      cancelAnimationFrame(frame);
      near.disconnect();
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
      reduced.removeEventListener('change', queue);
    };
  }, []);

  // Every link to this case study packs the screen flat first, then lets the
  // browser carry the picture across. With reduced motion, without view
  // transitions, or for a new-tab click, it stays an ordinary link.
  const open = (event) => {
    const link = event.target.closest('a');
    if (!link || link.getAttribute('href') !== to) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!document.startViewTransition || window.matchMedia(REDUCED).matches) return;
    event.preventDefault();
    const scene = sceneRef.current;
    if ('closing' in scene.dataset) return;
    scene.dataset.closing = '';
    window.setTimeout(() => {
      scene.dataset.flat = '';
      document.documentElement.dataset.carrying = '';
      const carried = document.startViewTransition(async () => {
        navigate(to);
        await pictureReady();
      });
      // If the browser gives up on the move, the page has still changed.
      const done = () => delete document.documentElement.dataset.carrying;
      carried.ready.catch(() => {});
      carried.finished.then(done, done);
    }, PACK_MS);
  };

  return (
    <article className={`featured-study${index % 2 ? ' featured-study--flip' : ''}`} onClickCapture={open}>
      <Link ref={sceneRef} to={to} className="layered" tabIndex={-1} aria-hidden="true">
        <span className="layered__body">
          {SLICES.map((n) => (
            <span key={n} className="layered__slice" style={{ '--n': n }} />
          ))}
          <span className="layered__face">
            <ProjectImage
              image={study.image}
              alt=""
              sizes={SIZES}
              title={study.title}
              stack={study.stack}
              summary={study.tagline}
            />
          </span>
          {parts.map((part) => {
            const { box, picture, corners } = cut(part, width, height);
            return (
              <span
                key={part.name}
                className={`layered__part${part.touch ? ' layered__part--touch' : ''}`}
                style={{ ...box, '--floor': part.floor, '--lift': part.lift, '--on': part.floor ? 1 : 0, '--corners': corners }}
              >
                <span className="layered__hole" />
                <span className="layered__shade" />
                <span className="layered__plate">
                  <span className="layered__rise">
                    <span className="layered__edge" />
                    <span className="layered__top">
                      <img src={study.image.src} srcSet={study.image.srcSet} sizes={SIZES} alt="" style={picture} decoding="async" />
                    </span>
                  </span>
                </span>
              </span>
            );
          })}
        </span>
      </Link>

      <FeaturedStudyContent study={study} />
    </article>
  );
}
