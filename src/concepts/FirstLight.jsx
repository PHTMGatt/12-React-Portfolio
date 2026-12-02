import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import ProjectImage from '../components/ProjectImage/ProjectImage';
import { caseStudies } from '../data/caseStudies';
import { profile } from '../data/profile';
import usePageTitle from '../hooks/usePageTitle';
import { clamp01, smooth } from './orderUp.js';
import './FirstLight.css';

// A homepage concept: one night that ends. The page is four wide shots and
// scrolling is the clock. The moon sets behind the name, the darkest hour is
// lit only by a screen, the sun comes up behind the next title and every
// shadow swings with it, and the last shot is plain morning. Each shot gets
// one number, --p (0 as it comes in at the bottom, 1 once its top is well
// above the screen, so the light keeps changing while you read it), and the
// stylesheet does the rest. With reduced motion each shot holds its own hour.

const REDUCED = '(prefers-reduced-motion: reduce)';
const find = (slug) => caseStudies.find((study) => study.slug === slug);
const MORE = ['daily-bytes', 'clash-automation', '3d-modding-showcase'].map(find);

function Shot({ hour, rest, heading, title, to, disc, first, children }) {
  const Title = first ? 'p' : 'h2';
  return (
    <section className={`fl__shot fl__shot--${hour}`} data-shot data-rest={rest} aria-label={title}>
      <div className="fl__sky">
        {disc && (
          <div className="fl__disc-box" aria-hidden="true">
            <span className="fl__disc" />
          </div>
        )}
        <p className="fl__heading">{heading}</p>
        <Title className="fl__title" data-text={title} style={{ '--chars': Math.max(title.length, 10) }}>
          {to ? <Link to={to}>{title}</Link> : title}
        </Title>
      </div>
      <div className="fl__ground">{children}</div>
    </section>
  );
}

function Project({ slug, beam }) {
  const study = find(slug);
  return (
    <div className="fl__cols">
      <div>
        <p className="fl__line">{study.tagline}</p>
        <p>{study.role}</p>
        <p className="fl__small">{study.stack.join(', ')}</p>
        <p className="fl__links">
          <Link to={`/work/${study.slug}`}>
            Read the case study<span className="sr-only">: {study.title}</span>
          </Link>
        </p>
      </div>
      <div className="fl__screen">
        <ProjectImage
          image={study.image}
          alt=""
          sizes="(max-width: 820px) calc(100vw - 2.5rem), 760px"
          title={study.title}
          stack={study.stack}
          summary={study.tagline}
        />
        {beam && <span className="fl__beam" aria-hidden="true" />}
      </div>
    </div>
  );
}

export default function FirstLight() {
  usePageTitle();
  const rootRef = useRef(null);

  useEffect(() => {
    const shots = [...rootRef.current.querySelectorAll('[data-shot]')];
    const reduced = window.matchMedia(REDUCED);
    let frame = 0;
    const place = () => {
      frame = 0;
      const view = window.innerHeight;
      shots.forEach((shot, i) => {
        let p = +shot.dataset.rest;
        if (!reduced.matches) {
          // The first shot is on screen at the start, so the scroll itself is its clock.
          p = i
            ? smooth(clamp01((view * 0.95 - shot.getBoundingClientRect().top) / (view * 1.4)))
            : clamp01(window.scrollY / (view * 0.7));
        }
        shot.style.setProperty('--p', p.toFixed(4));
      });
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(place);
    };
    place();
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    reduced.addEventListener('change', queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
      reduced.removeEventListener('change', queue);
    };
  }, []);

  return (
    <div ref={rootRef} className="fl">
      <Shot hour="moon" rest="0.15" heading="Fade in:" title={profile.name} disc first>
        <h1 className="fl__line fl__line--lead">I build fast, dependable web apps and the automation behind them.</h1>
        <p>
          I design and ship complete products with React, Node and modern JavaScript: the interface, the API, the data
          and the deployment pipeline. I care about maintainable code and the small details that make software feel
          effortless to use.
        </p>
        <p className="fl__links">
          <Link to="/work">View my work</Link>
          <Link to="/contact">Get in touch</Link>
          <Link to="/resume">Resume</Link>
        </p>
      </Shot>

      <Shot hour="dark" rest="1" heading="Ext. Zombies Hub 2.0 - the darkest hour" title="Zombies Hub 2.0" to="/work/zombies-hub-2">
        <Project slug="zombies-hub-2" beam />
      </Shot>

      <Shot hour="dawn" rest="0.8" heading="Ext. Fairway Finder - dawn" title="Fairway Finder" to="/work/fairway-finder" disc>
        <span className="fl__pin" aria-hidden="true">
          <i />
          <i />
        </span>
        <Project slug="fairway-finder" />
      </Shot>

      <Shot hour="day" rest="1" heading="Ext. The rest of the work - morning" title="More work" to="/work">
        <ul className="fl__more">
          {MORE.map((study) => (
            <li key={study.slug}>
              <h3>
                <Link to={`/work/${study.slug}`}>{study.title}</Link>
              </h3>
              <p>{study.tagline}</p>
            </li>
          ))}
        </ul>
        <p className="fl__line">Have a role or a project in mind?</p>
        <p>I’d love to hear about it. Send a message and I’ll get back to you.</p>
        <p className="fl__links">
          <Link to="/contact">Contact me</Link>
          <a href={`mailto:${profile.email}`}>{profile.email}</a>
        </p>
      </Shot>
    </div>
  );
}
