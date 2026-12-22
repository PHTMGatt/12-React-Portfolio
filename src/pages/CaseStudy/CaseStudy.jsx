import { useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight } from '../../components/Icon/icons';
import GithubMark from '../../components/GithubMark/GithubMark';
import ProjectImage from '../../components/ProjectImage/ProjectImage';
import NotFound from '../NotFound/NotFound';
import { caseStudies } from '../../data/caseStudies';
import { getCaseStudy } from '../../data/caseStudyStories';
import { caseStudyHeroSizes } from '../../data/imageSizes';
import usePageTitle from '../../hooks/usePageTitle';
import './CaseStudy.css';

function StudyCapture({ image, title, alt, className, children }) {
  const dialog = useRef(null);
  const [open, setOpen] = useState(false);
  const [actualSize, setActualSize] = useState(false);
  const source = image.fullSrc ?? image.src;

  function inspect(event) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
        !dialog.current?.showModal) return;
    event.preventDefault();
    setActualSize(false);
    setOpen(true);
    dialog.current.showModal();
  }

  return <>
    <a className={className} href={source} onClick={inspect} aria-haspopup="dialog" aria-label={`View full image of ${title}`}>
      {children}
    </a>
    <dialog ref={dialog} className="study-viewer" aria-label={title} onClose={() => setOpen(false)}>
      <header>
        <strong>{title}</strong>
        <button type="button" aria-pressed={actualSize} onClick={() => setActualSize(!actualSize)}>Actual size</button>
        <form method="dialog"><button type="submit">Close</button></form>
      </header>
      {open && <div className="study-viewer__image" data-actual={actualSize} role="region" aria-label={alt} tabIndex={0}>
        <img src={source} alt={alt} width={image.width} height={image.height} />
      </div>}
    </dialog>
  </>;
}

const CaseStudy = () => {
  const { slug } = useParams();
  const { state } = useLocation();
  const workReturn = state?.workReturn;
  const resumeProject = state?.resumeProject;
  const study = getCaseStudy(slug);
  usePageTitle(study ? `${study.title} case study` : 'Page not found');

  if (!study) return <NotFound />;

  const position = caseStudies.findIndex((item) => item.slug === study.slug);
  const next = caseStudies[(position + 1) % caseStudies.length];

  return (
    <article className="case-study page-enter">
      <header className="container case-study__header">
        <Link to={workReturn ? { pathname: '/work', search: workReturn.search, hash: workReturn.hash } : '/work'}
          className="case-study__back">
          <ArrowLeft size={16} aria-hidden="true" />
          All work
        </Link>
        <p className="eyebrow">{study.kicker}</p>
        <h1 className="page-title">{study.title}</h1>
        <p className="case-study__tagline">{study.tagline}</p>

        <dl className="case-study__meta">
          <div>
            <dt>My role</dt>
            <dd>{study.role}</dd>
          </div>
          <div>
            <dt>Stack</dt>
            <dd>
              <ul className="chip-list">
                {study.stack.map((tech) => (
                  <li key={tech} className="chip">
                    {tech}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        </dl>

        {study.links.length > 0 && (
          <div className="case-study__links">
            {study.links.map((link) => {
              const isRepo = link.href.includes('github.com');
              return (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`btn ${link.primary ? 'btn-primary' : 'btn-secondary'}`}
                >
                  {isRepo && <GithubMark aria-hidden="true" />}
                  {link.label}
                  {!isRepo && <ArrowUpRight size={17} aria-hidden="true" />}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              );
            })}
          </div>
        )}
      </header>

      <div className="container">
        <figure className="case-study__figure">
          <div
            className={`case-study__hero${study.heroFocus ? ' case-study__hero--focus' : ''}`}
            style={study.heroFocus ? { '--hero-focus': study.heroFocus } : undefined}
          >
            <ProjectImage
              image={study.image}
              illustration={study.illustration}
              alt={study.imageAlt ?? `${study.title} preview`}
              eager
              sizes={caseStudyHeroSizes}
              title={study.title}
              stack={study.stack}
              summary={study.tagline}
            />
          </div>
          {study.image && (
            <figcaption className="case-study__caption">
              <StudyCapture image={study.image} title={study.title} alt={study.imageAlt ?? study.title}>
                View full image
              </StudyCapture>
            </figcaption>
          )}
        </figure>

        <dl className="case-study__stats">
          {study.highlights.map((item) => (
            <div key={item.label}>
              <dt>{item.value}</dt>
              <dd>{item.label}</dd>
            </div>
          ))}
        </dl>

        {study.gallery && (
          <section className="case-study__examples" aria-labelledby="guide-examples">
            <h2 id="guide-examples" tabIndex={-1} data-route-fragment="">Inside the guides</h2>
            <div className="case-study__gallery">
              {study.gallery.map((image) => (
                <figure key={image.src}>
                  <StudyCapture image={image} title={image.map + ' ' + image.view} alt={image.alt}
                    className={`case-study__capture${image.width < image.height ? ' case-study__capture--portrait' : ''}`}>
                    <ProjectImage image={image} alt={image.alt} sizes="(max-width: 760px) 90vw, 650px" />
                  </StudyCapture>
                  <figcaption>
                    <strong>{image.map} {image.view}</strong>
                    <p>{image.caption}</p>
                    <a className="text-link" href={image.guide} target="_blank" rel="noopener noreferrer">
                      Open {image.map} guide <ArrowUpRight size={14} aria-hidden="true" />
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        <div className="case-study__body">
          <section aria-labelledby="problem-title">
            <h2 id="problem-title" tabIndex={-1} data-route-fragment="">The problem</h2>
            <p>{study.problem}</p>
          </section>

          <section aria-labelledby="approach-title">
            <h2 id="approach-title" tabIndex={-1} data-route-fragment="">What I built</h2>
            <ol className="case-study__steps">
              {study.approach.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>

          {study.decisions && (
            <section aria-labelledby="decisions-title">
              <h2 id="decisions-title" tabIndex={-1} data-route-fragment="">Decisions and trade-offs</h2>
              <ol className="case-study__steps">
                {study.decisions.map(({ text, code }) => (
                  <li key={code}>
                    <div>{text}</div>
                    <a className="text-link" href={code} target="_blank" rel="noopener noreferrer">
                      Read {code.split('/').pop()}
                      <ArrowUpRight size={14} aria-hidden="true" />
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section aria-labelledby="outcome-title">
            <h2 id="outcome-title" tabIndex={-1} data-route-fragment="">The outcome</h2>
            <p>{study.outcome}</p>
            <Link to={resumeProject ? { pathname: '/resume', hash: `#resume-project-${resumeProject}` } : '/resume'}
              className="text-link">
              {resumeProject ? 'Back to résumé' : 'View résumé'} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </section>

          {study.currentStatus && (
            <section aria-labelledby="status-title">
              <h2 id="status-title" tabIndex={-1} data-route-fragment="">Current status</h2>
              <p>{study.currentStatus}</p>
            </section>
          )}
        </div>

        <nav className="case-study__next" aria-label="More case studies">
          <Link to={`/work/${next.slug}`} state={state} className="next-study">
            <span className="next-study__label">Next case study</span>
            <span className="next-study__title">
              {next.title}
              <ArrowRight size={22} aria-hidden="true" />
            </span>
            <span className="next-study__tagline">{next.tagline}</span>
          </Link>
        </nav>
      </div>
    </article>
  );
};

export default CaseStudy;
