// @ningine/gameplay — the gameplay framework: rules and mechanisms that more than one game can stand on.
// It depends on the engine only (maths and vectors): it draws nothing, plays no sound and knows no asset. A game supplies the looks and the content.
// Elements — the one table of what they do to each other
export * from './elements/reactions.js';
// Combat — damage rules, targeting, credit for what happens, moments worth seeing again, the clock of waves
export * from './combat/damage.js';
export * from './combat/targeting.js';
export * from './combat/credit.js';
export * from './combat/moments.js';
export * from './combat/waves.js';
// Status — stun, slow, exposure
export * from './status/control.js';
// Projectiles — how shots travel
export * from './projectiles/projectiles.js';
// Force and character control — the one shove everything loose answers to; crowd separation, walking constrained to walkable ground
export * from './control/force.js';
export * from './control/motor.js';
export * from './control/elbow.js';
// Elemental evolution — materials, vessels (cling → react → sink in → become something else), the exchange elements travel through, and what a world sets down in it
export * from './evolve/material.js';
export * from './evolve/vessel.js';
export * from './evolve/exchange.js';
export * from './evolve/fixture.js';
// Replay — deeds, recorder, playback, state hash
export * from './replay/deeds.js';
export * from './replay/replay.js';
export * from './replay/hash.js';
