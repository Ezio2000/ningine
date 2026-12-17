// Layer check — the architecture's one rule, enforced: a layer may only use what is below it.
//   games/*            → gameplay framework, asset library, engine
//   packages/gameplay  → engine          (never the asset library: rules know no looks)
//   packages/assets    → engine          (never the gameplay framework: looks know no rules)
//   packages/engine    → three.js
// Run on its own (`node tools/build/layers.mjs`) or through the build, which refuses to bundle a tree that breaks it.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const LAYERS = [
  { name: 'engine', dir: 'packages/engine', may: ['three'] },
  { name: 'gameplay', dir: 'packages/gameplay', may: ['ningine'] },
  { name: 'assets', dir: 'packages/assets', may: ['ningine'] },
  ...readdirSync(join(ROOT, 'games')).filter((g) => statSync(join(ROOT, 'games', g)).isDirectory()).map((g) => ({ name: 'games/' + g, dir: 'games/' + g, may: ['ningine', '@ningine/gameplay', '@ningine/assets'] })),
];
const files = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? (f === 'node_modules' ? [] : files(p)) : /\.(js|mjs)$/.test(f) ? [p] : []; });
const IMPORT = /(?:^|[\s;])(?:import|export)\s[^'"`;]*?from\s*['"]([^'"]+)['"]|(?:^|[\s;])import\s*['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)/g;

export function checkLayers() {
  const bad = [];
  for (const L of LAYERS) {
    const base = join(ROOT, L.dir);
    for (const f of files(base)) {
      const src = readFileSync(f, 'utf8'); let m; IMPORT.lastIndex = 0;
      while ((m = IMPORT.exec(src))) {
        const spec = m[1] || m[2] || m[3];
        if (spec.startsWith('.')) { if (relative(base, resolve(dirname(f), spec)).startsWith('..')) bad.push(`${relative(ROOT, f)}: "${spec}" reaches outside ${L.dir}`); continue; }
        const pkg = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
        if (!L.may.includes(pkg)) bad.push(`${relative(ROOT, f).split(sep).join('/')}: ${L.name} may not import "${spec}" (allowed: ${L.may.join(', ')})`);
      }
    }
  }
  return bad;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const bad = checkLayers();
  if (bad.length) { console.error('layer check failed:\n  ' + bad.join('\n  ')); process.exit(1); }
  console.log(`layer check passed (${LAYERS.map((l) => l.name).join(', ')})`);
}
