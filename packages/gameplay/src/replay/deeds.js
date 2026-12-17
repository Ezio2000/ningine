// Deeds — everything a player can do to a world, as plain records ({do: name, …}) that can be noted and carried out again.
// A deed finds what it is about by id, so it also runs against a replayed world (and does nothing there if that thing is gone).
export class Deeds {
  /** table: {name(world, deed) → result} */
  constructor(table) { this.table = table; }
  /** carry a deed out */
  perform(world, c) { const f = this.table[c.do]; return f ? f(world, c) ?? null : null; }
  /** a deed from the player: noted by the world's recorder (if any) and carried out. A world that is only being watched (`spectate`) takes none */
  issue(world, c) { if (world.spectate) return null; if (world.recorder) world.recorder.deed(c); return this.perform(world, c); }
}
