import { useEffect, useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import ProjectImage from '../components/ProjectImage/ProjectImage';
import { HEADER, rowProgress } from '../components/Featured3D/featured3d.js';
import { caseStudies } from '../data/caseStudies';
import { profile } from '../data/profile';
import usePageTitle from '../hooks/usePageTitle';
import headshot from '../assets/photos/generated/bryen-headshot.webp.js';
import { BOARDS, PLATES, STEP, boardPose, clamp01, contour, dither, noise, rollRadius, smooth } from './orderUp.js';
import './OrderUp.css';

// A homepage concept: one receipt roll unrolls down the whole page as it
// scrolls, across a different world for each project. The paper and its text
// are ordinary page content that the roll uncovers. With reduced motion the
// paper is already out and every scene is finished.

const REDUCED = '(prefers-reduced-motion: reduce)';
const FOLLOW_MS = 110;
const find = (slug) => caseStudies.find((study) => study.slug === slug);
const levels = Array.from({ length: PLATES }, (_, i) => i);
const GREENS = ['#164a30', '#1d5b3a', '#277047', '#358653', '#4b9d5c', '#69b566', '#90cc72'];

// The portrait as a receipt printer would print it, two screen dots per dot.
function PrintedPortrait() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const image = new Image();
    image.onload = () => {
      const width = Math.round((240 * (window.devicePixelRatio || 1)) / 2);
      const height = Math.round((width * image.naturalHeight) / image.naturalWidth);
      canvas.width = width;
      canvas.height = height;
      const pen = canvas.getContext('2d', { willReadFrequently: true });
      pen.drawImage(image, 0, 0, width, height);
      const picture = pen.getImageData(0, 0, width, height);
      const { data } = picture;
      const grey = new Float32Array(width * height);
      for (let i = 0; i < grey.length; i += 1) {
        const light = 0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2];
        grey[i] = (light - 118) * 1.25 + 146;
      }
      dither(grey, width, height).forEach((dot, i) => {
        data.set(dot ? [0, 0, 0, 0] : [20, 24, 26, 255], i * 4);
      });
      pen.putImageData(picture, 0, 0);
    };
    image.src = headshot.src;
    return () => {
      image.onload = null;
    };
  }, []);
  return <canvas ref={ref} className="order__portrait" role="img" aria-label="Portrait of Bryen Gatt" />;
}

// One weathered board, drawn once.
function drawBoard(canvas, seed) {
  const scale = Math.min(2, window.devicePixelRatio || 1);
  const width = 760;
  const height = 74;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const pen = canvas.getContext('2d');
  pen.scale(scale, scale);
  pen.beginPath();
  pen.moveTo(6, 0);
  pen.lineTo(width - 8, 2);
  for (let i = 0; i <= 7; i += 1) pen.lineTo(width - noise(seed + i) * 16, (i / 7) * height);
  for (let i = 7; i >= 0; i -= 1) pen.lineTo(noise(seed + i + 20) * 16, (i / 7) * height);
  pen.closePath();
  pen.clip();
  const base = pen.createLinearGradient(0, 0, 0, height);
  base.addColorStop(0, '#a58c6c');
  base.addColorStop(0.5, '#86694c');
  base.addColorStop(1, '#6b5139');
  pen.fillStyle = base;
  pen.fillRect(0, 0, width, height);
  for (let i = 0; i < 70; i += 1) {
    const y = noise(seed * 3 + i) * height;
    const bend = (noise(seed + i * 5) - 0.5) * 12;
    pen.strokeStyle = noise(seed + i) > 0.35 ? `rgba(42,27,15,${0.08 + noise(i) * 0.28})` : 'rgba(220,196,158,0.16)';
    pen.lineWidth = 0.5 + noise(i + seed * 2) * 1.3;
    pen.beginPath();
    pen.moveTo(0, y);
    pen.bezierCurveTo(width * 0.3, y + bend, width * 0.65, y - bend, width, y + bend * 0.5);
    pen.stroke();
  }
  const knot = width * (0.25 + noise(seed + 50) * 0.5);
  for (let ring = 6; ring > 0; ring -= 1) {
    pen.strokeStyle = `rgba(45,27,14,${0.62 - ring * 0.07})`;
    pen.beginPath();
    pen.ellipse(knot, height * 0.48, ring * 5, ring * 2.4, 0, 0, Math.PI * 2);
    pen.stroke();
  }
  pen.fillStyle = 'rgba(255,236,204,0.35)';
  pen.fillRect(0, 0, width, 2);
  pen.fillStyle = 'rgba(28,17,9,0.6)';
  pen.fillRect(0, height - 7, width, 7);
  for (const x of [34, 50, width - 50, width - 34]) {
    pen.fillStyle = '#1d1a18';
    pen.beginPath();
    pen.arc(x, height * (0.32 + noise(x + seed) * 0.3), 3.4, 0, Math.PI * 2);
    pen.fill();
  }
}

