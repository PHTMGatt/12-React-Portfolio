import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

// What react-router's <ScrollRestoration> did, without the data router it
// needs: new pages start at the top (or at their #hash target), and Back /
// Forward return to where the reader was. Positions survive a reload.
const STORE = 'scroll-positions';
const USER_SCROLL = ['wheel', 'touchstart', 'keydown', 'pointerdown'];

// The site sets scroll-behavior: smooth for in-page links; a page change
// should land at once, as a real page load does.
const jump = (top) => window.scrollTo({ top, left: 0, behavior: 'instant' });

const landOnFragment = (target) => {
  if (target.hasAttribute('data-route-fragment')) target.focus({ preventScroll: true });
  target.scrollIntoView();
};

// The first entry of every document load shares the key 'default', so the
// path is part of the id, and a fresh visit (typed URL, new tab) starts at
// the top; only a reload or Back/Forward into the site restores.
const idOf = ({ key, pathname, search }) => `${key}:${pathname}${search}`;
let firstPage = true;
const arrivedByHistory = () => {
  const type = performance.getEntriesByType?.('navigation')[0]?.type;
  return type === 'reload' || type === 'back_forward';
};

const load = () => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE));
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
    return Object.fromEntries(Object.entries(saved).filter(([, top]) => Number.isFinite(top) && top >= 0));
  } catch {
    return {};
  }
};

export default function useScrollRestoration() {
  const location = useLocation();
  const { hash } = location;
  const id = idOf(location);
  const navigationType = useNavigationType();
  const positions = useRef(null);
  const currentLocation = useRef(location);
  const restoring = useRef(false);

  useLayoutEffect(() => {
    positions.current = load();
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    const record = () => {
      // Record against the current entry before navigation can change it.
      if (!restoring.current) positions.current[idOf(currentLocation.current)] = window.scrollY;
    };
    const persist = () => {
      try {
        sessionStorage.setItem(STORE, JSON.stringify(positions.current));
      } catch {
        // Storage can be unavailable (private mode); in-memory still works.
      }
    };
    window.addEventListener('scroll', record, { passive: true });
    window.addEventListener('pagehide', persist);
    return () => {
      window.removeEventListener('scroll', record);
      window.removeEventListener('pagehide', persist);
    };
  }, []);

  useLayoutEffect(() => {
    const previous = currentLocation.current;
    currentLocation.current = location;
    const saved = positions.current?.[id];
    const fromHistory = firstPage ? arrivedByHistory() : navigationType === 'POP';
    firstPage = false;
    // Filtering the current page replaces the URL. Keep the reader at the
    // controls and save that position under the replacement entry for Back.
    if (navigationType === 'REPLACE' && previous.key !== location.key &&
        previous.pathname === location.pathname && previous.hash === hash) {
      positions.current[id] = window.scrollY;
      return;
    }
    if (fromHistory && saved != null) {
      // A lazy page is still loading on Back, so the document may be too short
      // to reach the saved spot. Keep scrolling there as it grows, for a short
      // while, unless the reader starts scrolling first.
      restoring.current = true;
      jump(saved);
      const observer = new ResizeObserver(() => jump(saved));
      const stop = () => {
        restoring.current = false;
        observer.disconnect();
        clearTimeout(timer);
        for (const type of USER_SCROLL) window.removeEventListener(type, stop);
      };
      const timer = setTimeout(stop, 1500);
      observer.observe(document.body);
      for (const type of USER_SCROLL) window.addEventListener(type, stop, { passive: true });
      return stop;
    }
    if (!hash) {
      jump(0);
      return;
    }

    let anchor = hash.slice(1);
    try {
      anchor = decodeURIComponent(anchor);
    } catch {
      // A pasted fragment can contain a literal percent sign.
    }

    const loading = document.querySelector('#main > .route-loading');
    if (!loading) {
      const target = document.getElementById(anchor);
      if (target) landOnFragment(target);
      else jump(0);
      return;
    }

    // The route's heading arrives when Suspense replaces its loading element.
    // Yield to the reader if they start navigating before the route is ready.
    jump(0);
    const observer = new MutationObserver(() => {
      if (loading.isConnected) return;
      stop();
      const target = document.getElementById(anchor);
      if (target) landOnFragment(target);
    });
    function stop() {
      observer.disconnect();
      for (const type of USER_SCROLL) window.removeEventListener(type, stop);
    }
    observer.observe(loading.parentElement, { childList: true });
    for (const type of USER_SCROLL) window.addEventListener(type, stop, { passive: true });
    return stop;
  }, [location, id, hash, navigationType]);
}
