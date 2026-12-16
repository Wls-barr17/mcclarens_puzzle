// Los mismos JSON que usa Unreal, importados directamente desde /design-data.
import tactics from '../../design-data/tactics.json';
import npcs from '../../design-data/npcs.json';
import levels from '../../design-data/levels.json';
import characters from '../../design-data/characters.json';
import { assembleData } from './game/assemble.ts';
import type { CharacterLook, CrewId, GameData } from './game/types.ts';

export const data: GameData = assembleData({
  tactics, npcs, levels, characters,
} as unknown as Parameters<typeof assembleData>[0]);

export const CREW_IDS = Object.keys(data.crew) as CrewId[];
export const NPC_IDS = Object.keys(data.npcs);
export const PATRON_IDS = Object.keys(characters.patrons);

export function crewLook(id: CrewId): CharacterLook {
  return data.crew[id];
}
