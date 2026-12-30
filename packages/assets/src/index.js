// @ningine/assets — the asset library. Procedural visuals and local audio recordings.
// It depends on the engine only: no gameplay rules, no game. A game picks what it needs and wires it to its own rules.
// Characters — the creatures (modelled in Blender, loaded as GLB), how they move, what grows on them when their nature turns
export * from './characters/creatures.js';
export * from './characters/motion.js';
export * from './characters/growths.js';
// Props — everything else that was modelled in Blender: things that take part in play, landmarks, trees
export * from './props.js';
export * from './dresser.js';
// Buildings — structures, elemental cores, landmarks, the fixtures a level sets down
export * from './buildings/structures.js';
export * from './buildings/cores.js';
export * from './buildings/landmarks.js';
export * from './buildings/fixtures.js';
// Nature — trees, rocks, plants, and the stage dressing that plants them
export * from './nature/trees.js';
export * from './nature/rocks.js';
export * from './nature/plants.js';
export * from './nature/dressing.js';
export * from './nature/fauna.js';
// Materials, textures
export * from './materials/materials.js';
export * from './textures/textures.js';
export * from './textures/skies.js';
// Effects — the particle / ribbon effect vocabulary
export * from './fx/fx.js';
// Sound effects, voices, music
export * from './audio/sfx.js';
export * from './audio/voices.js';
export * from './audio/music.js';
// Icons — glyphs, badges, the icon atlas
export * from './icons/icons.js';
// Themes — element palette, level themes
export * from './themes/elements.js';
export * from './themes/themes.js';
// Catalog — every previewable asset by category (used by tools/preview)
export * from './catalog.js';
