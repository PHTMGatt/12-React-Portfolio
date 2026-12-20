import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The scroll-driven 3D section is on by default and can be switched off.
// After a VITE_SCROLL_3D=false build, fail if any of it reached the output:
// the section, the three.js scene, the model or its still image.
//   VITE_SCROLL_3D=false npx vite build --outDir dist-3d-off
//   node scripts/scroll3d-flag-check.mjs dist-3d-off
const dist = path.resolve(fileURLToPath(new URL('../', import.meta.url)), process.argv[2] || 'dist-3d-off');
if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error(`${dist}/index.html is missing. Build with VITE_SCROLL_3D=false first.`);
  process.exit(1);
}
const files = fs.readdirSync(path.join(dist, 'assets'));
const leaked = files.filter((name) => /Scroll3DSection|katanaScene|ivory-katana/.test(name));
const scripts = files.filter((name) => name.endsWith('.js'));
for (const name of scripts) {
  const source = fs.readFileSync(path.join(dist, 'assets', name), 'utf8');
  if (/scroll3d__|WebGLRenderer/.test(source)) leaked.push(`${name} (contains 3D code)`);
}
if (leaked.length) {
  console.error(`Scroll 3D was switched off but reached the build:\n  ${leaked.join('\n  ')}`);
  process.exit(1);
}
console.log(`Scroll 3D flag off: nothing from it in the build (${files.length} assets checked).`);
