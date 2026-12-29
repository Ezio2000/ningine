// 一方水土 — boots the engine and runs the game.
import { App, makeLand } from './app.js';
import { Figure } from './figure.js';
const q = new URLSearchParams(location.search), app = new App(document.getElementById('gl')); window.__g = app; app.makeLand = makeLand;
app.fight = (land, mine, theirs, seed = 7) => {
  const f = app.open(makeLand(land, seed)); f.open(seed); for (const [k, x, z] of f.land.things) app.show.set(f.put(k, x, z));
  const row = (list, side) => list.forEach((k, i) => { const n = list.length, x = (i - (n - 1) / 2) * 3.2, z = (side ? -1 : 1) * (5 + (i % 2) * 1.6), rec = { id: side * 100 + i, kind: k, size: 1 }; const c = f.add(rec, side, x, z); app.show.dress(c, new Figure(app.atm, rec)); }); row(mine, 0); row(theirs, 1); app.running = true; return f;
};
app.eng.start();
setTimeout(() => app.fight(q.get('land') || 'meadow', (q.get('a') || 'straw,stove,cracker,parasol,rattan').split(','), (q.get('b') || 'cloth,beads,lotus,ox,porcelain').split(','), +(q.get('seed') || 7)), 30);
