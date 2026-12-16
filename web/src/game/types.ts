// Tipos compartidos del juego. Reflejan los JSON de /design-data.

export type CrewId = 'ted' | 'barney' | 'marshall' | 'lily' | 'robin';
export type Owner = CrewId | 'any';
export type AnimName =
  | 'idle' | 'talk' | 'laugh' | 'crossArms' | 'nod' | 'highFive' | 'suitUp'
  | 'drink' | 'sing' | 'think' | 'facepalm' | 'sit' | 'sitTalk' | 'cheer' | 'sad';

export type Effect = 'buffNext' | 'doubleNext' | 'introduce' | 'reveal';

export interface Tactic {
  id: string;
  name: string;
  owner: Owner;
  cost: number;
  tags: string[];
  interest: number;
  suspicion: number;
  patience?: number;
  legendary?: number;
  effect?: Effect;
  anim: AnimName;
  desc: string;
  lines: string[];
}

export interface TraitMod { mult?: number; susp?: number }
export interface TraitDef {
  name: string;
  desc: string;
  revealText: string;
  mods: Record<string, TraitMod>;
}

export interface NpcLines {
  intro: string[];
  great: string[];
  good: string[];
  meh: string[];
  bad: string[];
  win: string;
  lose: string;
}

export interface NpcDef {
  name: string;
  role: string;
  bio: string;
  traits: string[];
  hidden: string[];
  /** Multiplica el interés ganado (más bajo = más difícil). */
  toughness?: number;
  startInterest: number;
  patience: number;
  decay: number;
  lines: NpcLines;
}

export type Bet =
  | { type: 'useCard'; card: string; text: string }
  | { type: 'noTag'; tag: string; text: string }
  | { type: 'maxTurns'; n: number; text: string }
  | { type: 'maxSuspicion'; n: number; text: string };

export interface Level {
  id: string;
  title: string;
  npc: string;
  spot: 'bar' | 'counter';
  crew: CrewId[];
  fixedTeam?: { lead: CrewId; wingman: CrewId };
  objective: string;
  narration: string;
  bet: Bet;
  tutorial?: boolean;
}

export interface CharacterLook {
  name: string;
  full?: string;
  role?: string;
  color?: string;
  height?: number;
  build?: number;
  skin: string;
  hair: { style: string; color: string };
  top: { type: string; color: string; inner?: string; tie?: string };
  bottom: string;
  shoes: string;
  accessories: string[];
}

export interface GameData {
  tactics: Record<string, Tactic>;
  traits: Record<string, TraitDef>;
  npcs: Record<string, NpcDef>;
  levels: Level[];
  crew: Record<CrewId, CharacterLook>;
}

export type Bucket = 'great' | 'good' | 'meh' | 'bad';
export type Status = 'playing' | 'won' | 'lost';

export interface ConversationState {
  levelId: string;
  npcId: string;
  lead: CrewId;
  wingman: CrewId;
  interest: number;
  suspicion: number;
  peakSuspicion: number;
  patience: number;
  energy: number;
  turn: number;
  legendary: number;
  nextMult: number;
  introduced: boolean;
  revealed: string[];
  hidden: string[];
  drawPile: string[];
  hand: string[];
  discard: string[];
  played: string[];
  status: Status;
  loseReason?: 'suspicion' | 'patience';
  rng: number;
}

export interface Preview {
  interest: number;
  suspicion: number;
  triggered: string[];
}

export interface PlayResult {
  tacticId: string;
  speaker: CrewId;
  interestDelta: number;
  suspicionDelta: number;
  legendaryDelta: number;
  revealed: string[];
  bucket: Bucket;
}
