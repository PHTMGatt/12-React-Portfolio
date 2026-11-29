import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The scroll-driven 3D prototype is off by default. After a normal build
// (npm run build), fail if any of it reached dist/: the section, the three.js
// scene, the model or its still image.
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error('dist/index.html is missing. Run npm run build first.');
  process.exit(1);
}
const files = fs.readdirSync(path.join(dist, 'assets'));
const leaked = files.filter((name) => /Scroll3DSection|katanaScene|featuredScene|ivory-katana/.test(name));
const scripts = files.filter((name) => name.endsWith('.js'));
for (const name of scripts) {
  const source = fs.readFileSync(path.join(dist, 'assets', name), 'utf8');
  if (/scroll3d__|featured3d|WebGLRenderer/.test(source)) leaked.push(`${name} (contains 3D code)`);
}
if (leaked.length) {
  console.error(`Scroll 3D is off by default but reached the build:\n  ${leaked.join('\n  ')}`);
  process.exit(1);
}
console.log(`Scroll 3D flag off: nothing from it in dist/ (${files.length} assets checked).`);
