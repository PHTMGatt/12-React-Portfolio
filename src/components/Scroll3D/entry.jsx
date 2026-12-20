import { Suspense, lazy, useEffect, useRef, useState } from 'react';

// VITE_SCROLL_3D=true: the home page gets the scroll-driven 3D section.
// vite.config.js points the `scroll3d-entry` alias here.
const Scroll3DSection = lazy(() => import('./Scroll3DSection.jsx'));

// Nothing about the section (its code, the WebGL check, the image) runs while
// the page loads. A screen-tall placeholder holds its place, and the section
// mounts once the reader is about two screens away, so the swap happens well
// out of sight and moves nothing on screen.
export default function Scroll3D() {
  const placeholderRef = useRef(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    if (near) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setNear(true);
      },
      { rootMargin: '200% 0px' }
    );
    observer.observe(placeholderRef.current);
    return () => observer.disconnect();
  }, [near]);

  const placeholder = <div ref={placeholderRef} style={{ minHeight: '100vh' }} aria-hidden="true" />;
  if (!near) return placeholder;
  return (
    <Suspense fallback={<div style={{ minHeight: '100vh' }} aria-hidden="true" />}>
      <Scroll3DSection />
    </Suspense>
  );
}
