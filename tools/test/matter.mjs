// Look test — effects are made of matter. Plain node, no browser:
//   node tools/test/matter.mjs
// The sprite atlas holds no bare light (no glow, ring, rune, flare, shock ring or hex outline), the effects library has no recipe that lays one
// over the scene, and nothing in the engine, the asset library or a game asks for either. A halo that comes back fails here, by name and line.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '../..');
const walk = (dir, out = []) => { for (const f of readdirSync(dir)) { if (f === 'node_modules' || f === 'dist') continue; const p = join(dir, f); if (statSync(p).isDirectory()) walk(p, out); else if (/\.(js|mjs|cjs)$/.test(f)) out.push(p); } return out; };
const BANNED = ['glow', 'ring', 'rune', 'flare', 'shock', 'hex'], bad = [];

// the atlas itself: its names are the whole vocabulary
const particles = readFileSync(join(root, 'packages/engine/src/render/particles.js'), 'utf8'), spr = /export const SPR = \{([^}]*)\}/.exec(particles);
if (!spr) bad.push('packages/engine/src/render/particles.js: no SPR table found');
const names = spr ? spr[1].split(',').map((s) => s.split(':')[0].trim()).filter(Boolean) : [];
for (const n of names) if (BANNED.includes(n)) bad.push(`the sprite atlas has a cell called "${n}"`);

// nobody asks for one: SPR.glow / S.ring / fx.shock(…) and the like
const sprite = new RegExp(`\\b(?:S|SPR)\\.(${BANNED.join('|')})\\b`), call = new RegExp(`\\bfx\\.(${BANNED.join('|')})\\(`), own = new RegExp(`\\bthis\\.(${BANNED.join('|')})\\(`);
const files = [...walk(join(root, 'packages')), ...walk(join(root, 'games')), ...walk(join(root, 'tools/preview'))];
for (const f of files) {
  const rel = relative(root, f), inFx = rel.endsWith('fx/fx.js');
  readFileSync(f, 'utf8').split('\n').forEach((line, i) => { const a = sprite.exec(line), b = call.exec(line) || (inFx && own.exec(line)); if (a) bad.push(`${rel}:${i + 1}: sprite "${a[1]}"`); if (b) bad.push(`${rel}:${i + 1}: effect "${b[1]}"`); });
}

// and the effects library offers none
const fx = readFileSync(join(root, 'packages/assets/src/fx/fx.js'), 'utf8');
for (const n of BANNED) if (new RegExp(`^  ${n}\\(`, 'm').test(fx)) bad.push(`packages/assets/src/fx/fx.js: a recipe called ${n}()`);

if (bad.length) { console.error('matter: light without matter\n  ' + bad.join('\n  ')); process.exit(1); }
console.log(`matter: ${names.length} sprites, ${files.length} files — every effect is a piece of something`);
