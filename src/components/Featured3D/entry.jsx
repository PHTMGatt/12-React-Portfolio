import { useCallback, useEffect, useRef, useState } from 'react';
import FeaturedStudy from '../FeaturedStudy/FeaturedStudy';
import { caseStudies, featuredCaseStudies } from '../../data/caseStudies';
import { chooseMode } from '../Scroll3D/scroll3d.js';

// VITE_FEATURED_3D=true: the home page's featured work becomes a pinned 3D
// stage. vite.config.js points the `featured3d-entry` alias here.
//
// The flat cards are what the page starts with, and what it keeps for anyone
// who prefers reduced motion, saves data, has no WebGL or a low-power device,
// or whose model fails to load. The stage, three.js, the model and the images
// are fetched as the section gets near; the stage takes over only once all of
// it is ready, and only while the reader has not yet scrolled into the cards,
// so nothing they are reading moves.

// The stage ends on the 3D modding showcase: that is where the katana comes
// out of the page. It joins the featured list only here.
const finale = caseStudies.find((study) => study.slug === '3d-modding-showcase');
const studies = finale ? [...featuredCaseStudies, finale] : featuredCaseStudies;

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

const navHeight = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-height')) || 0;

export default function Featured3D() {
  const [{ mode, reason }, setChoice] = useState(detect);
  const [loaded, setLoaded] = useState(null);
  const [failed, setFailed] = useState(false);
  const [live, setLive] = useState(false);
  const rootRef = useRef(null);
  const activeRef = useRef(0);
  const returnTo = useRef(null);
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
        Promise.all([import('./Featured3DStage.jsx'), import('./featuredScene.js')])
          .then(async ([stage, scene]) => {
            const assets = await scene.loadAssets(studies.map((study) => study.image.src));
            if (cancelled) scene.disposeAssets(assets);
            else setLoaded({ Stage: stage.default, scene, assets });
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

  // Take over from the flat cards only while their top is still below the
  // navigation bar: before the reader is among them.
  useEffect(() => {
    if (!capable || !loaded || live) return undefined;
    const check = () => {
      if (rootRef.current.getBoundingClientRect().top >= navHeight() - 4) setLive(true);
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    return () => window.removeEventListener('scroll', check);
  }, [capable, loaded, live]);

  // Back to the flat cards (reduced motion turned on, or the scene was lost):
  // keep the project the reader was on in view.
  useEffect(() => {
    if (capable || !live) return;
    returnTo.current = activeRef.current;
    setLive(false);
  }, [capable, live]);
  useEffect(() => {
    if (live || returnTo.current === null) return;
    const card = rootRef.current.querySelectorAll('.featured-study')[returnTo.current];
    returnTo.current = null;
    card?.scrollIntoView({ block: 'center', behavior: 'instant' });
  }, [live]);

  const Stage = loaded?.Stage;
  const state = live && capable ? 'live' : 'flat';

  return (
    <div
      ref={rootRef}
      className="featured3d-root"
      data-featured3d-state={state}
      data-featured3d-reason={failed ? 'scene-failed' : reason}
    >
      {state === 'live' ? (
        <Stage studies={studies} scene={loaded.scene} assets={loaded.assets} activeRef={activeRef} onLost={onLost} />
      ) : (
        studies.map((study, index) => <FeaturedStudy key={study.slug} study={study} index={index} />)
      )}
    </div>
  );
}
