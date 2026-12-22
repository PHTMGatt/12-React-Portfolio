import { useState } from 'react';

// Project picture (a real capture or artwork), or a typographic summary when
// there is none. Both fill the parent's fixed 16:9 box, so cards never
// shift while images load. The summary repeats text that is already next to
// it on every page, so it is hidden from assistive technology.
const ProjectImage = ({ image, alt, sizes, eager = false, className = '', title, stack = [], summary, illustration = image?.illustration }) => {
  const [failure, setFailure] = useState(null);
  const currentFailure = failure?.src === image?.src ? failure : null;
  const imageUnavailable = !image || (currentFailure && !currentFailure.retryDefault);

  if (imageUnavailable) {
    return (
      <div className={`project-fallback ${className}`.trim()} aria-hidden="true">
        {stack.length > 0 && <p className="project-fallback__stack">{stack.join(' · ')}</p>}
        <p className="project-fallback__title">{title}</p>
        {summary && <p className="project-fallback__summary">{summary}</p>}
      </div>
    );
  }

  // A detail capture is shown at its own shape (see Global.css). Reserve that
  // shape before the file arrives, or a lazy-loaded capture starts at zero
  // height and pushes everything below it down when it loads.
  const srcSet = currentFailure?.retryDefault ? undefined : image.srcSet;
  const detail = image.fit === 'detail';
  const reserveShape = detail && image.width && image.height ? { aspectRatio: `auto ${image.width} / ${image.height}` } : undefined;

  const picture = (
    <img
      className={`project-shot${detail ? ' project-shot--detail' : ''} ${className}`.trim()}
      style={reserveShape}
      src={image.src}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      width={image.width}
      height={image.height}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={eager ? 'high' : undefined}
      onError={({ currentTarget }) => {
        // A failed responsive variant can still recover using the default artwork.
        const retryDefault = Boolean(srcSet && currentTarget.currentSrc !== currentTarget.src);
        setFailure({ src: image.src, retryDefault });
      }}
    />
  );
  if (!illustration) return picture;

  // Says plainly that this is not a screenshot. The alt text says it too.
  return (
    <>
      {picture}
      <span className="project-illustration" aria-hidden="true">Illustration</span>
    </>
  );
};

export default ProjectImage;
