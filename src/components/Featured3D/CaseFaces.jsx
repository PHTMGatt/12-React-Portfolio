import { Link } from 'react-router-dom';
import ProjectImage from '../ProjectImage/ProjectImage';
import './Shelf.css';

// The faces of one solid project case: its screenshot on the front, linked to
// its case study, and its name on the edges. The case around them sets their
// size and colour (see Shelf.css).
export default function CaseFaces({ study, sizes, onClick }) {
  return (
    <>
      <Link
        to={`/work/${study.slug}`}
        className="shelf__face shelf__cover"
        tabIndex={-1}
        draggable={false}
        onClick={onClick}
      >
        <ProjectImage
          image={study.image}
          alt=""
          sizes={sizes}
          title={study.title}
          stack={study.stack}
          summary={study.tagline}
        />
        <span className="shelf__shade" />
      </Link>
      <div className="shelf__face shelf__back" />
      <div className="shelf__face shelf__side shelf__side--left">{study.title}</div>
      <div className="shelf__face shelf__side shelf__side--right">{study.title}</div>
      <div className="shelf__face shelf__end shelf__end--top">{study.title}</div>
      <div className="shelf__face shelf__end shelf__end--bottom">{study.title}</div>
    </>
  );
}
