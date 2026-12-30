// ningine — public API, one namespace over ten modules.
// Dependencies point one way only: core ← everything; nothing here knows about a gameplay framework, an asset library or a game.
export * as THREE from 'three';
// Core — main loop, clocks and tweens, work that can wait, maths, seeded randomness
export * from './core/math.js';
export * from './core/jobs.js';
export * from './core/engine.js';
// Input — unified pointer gestures
export * from './input/input.js';
// Resources — the shared store for textures, materials, geometries; models made elsewhere (glTF)
export * from './resources/resources.js';
export * from './resources/model.js';
// Render — atmosphere, the sun's shadows, toon shading, eyes, texture painting, particles, in-world interface marks, portraits, a ledge for real things along the view's edge, sky, post-processing
export * from './render/env.js';
export * from './render/shadow.js';
export * from './render/toon.js';
export * from './render/eyes.js';
export * from './render/textures.js';
export * from './render/sky.js';
export * from './render/post.js';
export * from './render/particles.js';
export * from './render/gizmos.js';
export * from './render/snapshot.js';
export * from './render/dock.js';
// Mesh — procedural geometry and SDF modelling
export * from './mesh/geom.js';
export * from './mesh/sdf.js';
// Animation — procedural skeletal animation
export * from './animation/animator.js';
export * from './animation/physique.js';
// Physics — rigid bodies
export * from './physics/physics.js';
// Navigation — flow-field pathing
export * from './navigation/nav.js';
// World — the shapes worlds are written in, terrain, what comes over it, water, vegetation systems, camera rig, crossings, stage assembly
export * from './world/shape.js';
export * from './world/shatter.js';
export * from './world/ledge.js';
export * from './world/fall.js';
export * from './world/terrain.js';
export * from './world/paint.js';
export * from './world/water.js';
export * from './world/vegetation.js';
export * from './world/cover.js';
export * from './world/camera.js';
export * from './world/span.js';
export * from './world/stage.js';
// Audio — sample playback, mixing and looping
export * from './audio/audio.js';
