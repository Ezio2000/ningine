// @ningine/gameplay — the gameplay framework: rules and mechanisms that more than one game can stand on.
// It depends on the engine only (maths and vectors): it draws nothing, plays no sound and knows no asset. A game supplies the looks and the content.
// Elements — auras, gauges and reactions
export * from './elements/aura.js';
export * from './elements/reactions.js';
// Combat — damage rules, targeting, credit for what happens, moments worth seeing again
export * from './combat/damage.js';
export * from './combat/targeting.js';
export * from './combat/credit.js';
export * from './combat/moments.js';
// Status — stun, slow, exposure
export * from './status/control.js';
// Projectiles — how shots travel
export * from './projectiles/projectiles.js';
// Character control — knockback, crowd separation, walking constrained to walkable ground
export * from './control/motor.js';
// Elemental evolution — materials, vessels (cling → react → sink in → become something else) and the exchange elements travel through
export * from './evolve/material.js';
export * from './evolve/vessel.js';
export * from './evolve/exchange.js';
// Replay — deeds, recorder, playback, state hash
export * from './replay/deeds.js';
export * from './replay/replay.js';
export * from './replay/hash.js';
