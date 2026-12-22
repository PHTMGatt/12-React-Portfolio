import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The home page's scroll-driven 3D is on by default and can be switched off.
// After a VITE_SCROLL_3D=false build, fail if any of it reached the output:
// the armour or katana code, three.js, or a model.
//   VITE_SCROLL_3D=false npx vite build --outDir dist-3d-off
//   node scripts/scroll3d-flag-check.mjs dist-3d-off
const dist = path.resolve(fileURLToPath(new URL('../', import.meta.url)), process.argv[2] || 'dist-3d-off');
if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error(`${dist}/index.html is missing. Build with VITE_SCROLL_3D=false first.`);
  process.exit(1);
}
const files = fs.readdirSync(path.join(dist, 'assets'));
const leaked = files.filter((name) => name.endsWith('.glb') || /ArmourDisplay|ArmourCanvas|armourScene|backdropScene/.test(name));
const scripts = files.filter((name) => name.endsWith('.js'));
for (const name of scripts) {
  const source = fs.readFileSync(path.join(dist, 'assets', name), 'utf8');
  if (/armour-stage|katana-backdrop|WebGLRenderer/.test(source)) leaked.push(`${name} (contains 3D code)`);
}
if (leaked.length) {
  console.error(`Scroll 3D was switched off but reached the build:\n  ${leaked.join('\n  ')}`);
  process.exit(1);
}
console.log(`Scroll 3D flag off: nothing from it in the build (${files.length} assets checked).`);
