// Bundles packages/game (+ ningine + three) into dist/index.html + dist/game.js
import { build, context } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const watch = process.argv.includes('--watch'), dev = process.argv.includes('--dev');
const opts = { entryPoints: ['packages/game/src/main.js'], bundle: true, format: 'iife', minify: !dev, sourcemap: dev ? 'inline' : false, outfile: 'dist/game.js', target: ['es2020'], logLevel: 'info', legalComments: 'none' };
mkdirSync('dist', { recursive: true });
const html = () => writeFileSync('dist/index.html', readFileSync('packages/game/index.html', 'utf8'));
if (watch) { const ctx = await context(opts); await ctx.watch(); html(); } else { await build(opts); html(); }
