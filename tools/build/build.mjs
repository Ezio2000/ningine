// Build — bundles a game (with the framework, the asset library, the engine and three) into dist/, and the asset previewer into dist/preview/.
//   node tools/build/build.mjs <game>            game: a folder under games/ → dist/index.html + dist/game.js (+ its style.css and what lies in its static/, if it has them) + dist/audio/ + dist/models/
//   node tools/build/build.mjs [game] --preview   the asset previewer (tools/preview), alone or besides a game → dist/preview/index.html + dist/preview/preview.js
//   --dev   unminified with inline source maps      --watch   rebuild on change
// The layer check runs first: a tree that breaks the dependency rule is not bundled.
import { build, context } from 'esbuild';
import { existsSync, readFileSync, writeFileSync, mkdirSync, cpSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkLayers } from './layers.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..'); process.chdir(ROOT);
const args = process.argv.slice(2), flag = (n) => args.includes('--' + n), game = args.find((a) => !a.startsWith('--'));
if (!game && !flag('preview')) { console.error('which game? node tools/build/build.mjs <folder under games/>, or --preview for the asset previewer'); process.exit(2); }
const watch = flag('watch'), dev = flag('dev');

const bad = checkLayers(); if (bad.length) { console.error('layer check failed:\n  ' + bad.join('\n  ')); process.exit(1); }

// Keep the recordings, the models and the painted sheets out of both JS bundles. A relative URL works even when dist is served under a prefix.
cpSync('packages/assets/src/audio/clips', 'dist/audio', { recursive: true }); for (const f of readdirSync('packages/assets/src/models')) { const a = 'packages/assets/src/models/' + f, b = 'dist/models/' + f; mkdirSync('dist/models', { recursive: true }); if (!existsSync(b) || statSync(b).mtimeMs < statSync(a).mtimeMs) writeFileSync(b, gzipSync(readFileSync(a), { level: 9 })); }   // (packed: half the way to go; the engine unpacks them — resources/model)
 cpSync('packages/assets/src/textures/painted', 'dist/textures', { recursive: true });

const common = { bundle: true, format: 'iife', minify: !dev, sourcemap: dev ? 'inline' : false, target: ['es2020'], logLevel: 'info', legalComments: 'none', logOverride: { 'import-is-undefined': 'error' } };
const targets = game ? [{ entry: `games/${game}/src/main.js`, html: `games/${game}/index.html`, out: 'dist', js: 'game.js', css: `games/${game}/style.css`, still: `games/${game}/static` }] : [];
if (flag('preview')) targets.push({ entry: 'tools/preview/main.js', html: 'tools/preview/index.html', out: 'dist/preview', js: 'preview.js' });

for (const t of targets) {
  mkdirSync(t.out, { recursive: true });
  const opts = { ...common, entryPoints: [t.entry], outfile: `${t.out}/${t.js}` }, html = () => { writeFileSync(`${t.out}/index.html`, readFileSync(t.html, 'utf8')); if (t.css && existsSync(t.css)) writeFileSync(`${t.out}/style.css`, readFileSync(t.css, 'utf8')); if (t.still && existsSync(t.still)) cpSync(t.still, t.out, { recursive: true }); };
  if (watch) { const ctx = await context(opts); await ctx.watch(); html(); } else { await build(opts); html(); }
}
