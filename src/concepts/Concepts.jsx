import { useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import FirstLight from './FirstLight.jsx';
import OrderUp from './OrderUp.jsx';
import '../components/Featured3D/TryBar.css';

// Whole-page concepts to compare with the current homepage. Only the local
// dev server loads this (see About.jsx).
const NAMES = [
  ['current', 'Current homepage'],
  ['order', 'Experimental: Order up'],
  ['light', 'Cinematic: First light'],
];
const PAGES = { order: OrderUp, light: FirstLight };
const KEY = 'portfolio-try-concept';

const remembered = () => {
  try {
    const saved = localStorage.getItem(KEY);
    return NAMES.some(([id]) => id === saved) ? saved : 'current';
  } catch {
    return 'current';
  }
};

export default function Concepts({ children }) {
  const [concept, setConcept] = useState(remembered);
  const pick = (id) => {
    try {
      localStorage.setItem(KEY, id);
    } catch {
      // Only a convenience: without storage, the choice lasts until a reload.
    }
    flushSync(() => setConcept(id));
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const Page = PAGES[concept];
  return (
    <>
      {Page ? <Page /> : children}
      {createPortal(
        // The current homepage has its own switcher, just below this one.
        <div
          className="try-bar"
          role="group"
          aria-label="Try a concept (local only)"
          style={concept === 'current' ? { bottom: 64 } : undefined}
        >
          {NAMES.map(([id, name]) => (
            <button key={id} type="button" aria-pressed={concept === id} onClick={() => pick(id)}>
              {name}
            </button>
          ))}
        </div>,
        document.body
      )}
    </>
  );
}
