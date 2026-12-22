import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, ExternalLink, Loader2, Mail } from '../../components/Icon/icons';
import { FaGithub, FaLinkedin } from 'react-icons/fa';
import { profile } from '../../data/profile';
import usePageTitle from '../../hooks/usePageTitle';
import './Resume.css';

const PORTFOLIO_URL = 'https://one2-react-portfolio.onrender.com';

// Résumé content lives here once and feeds both the page and the PDF.
const summary =
  'Full-stack developer working in React, Node.js and TypeScript. I set the direction and run AI coding agents in parallel to ship faster. Nothing goes live until tests pass, CI is green, and I sign off. I built Zombies Hub as a solo project and I am the primary developer on the five-person Fairway Finder project. I also lead and train a kitchen team, and have for more than a decade.';

const skills = [
  { label: 'Languages', items: 'JavaScript (ES6+), TypeScript, SQL, HTML5/CSS3, Python (some)' },
  { label: 'Frontend', items: 'React (hooks, state management), React Router, responsive UI/UX' },
  { label: 'Backend', items: 'Node.js, Express.js, REST APIs, GraphQL (Apollo)' },
  { label: 'Databases', items: 'MongoDB/Atlas, PostgreSQL' },
  { label: 'DevOps & Tools', items: 'Git/GitHub, CI/CD (GitHub Actions), ESLint, Render' },
  { label: 'AI tooling', items: 'Claude Code, Codex, parallel coding agents gated by tests, CI and my own review' },
  { label: 'Game & Design', items: 'Unity (basics), Unreal Engine (basics), Blender' },
];

const strengths = [
  'Rapid prototyping',
  'Clean, maintainable code',
  'Self-motivated and detail-oriented',
  'Clear communicator',
  '10+ years of leadership in fast-paced environments',
];

const projects = [
  {
    name: 'Zombies Hub 2.0',
    slug: 'zombies-hub-2',
    url: 'https://zombies-hub-2-0.onrender.com/',
    description:
      'Seven Call of Duty Zombies guides in one React app, with per-map styling and CI-gated deploys.',
  },
  {
    name: 'Fairway Finder',
    slug: 'fairway-finder',
    url: 'https://fairway-finder.onrender.com',
    description:
      'Primary developer on a five-person project: MERN + GraphQL golf trip planner with course search, route maps, forecasts and handicap tracking.',
  },
  {
    name: 'Clash of Clans Discord Suite',
    slug: 'clash-automation',
    url: 'https://github.com/PHTMGatt/Clash-Commander-Bot',
    description:
      'Built war alerts that fire once per threshold while the bot stays running, and a Raspberry Pi installer with separate systemd services for both bots.',
  },
  {
    name: 'The Daily Bytes',
    slug: 'daily-bytes',
    url: 'https://the-daily-bytes-o4jo.onrender.com',
    description: 'Began as a 2025 class team project (n6dd’s The-Daily-Bytes). My fork is a gaming and tech dashboard with MongoDB accounts, cached server-side news calls and CI.',
  },
];

const experience = {
  title: 'Kitchen Lead / Team Supervisor',
  dates: '2013–Present',
  points: [
    'Lead daily operations and a small team in a fast-paced, high-pressure environment with strict deadlines.',
    'Train and mentor new team members to keep service consistent and efficient.',
    'Promoted multiple times for reliability, ownership and execution under pressure.',
    'Built strong problem-solving, time-management and communication skills that carry directly into engineering work.',
  ],
};

const buildPdf = async () => {
  const { default: jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  doc.setProperties({ title: `${profile.name} - Resume`, author: profile.name, subject: profile.role });
  doc.setLanguage('en-US');

  const pageWidth = 612;
  const pageHeight = 792;
  const marginX = 48;
  const contentWidth = pageWidth - marginX * 2;
  const lh = 13;
  let y = 56;

  const ensureSpace = (needed = lh) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 56;
    }
  };

  const heading = (text) => {
    ensureSpace(40);
    y += 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(3, 105, 161);
    doc.text(text.toUpperCase(), marginX, y);
    doc.setDrawColor(200, 210, 222);
    doc.setLineWidth(0.6);
    doc.line(marginX, y + 5, pageWidth - marginX, y + 5);
    doc.setTextColor(20, 24, 33);
    y += 22;
  };

  const paragraph = (text, { size = 10.5, bold = false, indent = 0 } = {}) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.splitTextToSize(text, contentWidth - indent).forEach((line) => {
      ensureSpace();
      doc.text(line, marginX + indent, y);
      y += lh;
    });
  };

  const bullet = (text) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.splitTextToSize(text, contentWidth - 14).forEach((line, index) => {
      ensureSpace();
      if (index === 0) doc.circle(marginX + 3, y - 3.5, 1.4, 'F');
      doc.text(line, marginX + 12, y);
      y += lh;
    });
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.setTextColor(11, 19, 36);
  doc.text(profile.name, marginX, y);
  y += 20;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(69, 82, 106);
  doc.text(profile.role, marginX, y);
  y += 18;
  doc.setFontSize(10);
  // Keep full addresses readable in print and actionable in the downloaded PDF.
  const contactLinks = [
    { label: profile.email, url: `mailto:${profile.email}` },
    { label: profile.github.replace('https://', ''), url: profile.github },
    { label: profile.linkedin.replace('https://www.', ''), url: profile.linkedin },
    { label: `Portfolio: ${PORTFOLIO_URL.replace('https://', '')}`, url: PORTFOLIO_URL },
  ];
  doc.setTextColor(3, 105, 161);
  contactLinks.forEach(({ label, url }) => {
    doc.splitTextToSize(label, contentWidth).forEach((line) => {
      ensureSpace();
      doc.textWithLink(line, marginX, y, { url });
      y += lh;
    });
  });
  doc.setTextColor(20, 24, 33);

  heading('Summary');
  paragraph(summary);

  heading('Technical Skills');
  skills.forEach(({ label, items }) => paragraph(`${label}: ${items}`));
  paragraph(`Strengths: ${strengths.join(' · ')}`);

  heading('Selected Projects');
  projects.forEach(({ name, url, description }) => {
    ensureSpace(lh * 3);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(name, marginX, y);
    const linkX = marginX + doc.getTextWidth(name) + 10;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(3, 105, 161);
    doc.textWithLink(url.replace('https://', ''), linkX, y, { url });
    doc.setTextColor(20, 24, 33);
    y += lh;
    paragraph(description);
    y += 3;
  });

  heading('Education');
  paragraph('Michigan State University', { bold: true });
  paragraph('Full Stack Web Development Boot Camp, certificate of completion · 2025');
  ensureSpace();
  doc.setTextColor(3, 105, 161);
  doc.textWithLink('View verified credential', marginX, y, { url: profile.credential });
  doc.setTextColor(20, 24, 33);
  y += lh;

  heading('Professional Experience');
  paragraph(`${experience.title} — ${experience.dates}`, { bold: true });
  experience.points.forEach(bullet);

  doc.save('BryenGatt_Resume.pdf');
};

