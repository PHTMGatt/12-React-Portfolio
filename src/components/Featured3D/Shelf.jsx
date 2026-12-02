import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FeaturedStudyContent } from '../FeaturedStudy/FeaturedStudy';
import CaseFaces from './CaseFaces.jsx';
import { edgeColour } from './edges.js';
import { HEADER, rowProgress } from './featured3d.js';
import { openAmount, shelfPose, shelfSize } from './shelf.js';
import './Shelf.css';

// The featured projects as a shelf of solid cases, each made from the
// project's own screenshot. One case faces the reader, with its text below.
// The others are turned, with their names on their edges; choosing one turns
// the shelf to it. Scrolling in opens the first case, and scrolling fast sends
// a wave along the shelf that settles when the page stops.
//
// The cases are ordinary HTML with CSS 3D transforms, so there is nothing to
// download. For a keyboard or screen reader this is a set of tabs: the cases
// themselves are for pointers only. With reduced motion nothing moves.

const REDUCED = '(prefers-reduced-motion: reduce)';

// How quickly each part catches up, in milliseconds.
const TURN_MS = 190;
const OPEN_MS = 110;
const HOVER_MS = 120;
const TILT_MS = 220;
const SETTLE_MS = 480;
// The most the shelf leans toward the pointer, in degrees.
const TILT = 3.5;