function Boards() {
  const ref = useRef(null);
  useLayoutEffect(() => {
    [...ref.current.children].forEach((canvas, i) => drawBoard(canvas, i * 7 + 3));
  }, []);
  return (
    <div ref={ref} className="boards" aria-hidden="true">
      {Array.from({ length: BOARDS }, (_, i) => (
        <canvas key={i} className="board" style={{ top: `${(i / BOARDS) * 100}%` }} />
      ))}
    </div>
  );
}

function Relief() {
  return (
    <div className="relief" aria-hidden="true">
      <div className="relief__turn">
        {levels.flatMap((level) =>
          [2, 1, 0].map((under) => (
            <svg key={`${level}-${under}`} className="plate" data-level={level} data-under={under} viewBox="0 0 600 600">
              <path
                d={contour(level)}
                fill={under ? '#0f3a25' : GREENS[level]}
                stroke={under ? 'none' : 'rgba(255,255,255,0.45)'}
                strokeWidth="1.5"
              />
              {!under && level === PLATES - 1 && <ellipse cx="340" cy="272" rx="10" ry="10" fill="#0a2417" />}
            </svg>
          ))
        )}
        <div className="relief__ball" />
        <svg className="relief__flag" viewBox="0 0 90 170">
          <path d="M10 170V4" stroke="#fff" strokeWidth="4" />
          <path d="M12 6L84 27L12 50Z" fill="#c8201a" />
        </svg>
      </div>
    </div>
  );
}

// The projects on this roll, in the order they print.
const ORDERS = ['zombies-hub-2', 'fairway-finder', 'daily-bytes', '3d-modding-showcase'];
const OrderNo = ({ study }) => (
  <p className="slip__no" aria-hidden="true">
    Order {ORDERS.indexOf(study.slug) + 1} of {ORDERS.length}
  </p>
);

function Order({ study }) {
  return (
    <>
      <OrderNo study={study} />
      <h2>
        <Link to={`/work/${study.slug}`}>{study.title}</Link>
      </h2>
      <p>{study.tagline}</p>
      <p>{study.role}</p>
      <ul className="slip__mods" aria-label={`${study.title} technologies`}>
        {study.stack.map((tech) => (
          <li key={tech}>{tech}</li>
        ))}
      </ul>
      <dl>
        {study.highlights.map((item) => (
          <div key={item.label}>
            <dt>{item.value}</dt>
            <dd>{item.label}</dd>
          </div>
        ))}
      </dl>
      <p className="slip__links">
        <Link to={`/work/${study.slug}`}>
          Read the case study<span className="sr-only">: {study.title}</span>
        </Link>
        {study.links.map((link) => (
          <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">
            {link.label}
            <span className="sr-only">: {study.title} (opens in a new tab)</span>
          </a>
        ))}
      </p>
    </>
  );
}

function Band({ name, scene, children, ...rest }) {
  return (
    <section className={`band band--${name}`} {...rest}>
      <div className="band__in">
        <div className="slip" data-paper="" />
        <div className="band__scene">{scene}</div>
        <div className="slip__text" data-paper="">
          {children}
        </div>
      </div>
    </section>
  );
}