const Resume = () => {
  usePageTitle('Resume');
  const [busy, setBusy] = useState(false);
  const [downloadFailed, setDownloadFailed] = useState(false);

  const handleDownload = async () => {
    setBusy(true);
    setDownloadFailed(false);
    try {
      await buildPdf();
    } catch {
      setDownloadFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="resume-page page-enter">
      <div className="container">
        <header className="resume-header">
          <div>
            <p className="eyebrow">Resume</p>
            <h1 className="page-title">{profile.name}</h1>
            <p className="resume-header__role">{profile.role}</p>
            <ul className="resume-contact">
              <li>
                <a href={`mailto:${profile.email}`}>
                  <Mail size={16} aria-hidden="true" />
                  {profile.email}
                </a>
              </li>
              <li>
                <a href={profile.github} target="_blank" rel="noopener noreferrer">
                  <FaGithub aria-hidden="true" />
                  {profile.githubHandle}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
              <li>
                <a href={profile.linkedin} target="_blank" rel="noopener noreferrer">
                  <FaLinkedin aria-hidden="true" />
                  LinkedIn
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            </ul>
          </div>
          <button type="button" onClick={handleDownload} className="btn btn-primary" disabled={busy}>
            {busy ? (
              <Loader2 size={18} className="spin" aria-hidden="true" />
            ) : (
              <Download size={18} aria-hidden="true" />
            )}
            {busy ? 'Preparing PDF…' : 'Download PDF'}
          </button>
          {downloadFailed && (
            <p className="resume-header__error" role="alert">
              The PDF couldn’t be created. Check your connection and try again.
            </p>
          )}
        </header>

        <div className="resume-layout">
          <div className="resume-main">
            <section className="resume-section" aria-labelledby="summary-title">
              <h2 id="summary-title">Summary</h2>
              <p>{summary}</p>
            </section>

            <section className="resume-section" aria-labelledby="projects-title">
              <h2 id="projects-title">Selected projects</h2>
              <ul className="resume-projects">
                {projects.map(({ name, slug, url, description }) => (
                  <li key={slug}>
                    <div className="resume-projects__links">
                      <Link id={`resume-project-${slug}`} data-route-fragment=""
                        to={`/work/${slug}`} state={{ resumeProject: slug }}>
                        {name}<span className="sr-only"> case study</span>
                      </Link>
                      <a className="resume-projects__visit" href={url} target="_blank" rel="noopener noreferrer">
                        {url.startsWith('https://github.com/') ? 'Source code' : 'Live app'}
                        <ExternalLink size={13} aria-hidden="true" />
                        <span className="sr-only"> for {name} (opens in a new tab)</span>
                      </a>
                    </div>
                    <p>{description}</p>
                  </li>
                ))}
              </ul>
            </section>

            <section className="resume-section" aria-labelledby="experience-title">
              <h2 id="experience-title">Professional experience</h2>
              <div className="resume-role">
                <h3>{experience.title}</h3>
                <span>{experience.dates}</span>
              </div>
              <ul className="resume-bullets">
                {experience.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </section>

            <section className="resume-section" aria-labelledby="education-title">
              <h2 id="education-title">Education</h2>
              <div className="resume-role">
                <h3>Michigan State University</h3>
                <span>2025</span>
              </div>
              <p>Full Stack Web Development Boot Camp, certificate of completion</p>
              <a className="text-link resume-credential" href={profile.credential} target="_blank" rel="noopener noreferrer">
                View verified credential
                <ExternalLink size={14} aria-hidden="true" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </section>
          </div>

          <aside className="resume-aside" aria-labelledby="skills-title">
            <div className="surface-card resume-skills">
              <h2 id="skills-title">Technical skills</h2>
              <dl>
                {skills.map(({ label, items }) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{items}</dd>
                  </div>
                ))}
              </dl>
              <h2 className="resume-skills__strengths">Strengths</h2>
              <ul className="chip-list">
                {strengths.map((item) => (
                  <li key={item} className="chip">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default Resume;
