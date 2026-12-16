import './style.css';
import { data, CREW_IDS, NPC_IDS, PATRON_IDS } from './data.ts';
import { World, type View } from './engine/world.ts';
import { audio } from './audio.ts';
import { loadSave, recordResult, writeSave } from './save.ts';
import {
  betWon, canLegendary, canPlay, createConversation, endTurn, fillText, playCard, playLegendary, scoreFor, starsFor,
} from './game/rules.ts';
import type { AnimName, Bucket, ConversationState, CrewId, Level } from './game/types.ts';
import * as ui from './ui/ui.ts';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

const world = new World(document.getElementById('scene')!);
let save = loadSave();

// Asientos del grupo en el reservado
const SEATS: Record<CrewId, string> = {
  ted: 'seat_booth_0', robin: 'seat_booth_1', marshall: 'seat_booth_2', lily: 'seat_booth_3', barney: 'seat_booth_4',
};

let conv: ConversationState | null = null;
let level: Level | null = null;
let team: [CrewId, CrewId] | null = null;
let busy = false;

// ------------------------------------------------------------------ Escena

function seatCrew() {
  for (const id of CREW_IDS) {
    const a = world.actor(id);
    a.placeAt(world.marker(SEATS[id]));
    a.setBase('sit');
  }
}

function resetNpcs() {
  for (const id of NPC_IDS) {
    const a = world.actor(id);
    a.root.visible = id === 'carl';
    a.setBase('idle');
  }
  // Carl siempre está detrás de la barra.
  const carl = world.actor('carl');
  carl.root.position.set(-5.85, 0, -1.9);
  carl.root.rotation.y = Math.PI / 2;
}

function placePatrons() {
  const spots = ['chair_0_0', 'chair_0_1', 'chair_1_1', 'chair_2_0', 'patron_stand_0', 'patron_stand_1'];
  PATRON_IDS.forEach((id, i) => {
    const a = world.actor(id);
    const m = spots[i % spots.length];
    a.placeAt(world.marker(m));
    a.setBase(m.startsWith('chair') ? 'sit' : 'idle');
  });
}

/** Vida de fondo: la gente del bar charla de vez en cuando. */
let ambientTimer = 0;
function ambientLife() {
  window.clearTimeout(ambientTimer);
  const busyIds = conv && team ? [...team, conv.npcId] : [];
  const idle = [...CREW_IDS, ...PATRON_IDS].filter((id) => !busyIds.includes(id as CrewId));
  const a = world.actor(pick(idle));
  if (a.baseAnim === 'sit') a.playFor('sitTalk', 2200 + Math.random() * 1800);
  else a.playFor(pick<AnimName>(['talk', 'nod', 'drink', 'laugh']), 2000);
  ambientTimer = window.setTimeout(ambientLife, 1500 + Math.random() * 2500);
}

function view(v: View, dur = 1.6) {
  world.setView(v, dur);
}

// ------------------------------------------------------------------ Menús

function goTitle() {
  ui.unmountHud();
  conv = null;
  seatCrew();
  resetNpcs();
  world.startOrbit();
  ui.showTitle({
    play: () => { audio.unlock(); audio.play('click'); goLevels(); },
    howTo: () => { audio.unlock(); audio.play('click'); ui.showHowTo(goTitle); },
    credits: () => { audio.unlock(); audio.play('click'); ui.showCredits(goTitle); },
  });
}

function goLevels() {
  ui.unmountHud();
  conv = null;
  seatCrew();
  resetNpcs();
  view('hub');
  ui.showLevels(save, {
    pick: (l) => { audio.play('click'); goTeam(l); },
    back: () => { audio.play('click'); goTitle(); },
    reset: () => {
      if (!confirm('¿Borrar todo el progreso? Esto no se puede deshacer.')) return;
      localStorage.removeItem('mlp-save-v1');
      save = loadSave();
      goLevels();
    },
  });
}

function goTeam(l: Level) {
  ui.unmountHud();
  conv = null;
  seatCrew();
  resetNpcs();
  view('hub');
  ui.showTeam(l, {
    back: () => { audio.play('click'); goLevels(); },
    start: (lead, wing) => { audio.play('click'); startLevel(l, lead, wing); },
  });
}

// ------------------------------------------------------------------ Conversación