export default function Shelf({ studies }) {
  const count = studies.length;
  const [active, setActive] = useState(0);
  const [focused, setFocused] = useState(-1);
  const stageRef = useRef(null);
  const groupRef = useRef(null);
  const tabs = useRef([]);
  const moves = useRef(null);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const group = groupRef.current;
    const cases = [...group.children];
    const shades = cases.map((one) => one.querySelector('.shelf__shade'));
    const reduced = window.matchMedia(REDUCED);
    const now = { focus: 0, open: null, swell: 0, phase: 0, nudges: studies.map(() => 0), x: 0, y: 0 };
    const goal = { focus: 0, hover: -1, x: 0, y: 0 };
    let size = null;
    let frame = 0;
    let last = 0;
    let scrolled = window.scrollY;

    const paint = (moving) => {
      const { cases: poses, back } = shelfPose(size, { count, ...now });
      // Whole pixels at rest keep the screenshots sharp.
      const px = (value) => `${moving ? value.toFixed(2) : Math.round(value)}px`;
      group.style.transform = `translateZ(${px(-back)}) rotateX(${now.y.toFixed(3)}deg) rotateY(${now.x.toFixed(3)}deg)`;
      poses.forEach((pose, i) => {
        const place = size.upright
          ? `translate3d(0, ${px(pose.position)}, ${px(pose.z)})`
          : `translate3d(${px(pose.position)}, ${px(pose.lift)}, ${px(pose.z)})`;
        const turn = size.upright ? `rotateX(${(-pose.angle).toFixed(3)}deg)` : `rotateY(${pose.angle.toFixed(3)}deg)`;
        cases[i].style.transform = `${place} rotateZ(${pose.roll.toFixed(3)}deg) ${turn}`;
        shades[i].style.opacity = pose.shade.toFixed(3);
      });
    };

    const openGoal = () => {
      if (reduced.matches) return 1;
      const rect = stage.getBoundingClientRect();
      return openAmount(rowProgress(rect.top + rect.height / 2, HEADER, window.innerHeight - HEADER));
    };

    const step = (time) => {
      frame = 0;
      const elapsed = last ? Math.min(64, time - last) : 16;
      last = time;
      let moving = false;
      const follow = (from, to, speed, close) => {
        if (Math.abs(to - from) < close) return to;
        moving = true;
        return from + (to - from) * (1 - Math.exp(-elapsed / speed));
      };
      now.open = follow(now.open, openGoal(), OPEN_MS, 0.001);
      now.focus = follow(now.focus, goal.focus, TURN_MS, 0.001);
      now.x = follow(now.x, goal.x, TILT_MS, 0.01);
      now.y = follow(now.y, goal.y, TILT_MS, 0.01);
      now.swell = follow(now.swell, 0, SETTLE_MS, 0.004);
      now.nudges = now.nudges.map((value, i) => follow(value, i === goal.hover ? 1 : 0, HOVER_MS, 0.004));
      if (now.swell) now.phase += elapsed * 0.006;
      paint(moving);
      if (moving) schedule();
      else last = 0;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(step);
    };
    // Everything straight to where it should be, with no movement.
    const jump = () => {
      Object.assign(now, { focus: goal.focus, open: openGoal(), swell: 0, x: 0, y: 0 });
      now.nudges = now.nudges.map(() => 0);
      paint(false);
    };

    const measure = () => {
      size = shelfSize({ room: stage.clientWidth, viewHeight: window.innerHeight, count });
      stage.dataset.upright = size.upright;
      stage.style.height = `${size.stage}px`;
      stage.style.perspective = `${size.perspective}px`;
      stage.style.setProperty('--w', `${size.width}px`);
      stage.style.setProperty('--h', `${size.height}px`);
      stage.style.setProperty('--d', `${size.depth}px`);
      jump();
    };

    const onScroll = () => {
      const moved = window.scrollY - scrolled;
      scrolled = window.scrollY;
      if (reduced.matches) return;
      const rect = stage.getBoundingClientRect();
      if (rect.bottom < -200 || rect.top > window.innerHeight + 200) {
        // Off the screen nothing runs; it is already right on the way back.
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        last = 0;
        jump();
        return;
      }
      now.swell = Math.min(1, now.swell + Math.abs(moved) / 900);
      schedule();
    };
    const onPointer = (event) => {
      if (event.pointerType !== 'mouse' || reduced.matches) return;
      const rect = stage.getBoundingClientRect();
      goal.x = ((event.clientX - rect.left) / rect.width - 0.5) * 2 * TILT;
      goal.y = ((event.clientY - rect.top) / rect.height - 0.5) * -2 * TILT * 0.6;
      goal.hover = cases.findIndex((one) => one.contains(event.target));
      schedule();
    };
    const onLeave = () => {
      Object.assign(goal, { x: 0, y: 0, hover: -1 });
      if (!reduced.matches) schedule();
    };

    moves.current = {
      choose(index) {
        if (goal.focus === index) return;
        goal.focus = index;
        if (reduced.matches) {
          jump();
          return;
        }
        now.swell = Math.max(now.swell, 0.6);
        schedule();
      },
    };

    measure();
    const resized = new ResizeObserver(measure);
    resized.observe(stage.parentElement);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', onScroll, { passive: true });
    stage.addEventListener('pointermove', onPointer);
    stage.addEventListener('pointerleave', onLeave);
    reduced.addEventListener('change', jump);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      resized.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', onScroll);
      stage.removeEventListener('pointermove', onPointer);
      stage.removeEventListener('pointerleave', onLeave);
      reduced.removeEventListener('change', jump);
    };
  }, [count, studies]);

  useEffect(() => {
    moves.current.choose(active);
  }, [active]);

  const onKeyDown = (event) => {
    const to = {
      ArrowRight: (active + 1) % count,
      ArrowDown: (active + 1) % count,
      ArrowLeft: (active + count - 1) % count,
      ArrowUp: (active + count - 1) % count,
      Home: 0,
      End: count - 1,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    setActive(to);
    tabs.current[to].focus({ preventScroll: true });
  };

  return (
    <div className="shelf">
      <div className="shelf__tabs sr-only" role="tablist" aria-label="Featured projects" onKeyDown={onKeyDown}>
        {studies.map((study, i) => (
          <button
            key={study.slug}
            ref={(element) => {
              tabs.current[i] = element;
            }}
            type="button"
            role="tab"
            id={`shelf-tab-${study.slug}`}
            aria-controls={`shelf-panel-${study.slug}`}
            aria-selected={i === active}
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            onFocus={(event) => setFocused(event.currentTarget.matches(':focus-visible') ? i : -1)}
            onBlur={() => setFocused(-1)}
          >
            {study.title}
          </button>
        ))}
      </div>

      <div ref={stageRef} className="shelf__stage" aria-hidden="true">
        <div className="shelf__floor" />
        <div ref={groupRef} className="shelf__group">
          {studies.map((study, i) => (
            <div
              key={study.slug}
              className={`shelf__case${i === active ? ' is-active' : ''}${i === focused ? ' is-focused' : ''}`}
              style={{ '--edge': edgeColour(study.slug) }}
              onClick={() => setActive(i)}
            >
              {/* The open case links to its case study, as the image always
                  did. A turned one is opened first. */}
              <CaseFaces
                study={study}
                sizes="(max-width: 760px) calc(100vw - 2rem), 760px"
                onClick={(event) => {
                  if (i !== active) event.preventDefault();
                }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Every project's text is in the page and takes up the same space, so
          nothing below moves when the choice changes. */}
      <div className="shelf__panels">
        {studies.map((study, i) => (
          <div
            key={study.slug}
            id={`shelf-panel-${study.slug}`}
            role="tabpanel"
            aria-labelledby={`shelf-tab-${study.slug}`}
            className={`shelf__panel${i === active ? ' is-active' : ''}`}
          >
            <FeaturedStudyContent study={study} />
          </div>
        ))}
      </div>
    </div>
  );
}
