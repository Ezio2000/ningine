// Nature — what the land makes of whoever lives on it. 质变, for the living: what clings to a creature sinks in little by little, and once enough of one element has gathered inside it
// the creature is of that element: it is a source of it from then on, its own element does it no harm, and it lives on what it keeps of it — driven out of it by what opposes it, it is
// again what it was. There is nothing here a seat or a stone would not do (material.turns, own, spent): these two only write such a matter out of another one, so that every kind of
// flesh can take on every nature without anybody writing them all down.

const made = new Map();
/**
 * the same matter, able to take on a nature: `at` units of any of `els` inside it, and it turns ({el, at, to: 'nature'}). seep, pour: how what clings to it gets in;
 * more: turns of its own that come before these (wet clay in a fire is not a creature of fire: it is pottery)
 */
export function impressionable(m, els, { at = 5, seep = 0.1, pour = 0.25, store = at + 1 } = {}) {
  const own = m.turns.map((t) => t.el), room = m.def.store && typeof m.def.store === 'object' ? { ...m.def.store } : null;
  return m.with(m.name, { seep: m.def.seep ?? { wind: 0, stone: 0, steam: 0, frozen: 0, quicken: 0, _: seep }, pour: m.def.pour ?? { steam: 0, frozen: 0, quicken: 0, _: pour }, store: room ?? { steam: 0, frozen: 0, quicken: 0, _: store }, turns: [...m.turns, ...els.filter((el) => !own.includes(el)).map((el) => ({ el, at, to: 'nature' }))] });
}
/**
 * `m`, become of element `el` for good: a source of it, that keeps `store` of it inside and wells back `wells` a second; with none of it left it is `m` again (spent). What is of no
 * substance on a hide (steam) or passes over it (wind, stone, unless it is that itself) is as it was
 */
export function natured(m, el, { store = 8, wells = 0.35 } = {}) {
  const key = m.name + '~' + el; let n = made.get(key); if (n && n.of === m) return n;
  const d = m.def, hold = typeof d.hold === 'object' ? { ...d.hold } : { _: d.hold ?? 1 }, fade = typeof d.fade === 'object' ? { ...d.fade } : { _: d.fade ?? 0.2 }; hold[el] = Math.max(hold[el] || 0, 1); fade[el] = 0;
  n = m.with(key, { own: el, source: true, wells, made: undefined, store: { [el]: store, _: 0 }, hold, fade, turns: undefined, steps: undefined, spent: m.name, leak: 0 }); n.of = m; made.set(key, n); return n;
}
