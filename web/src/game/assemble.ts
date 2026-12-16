import type { CharacterLook, CrewId, GameData, Level, NpcDef, Tactic, TraitDef } from './types.ts';

/** Une los JSON crudos de /design-data en un GameData con índices por id. */
export function assembleData(raw: {
  tactics: { tactics: Tactic[] };
  npcs: { traits: Record<string, TraitDef>; npcs: Record<string, NpcDef> };
  levels: { levels: Level[] };
  characters: { crew: Record<string, CharacterLook> };
}): GameData {
  const tactics: Record<string, Tactic> = {};
  for (const t of raw.tactics.tactics) tactics[t.id] = t;
  return {
    tactics,
    traits: raw.npcs.traits,
    npcs: raw.npcs.npcs,
    levels: raw.levels.levels,
    crew: raw.characters.crew as Record<CrewId, CharacterLook>,
  };
}
