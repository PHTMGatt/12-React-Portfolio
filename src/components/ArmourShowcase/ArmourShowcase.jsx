import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import FeaturedStudy from '../FeaturedStudy/FeaturedStudy';
import { showsPicture } from './mode.js';
import './ArmourShowcase.css';

// The last featured row on the home page: the 3D modding showcase. On it the
// Ivory Dragon helmet and the Ivory Scale Cuirass stand free of the page: they
// start apart and turned away, and come together into one armour display as
// the row scrolls in.
//
// Until the armour is drawn its space is empty: the row's normal image is only
// for anyone who prefers reduced motion, saves data, has no WebGL or a
// low-power device, or whose models are missing or fail to load. Who gets the display is decided
// just after the page loads (ArmourDisplay.jsx); three.js and the models are
// fetched as the row gets near; nothing is drawn while it is off the screen.

// If that part of the site cannot be fetched, the row shows its image.
function Unavailable({ onState }) {
  useEffect(() => onState({ armed: false, live: false, reason: 'display-failed' }), [onState]);
  return null;
}

// Kept out of the home page's first download.
const ArmourDisplay = lazy(() => import('./ArmourDisplay.jsx').catch(() => ({ default: Unavailable })));

export default function ArmourShowcase({ study, index }) {
  const stageRef = useRef(null);
  const [{ armed, live, reason }, setState] = useState({ armed: false, live: false, reason: 'deciding' });
  // When the room is added while the row is on the screen or above it, the
  // browser's own scroll anchoring keeps what the reader sees in place. The
  // page is never scrolled from here (Bryen, 2026-12-21: it must only move
  // when he moves it).
  const onState = useCallback((next) => setState(next), []);
  const picture = showsPicture(reason);

  return (
    <div
      ref={stageRef}
      className={`armour-stage${armed ? ' armour-stage--armed' : ''}${live ? ' armour-stage--live' : ''}${picture ? '' : ' armour-stage--clear'}`}
      data-armour-state={live ? 'live' : 'flat'}
      data-armour-reason={reason}
    >
      <FeaturedStudy study={study} index={index} picture={picture} />
      <Suspense fallback={null}>
        <ArmourDisplay stageRef={stageRef} onState={onState} />
      </Suspense>
    </div>
  );
}
