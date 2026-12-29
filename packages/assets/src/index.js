// @ningine/assets — the asset library. Procedural visuals and local audio recordings.
// It depends on the engine only: no gameplay rules, no game. A game picks what it needs and wires it to its own rules.
// Characters — SDF creatures, auto-skinned
export * from './characters/creatures.js';
// Buildings — structures, elemental cores, landmarks, the fixtures a level sets down
export * from './buildings/structures.js';
export * from './buildings/cores.js';
export * from './buildings/landmarks.js';
export * from './buildings/fixtures.js';
export { hayMesh, vatMesh, iceboxMesh, pinwheelMesh, raftMesh, jettyMesh, CRAFTS } from './buildings/crafts.js';
// Nature — trees, rocks, plants, and the stage dressing that plants them
export * from './nature/trees.js';
export * from './nature/rocks.js';
export * from './nature/plants.js';
export * from './nature/dressing.js';
// Materials, textures
export * from './materials/materials.js';
export * from './textures/textures.js';
// Animation — clips and spring bones for the creature rigs
export * from './animation/clips.js';
// Effects — the particle / ribbon effect vocabulary
export * from './fx/fx.js';
export * from './fx/soil.js';
// Sound effects, music
export * from './audio/sfx.js';
export * from './audio/music.js';
// Icons — glyphs, badges, the icon atlas
export * from './icons/icons.js';
// Themes — element palette, level themes
export * from './themes/elements.js';
export * from './themes/themes.js';
// Catalog — every previewable asset by category (used by tools/preview)
export * from './catalog.js';
