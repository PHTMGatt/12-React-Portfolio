import { createPortal } from 'react-dom';
import './TryBar.css';

const NAMES = [
  ['swing', 'Swinging cases'],
  ['shelf', 'Shelf'],
  ['plain', 'Plain rows'],
  ['old', 'Old rows'],
];

// For trying out looks on the real page. Only the local dev server shows it
// (see entry.jsx).
export default function TryBar({ look, onLook, falling, onFalling, screen, onScreen }) {
  return createPortal(
    <div className="try-bar" role="group" aria-label="Try a look (local only)">
      {NAMES.map(([id, name]) => (
        <button key={id} type="button" aria-pressed={look === id} onClick={() => onLook(id)}>
          {name}
        </button>
      ))}
      <button type="button" className="try-bar__text" aria-pressed={falling} onClick={() => onFalling(!falling)}>
        Falling text
      </button>
      {/* A sample on the Zombies Hub row of Plain rows. */}
      <button type="button" className="try-bar__text" aria-pressed={screen} onClick={() => onScreen(!screen)}>
        Layered screen
      </button>
    </div>,
    document.body
  );
}
