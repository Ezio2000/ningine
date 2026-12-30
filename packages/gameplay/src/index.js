// @ningine/gameplay — the gameplay framework: rules and mechanisms that more than one game can stand on.
// It depends on the engine only (maths and vectors): it draws nothing, plays no sound and knows no asset. A game supplies the looks and the content.
// Elements — the one table of what they do to each other
export * from './elements/reactions.js';
// Combat — damage rules, targeting, credit for what happens, what led to what, moments worth seeing again, the clock of waves
export * from './combat/damage.js';
export * from './combat/targeting.js';
export * from './combat/credit.js';
export * from './combat/moments.js';
export * from './combat/waves.js';
export * from './combat/chain.js';
// Status — stun, slow, exposure
export * from './status/control.js';
// Projectiles — how shots travel
export * from './projectiles/projectiles.js';
// Site — where somebody can be put down: anywhere there is room, as near as can be to where one meant
export * from './control/site.js';
// Force and character control — the one shove everything loose answers to; crowd separation, walking constrained to walkable ground, one step of a body's way through the world
export * from './control/force.js';
export * from './control/motor.js';
export * from './control/motion.js';
export * from './control/elbow.js';
// Elemental evolution — materials, vessels (cling → react → sink in → become something else), the exchange elements travel through, what a
// world sets down in it, what is alive in it, the ground itself, and how what a meeting leaves gets back into the world
export * from './evolve/material.js';
export * from './evolve/vessel.js';
export * from './evolve/exchange.js';
export * from './evolve/fixture.js';
export * from './evolve/nature.js';
export * from './evolve/living.js';
export * from './evolve/aftermath.js';
export * from './evolve/land.js';
// Replay — deeds, recorder, playback, state hash
export * from './replay/deeds.js';
export * from './replay/replay.js';
export * from './replay/hash.js';
