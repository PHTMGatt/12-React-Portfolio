import { useEffect, useRef, useState } from 'react';
import ProjectCard from '../ProjectCard/ProjectCard';
import { projects } from '../../data/projects';
import poster from '../../assets/3d/ivory-katana-poster.webp';
import { activeBeat, chooseMode, sectionProgress } from './scroll3d.js';
import './Scroll3DSection.css';

// Scroll-driven 3D prototype (home page, behind VITE_SCROLL_3D). The Ivory
// Katana moves through three shots, one per note, as the reader scrolls
// through a pinned stage (the shots are in scroll3d.js). Visitors who
// prefer reduced motion, have no WebGL, save data or run a low-power device
// get the same section with a still image instead, and nothing from three.js
// is downloaded for them.

const beats = [
  {
    title: 'Made with Meshy AI',
    body: 'The Ivory Fang: an ivory-wrapped katana with a bronze tsuba, the blade of my Dragon & Ivory set for Assassin’s Creed Shadows.',
  },
  {
    title: 'Cut down for the web',
    body: 'Headless Blender takes the remaster from 119k to 12k triangles with 1K WebP textures, so the whole model is 0.57 MB and only loads when you get here.',
  },
  {
    title: 'Shown in the showcase',
    body: 'The full-resolution model lives in Forge & Mod, my 3D modding showcase, with orbit controls, lighting presets and hotspots.',
  },
];

const showcase = projects.find((project) => project.id === '3d-modding-showcase');

const hasWebGL = () => {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
};

// Read once, before the first paint, so the layout never switches under the reader.
const detectMode = () => {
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

const Scroll3DSection = () => {
  const [{ mode, reason }] = useState(detectMode);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const trackRef = useRef(null);
  const canvasRef = useRef(null);
  const live = mode === 'live';

  useEffect(() => {
    if (!live) return undefined;
    const section = trackRef.current;
    const canvas = canvasRef.current;
    const beatNodes = [...section.querySelectorAll('.scroll3d__beat')];
    const navHeight = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-height')) || 0;
    let scene = null;
    let cancelled = false;
    let loading = false;
    let visible = false;

    const progress = () => {
      const rect = section.getBoundingClientRect();
      return sectionProgress(rect.top, rect.height, window.innerHeight, navHeight);
    };

    const update = () => {
      const p = progress();
      section.style.setProperty('--scroll3d-progress', p.toFixed(4));
      const current = activeBeat(p, beatNodes.length);
      beatNodes.forEach((node, index) => node.toggleAttribute('data-active', index === current));
      scene?.setProgress(p);
    };

    const load = () => {
      if (loading) return;
      loading = true;
      import('./katanaScene.js')
        .then(({ mountKatana }) => mountKatana(canvas, { progress: progress(), onLost: () => setFailed(true) }))
        .then((mounted) => {
          if (cancelled) return mounted.dispose();
          scene = mounted;
          setReady(true);
          return undefined;
        })
        .catch(() => {
          if (!cancelled) setFailed(true);
        });
    };

    const onScroll = () => {
      if (visible) update();
    };
    const onResize = () => {
      scene?.resize();
      update();
    };

    // Start loading a screen or so before the section arrives; only follow
    // scroll while it is on screen.
    const nearby = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) load();
      },
      { rootMargin: '100% 0px' }
    );
    const onScreen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) update();
    });
    nearby.observe(section);
    onScreen.observe(section);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    update();

    return () => {
      cancelled = true;
      nearby.disconnect();
      onScreen.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      scene?.dispose();
    };
  }, [live]);

  const state = live && !failed ? 'live' : 'static';

  return (
    <section
      className={`scroll3d scroll3d--${live ? 'pinned' : 'still'}`}
      aria-labelledby="scroll3d-title"
      data-scroll3d-state={state}
      data-scroll3d-reason={failed ? 'scene-failed' : reason}
    >
      <div ref={trackRef} className="scroll3d__track">
        <div className="scroll3d__sticky">
          <div className="container scroll3d__grid">
            <div className="scroll3d__copy">
              <p className="eyebrow">3D and modding</p>
              <h2 id="scroll3d-title" className="section-title">
                From a generated model to the page
              </h2>
              <ol className="scroll3d__beats">
                {beats.map((beat, index) => (
                  <li key={beat.title} className="scroll3d__beat" data-active={index === 0 ? '' : undefined}>
                    <span className="scroll3d__index" aria-hidden="true">
                      0{index + 1}
                    </span>
                    <div>
                      <h3>{beat.title}</h3>
                      <p>{beat.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
  
            <figure className={`scroll3d__stage${ready && !failed ? ' is-ready' : ''}`}>
              <img
                className="scroll3d__poster"
                src={poster}
                width="960"
                height="902"
                alt="Ivory Katana 3D model: an ivory-wrapped katana with a bronze guard"
                loading="lazy"
                decoding="async"
              />
              {live && <canvas ref={canvasRef} className="scroll3d__canvas" aria-hidden="true" />}
              {live && <span className="scroll3d__rail" aria-hidden="true" />}
              <figcaption>Made by Bryen with Meshy AI (v2 remaster).</figcaption>
            </figure>
          </div>
        </div>
      </div>

      {showcase && (
        <div className="container scroll3d__card">
          <ProjectCard project={showcase} imageSizes="(max-width: 760px) calc(100vw - 2rem), min(700px, 56vw)" />
        </div>
      )}
    </section>
  );
};

export default Scroll3DSection;
