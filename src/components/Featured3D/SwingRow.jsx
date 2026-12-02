import { useLayoutEffect, useRef } from 'react';
import { FeaturedStudyContent } from '../FeaturedStudy/FeaturedStudy';
import CaseFaces from './CaseFaces.jsx';
import { edgeColour } from './edges.js';
import { HEADER, rowProgress } from './featured3d.js';
import { PERSPECTIVE, swingPose, swingSize } from './swing.js';
import './SwingRow.css';

// A featured row whose screenshot is the front of a solid case. The case
// starts edge-on, showing its name, and swings open toward the text as the
// row scrolls in. It keeps turning slowly as it leaves, and closes again on
// the way back up. It is CSS 3D only, and the row's text is the normal text.
// With reduced motion the case stays in its resting pose.

const REDUCED = '(prefers-reduced-motion: reduce)';
const STACKED = '(max-width: 900px)';
// How quickly the case catches up, in milliseconds.
const FOLLOW_MS = 140;
const FACE_MS = 150;

export default function SwingRow({ study, index = 0 }) {
  const flip = index % 2 === 1;
  const stageRef = useRef(null);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const box = stage.querySelector('.shelf__case');
    const shade = stage.querySelector('.shelf__shade');
    const floor = stage.querySelector('.shelf__floor');
    const reduced = window.matchMedia(REDUCED);
    const stacked = window.matchMedia(STACKED);
    const now = { progress: 0, face: 0 };
    let over = 0;
    let size = null;
    let frame = 0;
    let last = 0;

    const goal = () => {
      if (reduced.matches) return 0;
      const rect = stage.getBoundingClientRect();
      return rowProgress(rect.top + rect.height / 2, HEADER, window.innerHeight - HEADER);
    };
    const paint = () => {
      const pose = swingPose(size, { ...now, side: flip && !stacked.matches ? -1 : 1 });
      box.style.transform = `translate3d(${pose.x.toFixed(2)}px, 0, ${pose.z.toFixed(2)}px) rotateY(${pose.angle.toFixed(3)}deg)`;
      box.style.setProperty('--name', pose.name.toFixed(3));
      shade.style.opacity = pose.shade.toFixed(3);
      floor.style.transform = `translateX(${pose.x.toFixed(2)}px) scaleX(${pose.across.toFixed(3)})`;
    };
    const step = (time) => {
      frame = 0;
      const elapsed = last ? Math.min(64, time - last) : 16;
      last = time;
      let moving = false;
      const follow = (from, to, speed) => {
        if (Math.abs(to - from) < 0.0008) return to;
        moving = true;
        return from + (to - from) * (1 - Math.exp(-elapsed / speed));
      };
      now.progress = follow(now.progress, goal(), FOLLOW_MS);
      now.face = follow(now.face, over, FACE_MS);
      paint();
      if (moving) schedule();
      else last = 0;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(step);
    };
    // Straight to where it should be, with no movement.
    const jump = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      if (reduced.matches) over = 0;
      Object.assign(now, { progress: goal(), face: over });
      paint();
    };
    const measure = () => {
      size = swingSize(stage.clientWidth);
      stage.style.height = `${size.stage}px`;
      stage.style.setProperty('--w', `${size.width}px`);
      stage.style.setProperty('--h', `${size.height}px`);
      stage.style.setProperty('--d', `${size.depth}px`);
      jump();
    };
    const onScroll = () => {
      if (reduced.matches) return;
      const rect = stage.getBoundingClientRect();
      // Off the screen nothing runs; it is already right on the way back.
      if (rect.bottom < -200 || rect.top > window.innerHeight + 200) jump();
      else schedule();
    };
    const onPointer = (event) => {
      if (event.pointerType !== 'mouse' || reduced.matches) return;
      over = event.type === 'pointerenter' ? 1 : 0;
      schedule();
    };

    measure();
    const resized = new ResizeObserver(measure);
    resized.observe(stage.parentElement);
    window.addEventListener('resize', jump);
    window.addEventListener('scroll', onScroll, { passive: true });
    stage.addEventListener('pointerenter', onPointer);
    stage.addEventListener('pointerleave', onPointer);
    reduced.addEventListener('change', jump);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      resized.disconnect();
      window.removeEventListener('resize', jump);
      window.removeEventListener('scroll', onScroll);
      stage.removeEventListener('pointerenter', onPointer);
      stage.removeEventListener('pointerleave', onPointer);
      reduced.removeEventListener('change', jump);
    };
  }, [flip]);

  return (
    <article className={`featured-study${flip ? ' featured-study--flip' : ''}`}>
      <div
        ref={stageRef}
        className="swing__stage"
        data-upright="false"
        aria-hidden="true"
        style={{ perspective: `${PERSPECTIVE}px` }}
      >
        <div className="shelf__floor" />
        <div className="shelf__case" style={{ '--edge': edgeColour(study.slug) }}>
          <CaseFaces study={study} sizes="(max-width: 900px) calc(100vw - 2rem), 900px" />
        </div>
      </div>
      <FeaturedStudyContent study={study} />
    </article>
  );
}
