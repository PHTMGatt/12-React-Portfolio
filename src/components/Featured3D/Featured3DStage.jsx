import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FeaturedStudyContent } from '../FeaturedStudy/FeaturedStudy';
import { sectionProgress } from '../Scroll3D/scroll3d.js';
import { SCREENS_PER_PART, activeIndex, progressFor, timelineParts } from './featured3d.js';
import './Featured3D.css';

// The pinned 3D stage. The canvas is decoration: every word and link is real
// HTML beside it. Only the current project's text is shown and reachable; the
// numbered picker moves between projects for keyboard and screen-reader users.

const navHeight = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-height')) || 0;

const Featured3DStage = ({ studies, scene, assets, activeRef, onLost }) => {
  const [active, setActive] = useState(0);
  const trackRef = useRef(null);
  const canvasRef = useRef(null);
  const hitRef = useRef(null);
  const count = studies.length;

  useEffect(() => {
    const track = trackRef.current;
    const hit = hitRef.current;
    let visible = false;
    let mounted = null;

    const progress = () => {
      const rect = track.getBoundingClientRect();
      return sectionProgress(rect.top, rect.height, window.innerHeight, navHeight());
    };
    // The stage runs edge to edge, whatever the width of the column it is in.
    const bleed = () => {
      track.style.setProperty('--featured3d-bleed', '0px');
      track.style.setProperty('--featured3d-bleed', `${track.getBoundingClientRect().left}px`);
    };
    // 0 as the stage comes onto the screen, 1 once it is pinned.
    const entering = () => {
      const nav = navHeight();
      const span = window.innerHeight - nav;
      return Math.min(1, Math.max(0, (window.innerHeight - track.getBoundingClientRect().top) / span));
    };
    const update = () => {
      const p = progress();
      const current = activeIndex(p, count);
      activeRef.current = current;
      setActive(current);
      mounted?.setProgress(p, entering());
    };
    // Lay the (invisible) case-study link over the held card.
    const onFrame = ({ rect }) => {
      hit.hidden = !rect;
      if (!rect) return;
      hit.style.left = `${rect.left}px`;
      hit.style.top = `${rect.top}px`;
      hit.style.width = `${rect.width}px`;
      hit.style.height = `${rect.height}px`;
    };

    bleed();
    try {
      mounted = scene.mountScene(canvasRef.current, assets, { progress: progress(), enter: entering(), onLost, onFrame });
      // For the capture scripts: lets them step the scene to exact poses.
      track.featured3d = mounted;
    } catch {
      onLost();
      return undefined;
    }

    const onScroll = () => {
      if (visible) update();
    };
    const onResize = () => {
      bleed();
      mounted.resize();
      update();
    };
    // Only follow the scroll while the stage is on screen.
    const onScreen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) update();
    });
    onScreen.observe(track);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    update();

    return () => {
      onScreen.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      delete track.featured3d;
      mounted.dispose();
    };
  }, [scene, assets, count, activeRef, onLost]);

  const goTo = (index) => {
    const rect = trackRef.current.getBoundingClientRect();
    const nav = navHeight();
    const travel = rect.height - (window.innerHeight - nav);
    window.scrollTo({ top: window.scrollY + rect.top - nav + progressFor(index, count) * travel });
  };

  const skip = (event) => {
    const target = document.getElementById('all-projects');
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ block: 'center' });
    target.querySelector('a')?.focus({ preventScroll: true });
  };

  return (
    <>
      <p className="featured3d__skip">
        <a className="text-link" href="#all-projects" onClick={skip}>
          Skip to all projects
        </a>
      </p>
      <div
        ref={trackRef}
        className="featured3d"
        style={{ '--featured3d-travel': `${timelineParts(count) * SCREENS_PER_PART * 100}svh` }}
      >
        <div className="featured3d__sticky">
          <div className="featured3d__scene" aria-hidden="true">
            <canvas ref={canvasRef} className="featured3d__canvas" />
            <Link ref={hitRef} className="featured3d__hit" to={`/work/${studies[active].slug}`} tabIndex={-1} hidden />
          </div>

          <div className="container featured3d__grid">
            <div className="featured3d__copy">
              <nav className="featured3d__picker" aria-label="Featured projects">
                <ol>
                  {studies.map((study, index) => (
                    <li key={study.slug}>
                      <button type="button" aria-current={index === active ? 'true' : undefined} onClick={() => goTo(index)}>
                        <span aria-hidden="true">0{index + 1}</span>
                        <span className="sr-only">
                          Project {index + 1} of {count}: {study.title}
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
              </nav>

              <div className="featured3d__panels">
                {studies.map((study, index) => (
                  <article
                    key={study.slug}
                    className="featured3d__panel"
                    data-active={index === active ? '' : undefined}
                    inert={index !== active}
                  >
                    <FeaturedStudyContent study={study} />
                  </article>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Featured3DStage;
