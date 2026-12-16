// Reglas del "combate de conversación". Lógica pura, sin Three.js ni DOM:
// la misma lógica está portada a C++ en unreal/Source/MacLarensPuzzle/.

import type {
  Bucket, ConversationState, CrewId, GameData, Level, PlayResult, Preview, Tactic,
} from './types.ts';

export const HAND_SIZE = 4;
export const MAX_ENERGY = 3;
export const LEGENDARY_MAX = 100;
export const LEGENDARY_INTEREST = 30;
export const LEGENDARY_CALM = 20;
export const INTRO_MULT = 1.2;
export const SUSPICION_COOLDOWN = 4;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** PRNG determinista (mulberry32) guardado dentro del estado. */
export function random(state: { rng: number }): number {
  state.rng = (state.rng + 0x6d2b79f5) | 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function shuffle<T>(state: { rng: number }, arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(random(state) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildDeck(data: GameData, lead: CrewId, wingman: CrewId): string[] {
  return Object.values(data.tactics)
    .filter((t) => t.owner === 'any' || t.owner === lead || t.owner === wingman)
    .map((t) => t.id);
}

/** Quién dice la táctica en pantalla. */
export function speakerOf(t: Tactic, state: Pick<ConversationState, 'lead'>): CrewId {
  return t.owner === 'any' ? state.lead : t.owner;
}

/** El "{other}" de las frases: el compañero al que se presenta. */
export function otherOf(state: Pick<ConversationState, 'lead' | 'wingman'>, t: Tactic): CrewId {
  const speaker = speakerOf(t, state);
  return speaker === state.lead ? state.wingman : state.lead;
}

export function createConversation(
  data: GameData, level: Level, lead: CrewId, wingman: CrewId, seed = Date.now(),
): ConversationState {
  const npc = data.npcs[level.npc];
  const state: ConversationState = {
    levelId: level.id,
    npcId: level.npc,
    lead,
    wingman,
    interest: npc.startInterest,
    suspicion: 0,
    peakSuspicion: 0,
    patience: npc.patience,
    energy: MAX_ENERGY,
    turn: 1,
    legendary: 0,
    nextMult: 1,
    introduced: false,
    revealed: [...npc.traits],
    hidden: [...npc.hidden],
    drawPile: [],
    hand: [],
    discard: [],
    played: [],
    status: 'playing',
    rng: seed | 0,
  };
  state.drawPile = shuffle(state, buildDeck(data, lead, wingman));
  draw(state);
  return state;
}

function draw(state: ConversationState) {
  while (state.hand.length < HAND_SIZE) {
    if (state.drawPile.length === 0) {
      if (state.discard.length === 0) break;
      state.drawPile = shuffle(state, state.discard);
      state.discard = [];
    }
    state.hand.push(state.drawPile.pop()!);
  }
}

const isBuff = (t: Tactic) => t.effect === 'buffNext' || t.effect === 'doubleNext';

/**
 * Efecto de una táctica sobre el NPC. Con preview=true solo usa los rasgos
 * que el jugador conoce (lo que se muestra en la carta).
 */
export function computeEffect(
  data: GameData, state: ConversationState, t: Tactic, preview = false,
): Preview {
  if (isBuff(t)) return { interest: 0, suspicion: t.suspicion, triggered: [] };
  const traits = preview ? state.revealed : [...state.revealed, ...state.hidden];
  let interestMult = 1;
  let suspAdd = 0;
  const triggered: string[] = [];
  for (const id of traits) {
    const def = data.traits[id];
    for (const tag of t.tags) {
      const mod = def.mods[tag];
      if (!mod) continue;
      interestMult *= mod.mult ?? 1;
      suspAdd += mod.susp ?? 0;
      if (!triggered.includes(id)) triggered.push(id);
    }
  }
  let mult = state.nextMult * (data.npcs[state.npcId].toughness ?? 1);
  if (state.introduced) mult *= INTRO_MULT;
  const interest = t.interest > 0 ? Math.round(t.interest * interestMult * mult) : t.interest;
  let suspicion = t.suspicion + suspAdd;
  if (state.introduced) suspicion -= 3;
  return { interest, suspicion, triggered };
}

export function canPlay(data: GameData, state: ConversationState, handIndex: number): boolean {
  const id = state.hand[handIndex];
  return state.status === 'playing' && id !== undefined && data.tactics[id].cost <= state.energy;
}

function bucketOf(interest: number, suspicion: number): Bucket {
  if (suspicion >= 15 && interest < 20) return 'bad';
  if (interest >= 20) return 'great';
  if (interest >= 10) return 'good';
  return 'meh';
}

function revealTrait(state: ConversationState, id: string) {
  state.hidden = state.hidden.filter((h) => h !== id);
  if (!state.revealed.includes(id)) state.revealed.push(id);
}

function checkEnd(state: ConversationState) {
  if (state.interest >= 100) state.status = 'won';
  else if (state.suspicion >= 100) {
    state.status = 'lost';
    state.loseReason = 'suspicion';
  }
}

export function playCard(data: GameData, state: ConversationState, handIndex: number): PlayResult {
  if (!canPlay(data, state, handIndex)) throw new Error('No se puede jugar esa carta');
  const id = state.hand[handIndex];
  const t = data.tactics[id];

  const eff = computeEffect(data, state, t);
  state.energy -= t.cost;
  state.hand.splice(handIndex, 1);
  state.discard.push(id);
  state.played.push(id);

  const revealed = eff.triggered.filter((tr) => state.hidden.includes(tr));
  revealed.forEach((tr) => revealTrait(state, tr));

  if (t.effect === 'buffNext') state.nextMult *= 1.5;
  else if (t.effect === 'doubleNext') state.nextMult *= 2;
  else state.nextMult = 1;
  if (t.effect === 'introduce') state.introduced = true;

  let bonus = 0;
  if (t.effect === 'reveal') {
    const next = state.hidden[0];
    if (next) {
      revealTrait(state, next);
      revealed.push(next);
    } else bonus = 5;
  }

  const before = { interest: state.interest, suspicion: state.suspicion };
  state.interest = clamp(state.interest + eff.interest + bonus, 0, 100);
  state.suspicion = clamp(state.suspicion + eff.suspicion, 0, 100);
  state.peakSuspicion = Math.max(state.peakSuspicion, state.suspicion);
  if (t.patience) state.patience += t.patience;

  const gained = eff.interest + bonus;
  const legendaryDelta = Math.min(
    LEGENDARY_MAX - state.legendary,
    (t.legendary ?? 0) + Math.max(0, Math.round(gained * 0.25)),
  );
  state.legendary += legendaryDelta;
  checkEnd(state);

  return {
    tacticId: id,
    speaker: speakerOf(t, state),
    interestDelta: state.interest - before.interest,
    suspicionDelta: state.suspicion - before.suspicion,
    legendaryDelta,
    revealed,
    bucket: isBuff(t) ? 'meh' : bucketOf(gained, eff.suspicion),
  };
}

export function canLegendary(state: ConversationState) {
  return state.status === 'playing' && state.legendary >= LEGENDARY_MAX;
}

/** "LEGEN... wait for it... DARY!" Gasta el medidor completo. */
export function playLegendary(state: ConversationState) {
  if (!canLegendary(state)) throw new Error('El medidor Legendary no está lleno');
  const before = { interest: state.interest, suspicion: state.suspicion };
  state.legendary = 0;
  state.interest = clamp(state.interest + LEGENDARY_INTEREST, 0, 100);
  state.suspicion = clamp(state.suspicion - LEGENDARY_CALM, 0, 100);
  checkEnd(state);
  return {
    interestDelta: state.interest - before.interest,
    suspicionDelta: state.suspicion - before.suspicion,
  };
}

export function endTurn(data: GameData, state: ConversationState) {
  if (state.status !== 'playing') return { interestDelta: 0, suspicionDelta: 0 };
  const npc = data.npcs[state.npcId];
  const before = { interest: state.interest, suspicion: state.suspicion };
  state.patience -= 1;
  state.interest = Math.max(0, state.interest - npc.decay);
  state.suspicion = Math.max(0, state.suspicion - SUSPICION_COOLDOWN);
  if (state.patience <= 0) {
    state.status = 'lost';
    state.loseReason = 'patience';
  } else {
    state.turn += 1;
    state.energy = MAX_ENERGY;
    state.discard.push(...state.hand);
    state.hand = [];
    draw(state);
  }
  return {
    interestDelta: state.interest - before.interest,
    suspicionDelta: state.suspicion - before.suspicion,
  };
}

export function betWon(data: GameData, level: Level, state: ConversationState): boolean {
  if (state.status !== 'won') return false;
  const bet = level.bet;
  switch (bet.type) {
    case 'useCard': return state.played.includes(bet.card);
    case 'noTag': return !state.played.some((id) => data.tactics[id].tags.includes(bet.tag));
    case 'maxTurns': return state.turn <= bet.n;
    case 'maxSuspicion': return state.peakSuspicion <= bet.n;
  }
}

export function starsFor(state: ConversationState): number {
  if (state.status !== 'won') return 0;
  return 1 + (state.patience >= 2 ? 1 : 0) + (state.suspicion < 40 ? 1 : 0);
}

export function scoreFor(data: GameData, level: Level, state: ConversationState): number {
  if (state.status !== 'won') return 0;
  return 100 + state.patience * 25 + (100 - state.suspicion) + (betWon(data, level, state) ? 75 : 0);
}

/** Reemplaza {other} por el nombre del compañero. */
export function fillText(text: string, data: GameData, state: ConversationState, t: Tactic) {
  return text.replaceAll('{other}', data.crew[otherOf(state, t)].name);
}
