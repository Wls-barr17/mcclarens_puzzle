// Ejecutar con: npm test  (usa el test runner nativo de Node)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assembleData } from './assemble.ts';
import {
  canLegendary, canPlay, computeEffect, createConversation, endTurn, playCard, playLegendary, betWon,
} from './rules.ts';
import type { ConversationState, CrewId, GameData, Level } from './types.ts';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../../design-data/${f}`, import.meta.url), 'utf8'));
const data: GameData = assembleData({
  tactics: read('tactics.json'),
  npcs: read('npcs.json'),
  levels: read('levels.json'),
  characters: read('characters.json'),
});

test('los datos son coherentes', () => {
  for (const t of Object.values(data.tactics)) {
    assert.ok(t.owner === 'any' || t.owner in data.crew, `owner de ${t.id}`);
    assert.ok(t.lines.length > 0, `líneas de ${t.id}`);
  }
  for (const [id, npc] of Object.entries(data.npcs)) {
    for (const tr of [...npc.traits, ...npc.hidden]) assert.ok(data.traits[tr], `rasgo ${tr} de ${id}`);
  }
  for (const l of data.levels) {
    assert.ok(data.npcs[l.npc], `npc de ${l.id}`);
    if (l.bet.type === 'useCard') assert.ok(data.tactics[l.bet.card], `carta de apuesta en ${l.id}`);
  }
});

test('los rasgos ocultos se revelan al activarse', () => {
  const level = data.levels.find((l) => l.npc === 'priya')!;
  const s = createConversation(data, level, 'ted', 'marshall', 1);
  s.hand = ['architecture'];
  const r = playCard(data, s, 0);
  assert.deepEqual(r.revealed, ['architecture']);
  assert.ok(s.revealed.includes('architecture'));
});

test('Suit Up potencia la siguiente táctica un 50%', () => {
  const level = data.levels[0];
  const s = createConversation(data, level, 'ted', 'barney', 1);
  s.hand = ['suit_up', 'ask_day'];
  const base = computeEffect(data, s, data.tactics.ask_day).interest;
  playCard(data, s, 0);
  assert.equal(computeEffect(data, s, data.tactics.ask_day).interest, Math.round(7 * 1.5));
  assert.equal(base, 7);
});

test('Legendary suma interés y gasta el medidor', () => {
  const s = createConversation(data, data.levels[0], 'ted', 'barney', 1);
  s.legendary = 100;
  assert.ok(canLegendary(s));
  const r = playLegendary(s);
  assert.equal(r.interestDelta, 30);
  assert.equal(s.legendary, 0);
});

test('se pierde al agotar la paciencia', () => {
  const s = createConversation(data, data.levels[0], 'ted', 'barney', 1);
  while (s.status === 'playing') endTurn(data, s);
  assert.equal(s.status, 'lost');
  assert.equal(s.loseReason, 'patience');
});

/** Bot codicioso: sirve para comprobar que cada noche es superable. */
function botPlay(level: Level, lead: CrewId, wing: CrewId, seed: number): ConversationState {
  const s = createConversation(data, level, lead, wing, seed);
  let guard = 0;
  while (s.status === 'playing' && guard++ < 200) {
    if (canLegendary(s)) { playLegendary(s); continue; }
    let best = -1, bestV = 0;
    s.hand.forEach((id, i) => {
      if (!canPlay(data, s, i)) return;
      const t = data.tactics[id];
      const e = computeEffect(data, s, t, true);
      const risk = s.suspicion + e.suspicion >= 85 ? 4 : 0.7;
      let v = e.interest - Math.max(0, e.suspicion) * risk - Math.min(0, e.suspicion) * (s.suspicion > 30 ? 0.8 : 0.2);
      if (t.effect === 'buffNext' || t.effect === 'doubleNext') v = s.energy > t.cost ? 9 : 0;
      if (t.effect === 'reveal' && s.hidden.length) v += 8;
      if (t.effect === 'introduce' && !s.introduced) v += 8;
      if (t.patience) v += 4;
      if (v > bestV) { bestV = v; best = i; }
    });
    if (best >= 0) playCard(data, s, best);
    else endTurn(data, s);
  }
  return s;
}

test('cada noche se puede ganar con algún equipo (bot)', () => {
  const report: string[] = [];
  for (const level of data.levels) {
    const teams: [CrewId, CrewId][] = level.fixedTeam
      ? [[level.fixedTeam.lead, level.fixedTeam.wingman]]
      : level.crew.flatMap((a) => level.crew.filter((b) => b !== a).map((b) => [a, b] as [CrewId, CrewId]));
    let bestRate = 0, bestTeam = '';
    let worstRate = 1, worstTeam = "";
    for (const [lead, wing] of teams) {
      let wins = 0, bets = 0;
      const N = 300;
      for (let seed = 1; seed <= N; seed++) {
        const s = botPlay(level, lead, wing, seed);
        if (s.status === 'won') wins++;
        if (betWon(data, level, s)) bets++;
      }
      const rate = wins / N;
      if (rate > bestRate) { bestRate = rate; bestTeam = `${lead}+${wing} (apuesta ${(bets / N * 100).toFixed(0)}%)`; }
      if (rate < worstRate) { worstRate = rate; worstTeam = `${lead}+${wing}`; }
    }
    report.push(`${level.id} ${level.npc}: mejor ${(bestRate * 100).toFixed(0)}% ${bestTeam}, peor ${(worstRate * 100).toFixed(0)}% (${worstTeam})`);
    assert.ok(bestRate >= (level.tutorial ? 0.85 : 0.4), `${level.id} demasiado difícil: ${bestRate}`);
  }
  console.log('\n' + report.join('\n'));
});