async function startLevel(l: Level, lead: CrewId, wing: CrewId) {
  level = l;
  team = [lead, wing];
  conv = createConversation(data, l, lead, wing);
  busy = true;

  seatCrew();
  resetNpcs();
  const npc = world.actor(l.npc);
  npc.root.visible = true;
  npc.placeAt(world.marker(`spot_${l.spot}_npc`));
  npc.setBase('idle');
  const leadA = world.actor(lead);
  const wingA = world.actor(wing);
  leadA.placeAt(world.marker(`spot_${l.spot}_lead`));
  wingA.placeAt(world.marker(`spot_${l.spot}_wing`));
  leadA.setBase('idle');
  wingA.setBase('idle');
  view(l.spot, 1.8);

  ui.showNarration(l, async () => {
    audio.play('click');
    ui.hideScreen();
    ui.mountHud(l, { play: onPlay, endTurn: onEndTurn, legendary: onLegendary, quit: () => { audio.play('click'); goLevels(); } });
    ui.renderHud(conv!, true);
    await say(l.npc, pick(data.npcs[l.npc].lines.intro), 'talk', 2400);
    busy = false;
    ui.renderHud(conv!, busy);
  });
}

function nameColor(id: string) {
  if (id in data.crew) return { name: data.crew[id as CrewId].name, color: data.crew[id as CrewId].color ?? '#fff' };
  return { name: data.npcs[id].name.split(' ')[0], color: '#f3e6c8' };
}

async function say(id: string, text: string, anim: AnimName, ms: number) {
  const { name, color } = nameColor(id);
  ui.subtitle(name, color, text, ms + 400);
  const a = world.actor(id);
  if (anim === 'talk' || anim === 'sing' || anim === 'think' || anim === 'crossArms') a.playFor(anim, ms);
  else {
    a.play(anim);
    // Si el gesto es corto, sigue hablando el resto del tiempo.
    window.setTimeout(() => { if (a.baseAnim === 'idle') a.playFor('talk', Math.max(400, ms - 1300)); }, 1300);
  }
  await wait(ms);
}

const REACTION: Record<Bucket, AnimName> = { great: 'laugh', good: 'nod', meh: 'think', bad: 'crossArms' };

function numbersAt(id: string, interest: number, suspicion: number, extra?: string) {
  const p = world.screenPos(world.actor(id).headWorld());
  if (interest) ui.floatText(p.x, p.y, `${interest > 0 ? '+' : ''}${interest} Interés`, interest > 0 ? 'int' : 'neg');
  if (suspicion) ui.floatText(p.x + 30, p.y + 34, `${suspicion > 0 ? '+' : ''}${suspicion} Sospecha`, suspicion > 0 ? 'sus' : 'calm', 220);
  if (extra) ui.floatText(p.x - 20, p.y - 40, extra, 'leg', 380);
}

async function onPlay(i: number) {
  if (busy || !conv || !level || !canPlay(data, conv, i)) return;
  busy = true;
  const t = data.tactics[conv.hand[i]];
  const r = playCard(data, conv, i);
  audio.play('card');
  ui.renderHud(conv, true);

  await say(r.speaker, fillText(pick(t.lines), data, conv, t), t.anim, 2300);

  const npcId = conv.npcId;
  numbersAt(npcId, r.interestDelta, r.suspicionDelta, r.legendaryDelta >= 10 ? `+${r.legendaryDelta} Legendary` : undefined);
  audio.play(r.bucket);
  for (const tr of r.revealed) {
    audio.play('reveal');
    ui.toast(`<b>Rasgo descubierto:</b> ${data.traits[tr].name}<br><small>${data.traits[tr].revealText}</small>`, 'reveal', 3600);
  }
  ui.renderHud(conv, true);

  const isBuff = t.effect === 'buffNext' || t.effect === 'doubleNext';
  if (!isBuff && conv.status === 'playing') {
    const npc = data.npcs[npcId];
    await say(npcId, pick(npc.lines[r.bucket]), REACTION[r.bucket], 1900);
  } else {
    await wait(500);
  }
  await afterAction();
}

