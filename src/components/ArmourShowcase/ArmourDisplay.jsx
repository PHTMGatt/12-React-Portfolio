import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useState } from 'react';
import katanaUrl from '../../assets/3d/ivory-katana-web.glb?url';
import { chooseMode } from './mode.js';

// Who gets the armour display, and its state (ArmourShowcase.jsx). Fetched
// just after the home page, so none of it is in the page's first download;
// the row shows its normal image until this decides.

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
  const small = window.matchMedia?.('(max-width: 760px), (max-height: 500px)').matches;
  const order = small ? [MODELS.light, MODELS.full] : [MODELS.full, MODELS.light];
  const set = order.find(complete);
  return set ? { ...set, katana: katanaUrl } : null;
};

const hasWebGL = () => {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
};

const detect = () => {
  if (!chooseModels()) return { mode: 'static', reason: 'no-model' };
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

// The loading and drawing half, fetched only for visitors who get the live
// display.
const ArmourCanvas = lazy(() => import('./ArmourCanvas.jsx'));

//   stageRef  the row's stage
//   onState   called with { armed, live, reason } whenever they change
export default function ArmourDisplay({ stageRef, onState }) {
  const [{ mode, reason }, setChoice] = useState(detect);
  // The display needs room around the row. That room is made only while the
  // row is still below the screen, so making it never moves what the reader
  // is looking at; a row already on the screen keeps its image. Measured
  // once the stage is on the page (null until then).
  const [failed, setFailed] = useState(false);
  const [live, setLive] = useState(false);
  // After a failure the row goes back to its image. The room the display had
  // around it is given up only if the row is still below the screen; once it
  // is on the screen, or above it, the room stays so the page does not jump.
  const [held, setHeld] = useState(false);
  const capable = mode === 'live' && !failed;
  const onLost = useCallback(() => {
    const stage = stageRef.current;
    if (stage && stage.getBoundingClientRect().top < window.innerHeight) setHeld(true);
    setLive(false);
    setFailed(true);
  }, [stageRef]);

  // A reduced-motion preference can change while the page is open.
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!query) return undefined;
    const onChange = () => setChoice(detect());
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  // Before the browser paints, so the room and the display change together.
  useLayoutEffect(() => {
    let why = reason;
    if (failed) why = 'scene-failed';
    onState({ armed: capable || held, live: live && capable, reason: why });
  }, [capable, failed, held, live, mode, onState, reason]);

  if (!capable) return null;
  return (
    <Suspense fallback={null}>
      <ArmourCanvas stageRef={stageRef} models={chooseModels()} onLost={onLost} onLive={setLive} />
    </Suspense>
  );
}