const Shot = ({ study }) => (
  <ProjectImage
    image={study.image}
    alt=""
    sizes="(max-width: 900px) calc(100vw - 4rem), 900px"
    title={study.title}
    stack={study.stack}
    summary={study.tagline}
  />
);

export default function OrderUp() {
  usePageTitle();
  const rootRef = useRef(null);
  const zombies = find('zombies-hub-2');
  const fairway = find('fairway-finder');

  useLayoutEffect(() => {
    const root = rootRef.current;
    const one = (name) => root.querySelector(name);
    const all = (name) => [...root.querySelectorAll(name)];
    const reduced = window.matchMedia(REDUCED);
    const papers = all('[data-paper]');
    const roll = one('.order__roll');
    const seam = one('.order__seam');
    const windowBox = one('.window');
    const boards = all('.board');
    const relief = one('.relief');
    const turn = one('.relief__turn');
    const plates = all('.plate');
    const flag = one('.relief__flag');
    const ball = one('.relief__ball');
    const now = { edge: 0, boards: 0, rise: 0 };
    let frame = 0;
    let last = 0;

    const goals = () => {
      const top = root.getBoundingClientRect().top;
      const length = root.offsetHeight;
      if (reduced.matches) return { top, length, edge: length, boards: 1, rise: 1 };
      const through = (element, from, to) => {
        const rect = element.getBoundingClientRect();
        const at = rowProgress(rect.top + rect.height / 2, HEADER, window.innerHeight - HEADER);
        return clamp01((from - at) / (from - to));
      };
      return {
        top,
        length,
        edge: Math.min(length, Math.max(0, window.innerHeight * 0.84 - top)),
        boards: through(windowBox, 0.36, -0.12),
        rise: through(relief, 0.42, -0.08),
      };
    };

    const paint = ({ top, length }) => {
      const boxes = papers.map((paper) => paper.getBoundingClientRect());
      const drop = windowBox.offsetHeight * 1.12;
      papers.forEach((paper, i) => {
        const hidden = Math.min(boxes[i].height, Math.max(0, boxes[i].bottom - top - now.edge));
        paper.style.clipPath = `inset(0 -40px ${hidden.toFixed(1)}px -40px)`;
        // What the roll has not reached yet is not clickable either.
        paper.style.pointerEvents = hidden >= boxes[i].height ? 'none' : '';
      });
      const radius = rollRadius(now.edge / length);
      roll.style.height = `${(radius * 2).toFixed(1)}px`;
      roll.style.transform = `translateY(${(now.edge - radius).toFixed(1)}px)`;
      const spin = now.edge / 58;
      seam.style.transform = `translateY(${(radius - radius * Math.cos(spin)).toFixed(1)}px)`;
      seam.style.opacity = Math.max(0, Math.sin(spin) * 0.35).toFixed(2);

      boards.forEach((board, i) => {
        const pose = boardPose(i, now.boards, drop * (1 - i / BOARDS) + 6);
        board.style.transform = `translate3d(${pose.x.toFixed(1)}px, ${pose.y.toFixed(1)}px, ${pose.z.toFixed(1)}px) rotateX(${pose.tip.toFixed(2)}deg) rotateZ(${pose.turn.toFixed(2)}deg)`;
      });

      const rise = smooth(clamp01(now.rise / 0.75));
      const angle = -38 + 26 * now.rise;
      const size = relief.offsetWidth / 600;
      turn.style.transform = `rotateX(${(12 + 46 * rise).toFixed(2)}deg) rotateZ(${angle.toFixed(2)}deg)`;
      plates.forEach((plate) => {
        const z = (Number(plate.dataset.level) * STEP * rise - Number(plate.dataset.under) * 5 * rise) * size;
        plate.style.transform = `translateZ(${z.toFixed(2)}px)`;
      });
      const high = (PLATES - 1) * STEP * rise * size;
      const stand = (x, y, z, scale) =>
        `translate3d(${(x * size).toFixed(1)}px, ${(y * size).toFixed(1)}px, ${z.toFixed(1)}px) rotateZ(${(-angle).toFixed(2)}deg) rotateX(-90deg) scale(${scale.toFixed(3)})`;
      flag.style.transform = stand(340, 272, high, smooth(clamp01((now.rise - 0.3) / 0.35)));
      const putt = clamp01((now.rise - 0.68) / 0.26);
      const ease = 1 - (1 - putt) ** 2;
      ball.style.transform = stand(290 + 50 * ease, 312 - 40 * ease, high + 1, 1 - clamp01((putt - 0.94) / 0.06));
      ball.style.opacity = smooth(clamp01((now.rise - 0.5) / 0.1));
    };

    const step = (time) => {
      frame = 0;
      const elapsed = last ? Math.min(64, time - last) : 16;
      last = time;
      const goal = goals();
      let moving = false;
      for (const key of ['edge', 'boards', 'rise']) {
        const gap = goal[key] - now[key];
        if (Math.abs(gap) < (key === 'edge' ? 0.5 : 0.0008)) now[key] = goal[key];
        else {
          moving = true;
          now[key] += gap * (1 - Math.exp(-elapsed / FOLLOW_MS));
        }
      }
      paint(goal);
      if (moving) schedule();
      else last = 0;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(step);
    };
    // Straight to where it should be, with no movement.
    const jump = () => {
      const goal = goals();
      Object.assign(now, { edge: goal.edge, boards: goal.boards, rise: goal.rise });
      paint(goal);
    };

    jump();
    const resized = new ResizeObserver(jump);
    resized.observe(root);
    const onScroll = () => {
      if (!reduced.matches) schedule();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', jump);
    reduced.addEventListener('change', jump);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      resized.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', jump);
      reduced.removeEventListener('change', jump);
    };
  }, []);

  return (
    <div ref={rootRef} className="order">
      <Band
        name="steel"
        aria-labelledby="order-title"
        scene={
          <>
            <h1 id="order-title">I build fast, dependable web apps and the automation behind them.</h1>
            <p className="order__lede">
              I design and ship complete products with React, Node and modern JavaScript: the interface, the API, the
              data and the deployment pipeline.
            </p>
            <p className="order__actions">
              <Link to="/work">View my work</Link>
              <Link to="/contact">Get in touch</Link>
              <Link to="/resume">Resume</Link>
            </p>
          </>
        }
      >
        <p className="slip__name">{profile.name}</p>
        <p>{profile.role}</p>
        <PrintedPortrait />
        <p>MSU Full Stack Web Development Certificate</p>
        <p>10+ years leading teams under pressure</p>
      </Band>

      <Band
        name="zombies"
        aria-label={zombies.title}
        scene={
          <>
            <p className="band__word" aria-hidden="true">
              Zombies
            </p>
            <div className="window">
              <Shot study={zombies} />
              <Boards />
            </div>
          </>
        }
      >
        <Order study={zombies} />
      </Band>

      <Band
        name="fairway"
        aria-label={fairway.title}
        scene={
          <>
            <p className="band__word" aria-hidden="true">
              Fairway
            </p>
            <Relief />
            <div className="fairway__shot">
              <Shot study={fairway} />
            </div>
          </>
        }
      >
        <Order study={fairway} />
      </Band>

      <Band
        name="last"
        aria-label="More projects"
        scene={<p className="order__end">Have a role or a project in mind?</p>}
      >
        {[find('daily-bytes'), find('3d-modding-showcase')].map((study) => (
          <div key={study.slug}>
            <OrderNo study={study} />
            <h2>
              <Link to={`/work/${study.slug}`}>{study.title}</Link>
            </h2>
            <p>{study.tagline}</p>
          </div>
        ))}
        <p className="slip__links">
          <Link to="/contact">Get in touch</Link>
        </p>
      </Band>

      <div className="order__track" aria-hidden="true">
        <div className="order__roll">
          <span className="order__seam" />
        </div>
      </div>
    </div>
  );
}