async function onEndTurn() {
  if (busy || !conv) return;
  busy = true;
  audio.play('turn');
  const r = endTurn(data, conv);
  numbersAt(conv.npcId, r.interestDelta, r.suspicionDelta);
  ui.renderHud(conv, true);
  if (conv.status === 'playing') {
    ui.toast(`Turno ${conv.turn} · ${data.npcs[conv.npcId].name.split(' ')[0]} pierde paciencia`, 'turn', 1800);
    if (conv.patience === 1) ui.toast('⚠ ¡Último turno! Se va a ir.', 'warn', 2400);
    await wait(700);
  }
  await afterAction();
}

async function onLegendary() {
  if (busy || !conv || !team || !canLegendary(conv)) return;
  busy = true;
  audio.play('legendary');
  ui.renderHud(conv, true);
  world.actor(team[0]).playFor('suitUp', 1500);
  world.actor(team[1]).play('cheer');
  const banner = ui.legendaryBanner();
  await wait(1500);
  world.actor(team[0]).play('cheer');
  const r = playLegendary(conv);
  numbersAt(conv.npcId, r.interestDelta, r.suspicionDelta);
  world.actor(conv.npcId).play('laugh');
  await banner;
  await afterAction();
}

async function afterAction() {
  if (!conv) return;
  if (conv.status !== 'playing') return finish();
  busy = false;
  ui.renderHud(conv, busy);
}

async function finish() {
  if (!conv || !level || !team) return;
  const s = conv, l = level;
  const npc = data.npcs[s.npcId];
  const won = s.status === 'won';
  ui.renderHud(s, true);
  const npcA = world.actor(s.npcId);
  if (won) {
    audio.play('win');
    team.forEach((id) => world.actor(id).play('cheer'));
    npcA.setBase('idle');
    await say(s.npcId, npc.lines.win, 'laugh', 2600);
  } else {
    audio.play('lose');
    team.forEach((id) => world.actor(id).setBase('sad'));
    npcA.setBase('crossArms');
    await say(s.npcId, npc.lines.lose, 'crossArms', 2600);
  }
  const stars = starsFor(s);
  const bet = betWon(data, l, s);
  const score = scoreFor(data, l, s);
  const firstBet = won ? recordResult(save, l.id, stars, bet, score) : false;
  const idx = data.levels.indexOf(l);
  ui.unmountHud();
  ui.showResult({
    won, npcName: npc.name, npcLine: won ? npc.lines.win : npc.lines.lose,
    reason: s.loseReason === 'suspicion' ? '¡Os han calado!' : s.loseReason === 'patience' ? 'Se acabó la paciencia' : undefined,
    stars, bet, betText: l.bet.text, firstBet, score, hasNext: idx < data.levels.length - 1,
  }, {
    retry: () => { audio.play('click'); startLevel(l, team![0], team![1]); },
    next: () => { audio.play('click'); goTeam(data.levels[idx + 1]); },
    menu: () => { audio.play('click'); goLevels(); },
  });
  if (firstBet) audio.play('reveal');
}

// ------------------------------------------------------------------ Teclado

window.addEventListener('keydown', (e) => {
  if (!conv || busy || document.getElementById('hud')!.hidden) return;
  if (e.key >= '1' && e.key <= '4') onPlay(Number(e.key) - 1);
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onEndTurn(); }
  else if (e.key.toLowerCase() === 'l') onLegendary();
});

// ------------------------------------------------------------------ Arranque

const muteBtn = document.getElementById('mute')!;
const paintMute = () => { muteBtn.textContent = audio.muted ? '🔇' : '🔊'; };
paintMute();
muteBtn.addEventListener('click', () => { audio.unlock(); audio.toggleMute(); paintMute(); });

async function boot() {
  try {
    await world.load([...CREW_IDS, ...NPC_IDS, ...PATRON_IDS], ui.setLoading);
  } catch (err) {
    console.error(err);
    document.getElementById('loading-text')!.textContent =
      'No se pudieron cargar los modelos 3D. ¿Ejecutaste «npm run assets»?';
    return;
  }
  ui.setPortraits(world.portraits([...CREW_IDS, ...NPC_IDS]));
  seatCrew();
  resetNpcs();
  placePatrons();
  world.start();
  ambientLife();
  ui.hideLoading();
  if (!save.seenHowTo) { save.seenHowTo = true; writeSave(save); }
  goTitle();
}

boot();

// Para depurar desde la consola del navegador.
Object.assign(window, { __mlp: { world, data, get conv() { return conv; } } });
