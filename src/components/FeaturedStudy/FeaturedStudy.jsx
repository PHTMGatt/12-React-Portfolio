import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from '../Icon/icons';
import GithubMark from '../GithubMark/GithubMark';
import ProjectImage from '../ProjectImage/ProjectImage';
import './FeaturedStudy.css';

// The text half of a featured study: kicker, title, tagline, role, stats,
// stack and links.
export const FeaturedStudyContent = ({ study, headingLevel = 3 }) => {
  const Heading = `h${headingLevel}`;
  const repo = study.links.find((link) => link.href.includes('github.com'));
  const live = study.links.find((link) => !link.href.includes('github.com'));

  return (
    <div className="featured-study__content">
      <p className="eyebrow">{study.kicker}</p>
      <Heading className="featured-study__title">
        <Link to={`/work/${study.slug}`}>{study.title}</Link>
      </Heading>
      <p className="featured-study__tagline">{study.tagline}</p>
      <p className="featured-study__role">
        <span>My role</span>
        {study.role}
      </p>

      <dl className="featured-study__stats">
        {study.highlights.map((item) => (
          <div key={item.label}>
            <dt>{item.value}</dt>
            <dd>{item.label}</dd>
          </div>
        ))}
      </dl>

      <ul className="chip-list" aria-label={`${study.title} technologies`}>
        {study.stack.map((tech) => (
          <li key={tech} className="chip">
            {tech}
          </li>
        ))}
      </ul>

      <div className="featured-study__actions">
        {repo && (
          <a className="btn btn-secondary" href={repo.href} target="_blank" rel="noopener noreferrer">
            <GithubMark aria-hidden="true" />
            GitHub
            <span className="sr-only">: {repo.label} (opens in a new tab)</span>
          </a>
        )}
        {live && (
          <a className="btn btn-secondary" href={live.href} target="_blank" rel="noopener noreferrer">
            Live
            <ArrowUpRight size={17} aria-hidden="true" />
            <span className="sr-only">: {study.title} live site (opens in a new tab)</span>
          </a>
        )}
        <Link to={`/work/${study.slug}`} className="btn btn-primary">
          Read the case study
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
};

//   picture  false leaves the picture's space empty (the armour row, while its
//            3D display is on the way or in place)
const FeaturedStudy = ({ study, index = 0, eager = false, headingLevel = 3, picture = true }) => {
  return (
    <article className={`featured-study${index % 2 ? ' featured-study--flip' : ''}`}>
      <Link to={`/work/${study.slug}`} className="featured-study__media" tabIndex={-1} aria-hidden="true">
        {picture && (
          <ProjectImage
            image={study.image}
            illustration={study.illustration}
            alt=""
            eager={eager}
            sizes="(max-width: 900px) calc(100vw - 2rem), 620px"
            title={study.title}
            stack={study.stack}
            summary={study.tagline}
          />
        )}
      </Link>

      <FeaturedStudyContent study={study} headingLevel={headingLevel} />
    </article>
  );
};

export default FeaturedStudy;
