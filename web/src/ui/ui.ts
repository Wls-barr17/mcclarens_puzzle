// Interfaz en HTML sobre el canvas 3D. Sin frameworks: plantillas + eventos.

import { data, CREW_IDS } from '../data.ts';
import { computeEffect, fillText, LEGENDARY_MAX, MAX_ENERGY, canPlay } from '../game/rules.ts';
import type { ConversationState, CrewId, Level } from '../game/types.ts';
import { isUnlocked, type SaveData } from '../save.ts';

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel)!;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

let portraits: Record<string, string> = {};
export function setPortraits(p: Record<string, string>) {
  portraits = p;
}
const portrait = (id: string, cls = '') =>
  `<img class="portrait ${cls}" src="${portraits[id] ?? ''}" alt="" draggable="false">`;

const screen = () => $('#screen');

function show(html: string, cls = '') {
  const el = screen();
  el.className = `screen ${cls}`;
  el.innerHTML = html;
  el.hidden = false;
  return el;
}

export function hideScreen() {
  screen().hidden = true;
  screen().innerHTML = '';
}

export function setLoading(p: number) {
  $('#loading-bar').style.width = `${Math.round(p * 100)}%`;
}

export function hideLoading() {
  $('#loading').classList.add('done');
  setTimeout(() => $('#loading').remove(), 800);
}

// ---------------------------------------------------------------- Título

export function showTitle(h: { play: () => void; howTo: () => void; credits: () => void }) {
  const el = show(`
    <div class="title-block">
      <div class="kicker">Una noche en</div>
      <h1 class="logo">MacLaren's<span>Puzzle</span></h1>
      <p class="tagline">Un juego de tácticas de conversación. <em>Suit up.</em></p>
      <nav class="menu">
        <button class="btn primary" data-a="play">Jugar</button>
        <button class="btn" data-a="howTo">Cómo jugar</button>
        <button class="btn ghost" data-a="credits">Aviso y créditos</button>
      </nav>
    </div>
    <footer class="disclaimer">Fan game no oficial · Proyecto universitario sin ánimo de lucro · Sin relación con 20th Television ni Disney</footer>
  `, 'title-screen');
  bind(el, h);
}

export function showHowTo(back: () => void) {
  const el = show(`
    <div class="panel howto">
      <h2>Cómo jugar</h2>
      <ol class="steps">
        <li><b>Elige tu equipo.</b> Un <span class="hl">líder</span> y un <span class="hl">wingman</span>. Cada uno aporta sus propias tácticas al mazo.</li>
        <li><b>Juega tácticas</b> gastando <span class="hl">Confianza</span> (● 3 por turno). Llena el <span class="c-int">Interés</span> hasta 100 para ganar.</li>
        <li><b>Cuidado con la <span class="c-sus">Sospecha</span>.</b> Si llega a 100, te rechazan. Las mentiras y lo cursi la disparan.</li>
        <li><b>La paciencia se acaba.</b> Cada turno el NPC pierde paciencia e interés. Si llega a 0, se va.</li>
        <li><b>Lee a la gente.</b> Cada NPC tiene rasgos: algunos visibles y otros ocultos (?). Se descubren al activarlos o con <i>Lectura de Lily</i>.</li>
        <li><b>Combos.</b> <i>Suit Up!</i> (+50%) y <i>Wait for it...</i> (x2) potencian la siguiente táctica. <i>Have you met...?</i> mejora todo lo que viene después.</li>
        <li><b>LEGEN... wait for it... DARY!</b> Llena el medidor dorado y desata un movimiento legendario: +30 de interés y -20 de sospecha.</li>
        <li><b>Slap Bet.</b> Cada noche tiene una apuesta opcional. Gánala y te llevas una bofetada para el marcador.</li>
      </ol>
      <button class="btn primary" data-a="back">Entendido</button>
    </div>`, 'center');
  bind(el, { back });
}

export function showCredits(back: () => void) {
  const el = show(`
    <div class="panel howto">
      <h2>Aviso y créditos</h2>
      <p><b>MacLaren's Puzzle</b> es un <b>fan game no oficial</b> creado como proyecto universitario, sin ánimo de lucro y sin intención de venderse.</p>
      <p>Los personajes, nombres y referencias de <i>How I Met Your Mother</i> pertenecen a sus propietarios (20th Television / Disney). Este proyecto no está afiliado, patrocinado ni aprobado por ellos.</p>
      <p>Todos los modelos 3D, animaciones, sonidos y textos son originales y se generan por código. No se usan imágenes, audio, música ni el parecido de ningún actor.</p>
      <p class="muted">Hecho con Three.js · Datos de juego compartidos con la versión de Unreal Engine.</p>
      <button class="btn primary" data-a="back">Volver</button>
    </div>`, 'center');
  bind(el, { back });
}

// ---------------------------------------------------------------- Niveles

export function showLevels(save: SaveData, h: { pick: (l: Level) => void; back: () => void; reset: () => void }) {
  const ids = data.levels.map((l) => l.id);
  const items = data.levels.map((l, i) => {
    const rec = save.levels[l.id];
    const open = isUnlocked(save, ids, i);
    const npc = data.npcs[l.npc];
    const stars = [1, 2, 3].map((s) => `<span class="${(rec?.stars ?? 0) >= s ? 'on' : ''}">★</span>`).join('');
    return `
      <button class="level ${open ? '' : 'locked'}" data-level="${l.id}" ${open ? '' : 'disabled'}>
        <div class="level-num">${i + 1}</div>
        ${portrait(l.npc, 'small')}
        <div class="level-info">
          <div class="level-title">${esc(l.title)}</div>
          <div class="level-npc">${esc(npc.name)} · ${esc(npc.role)}</div>
        </div>
        <div class="level-side">
          <div class="stars">${stars}</div>
          ${rec?.bet ? '<div class="slap" title="Apuesta ganada">✋ Apuesta</div>' : ''}
          ${open ? '' : '<div class="lock">🔒</div>'}
        </div>
      </button>`;
  }).join('');
  const el = show(`
    <div class="panel levels">
      <header>
        <h2>Noches en MacLaren's</h2>
        <div class="stats">
          <span title="Apuestas ganadas">✋ ${save.slaps} bofetadas</span>
          <span title="Puntos acumulados">★ ${save.legendaryPoints.toLocaleString('es')} pts Legendary</span>
        </div>
      </header>
      <div class="level-list">${items}</div>
      <footer><button class="btn ghost" data-a="back">← Menú</button><button class="btn ghost small" data-a="reset">Borrar progreso</button></footer>
    </div>`, 'left');
  el.querySelectorAll<HTMLButtonElement>('[data-level]').forEach((b) =>
    b.addEventListener('click', () => h.pick(data.levels.find((l) => l.id === b.dataset.level)!)));
  bind(el, { back: h.back, reset: h.reset });
}

// ---------------------------------------------------------------- Equipo

export function showTeam(level: Level, h: { start: (lead: CrewId, wing: CrewId) => void; back: () => void }) {
  const npc = data.npcs[level.npc];
  let picks: CrewId[] = level.fixedTeam ? [level.fixedTeam.lead, level.fixedTeam.wingman] : [];
  const traitChips = [
    ...npc.traits.map((t) => `<span class="chip" title="${esc(data.traits[t].desc)}">${esc(data.traits[t].name)}</span>`),
    ...npc.hidden.map(() => `<span class="chip hidden-trait" title="Rasgo oculto">?</span>`),
  ].join('');

  const el = show(`
    <div class="panel team">
      <section class="target">
        ${portrait(level.npc, 'large')}
        <div>
          <div class="eyebrow">Objetivo de la noche</div>
          <h2>${esc(npc.name)}</h2>
          <div class="role">${esc(npc.role)}</div>
          <p class="bio">${esc(npc.bio)}</p>
          <div class="chips">${traitChips}</div>
          <div class="mission"><b>🎯 ${esc(level.objective)}</b><span>✋ Apuesta: ${esc(level.bet.text)}</span></div>
        </div>
      </section>
      <section>
        <div class="eyebrow">${level.fixedTeam ? 'Tu equipo para esta noche' : 'Elige líder y wingman (en ese orden)'}</div>
        <div class="crew-grid">
          ${CREW_IDS.filter((id) => level.crew.includes(id)).map((id) => crewCard(id)).join('')}
        </div>
      </section>
      <footer>
        <button class="btn ghost" data-a="back">← Noches</button>
        <button class="btn primary" data-a="start" disabled>¡A por ello!</button>
      </footer>
    </div>`, 'left wide');

  const refresh = () => {
    el.querySelectorAll<HTMLElement>('.crew-card').forEach((c) => {
      const idx = picks.indexOf(c.dataset.crew as CrewId);
      c.classList.toggle('picked', idx >= 0);
      $('.badge', c).textContent = idx === 0 ? 'Líder' : idx === 1 ? 'Wingman' : '';
    });
    $<HTMLButtonElement>('[data-a="start"]', el).disabled = picks.length !== 2;
  };
  if (!level.fixedTeam) {
    el.querySelectorAll<HTMLElement>('.crew-card').forEach((c) => c.addEventListener('click', () => {
      const id = c.dataset.crew as CrewId;
      if (picks.includes(id)) picks = picks.filter((p) => p !== id);
      else if (picks.length < 2) picks.push(id);
      else picks = [picks[0], id];
      refresh();
    }));
  }
  refresh();
  bind(el, { back: h.back, start: () => h.start(picks[0], picks[1]) });
}

function crewCard(id: CrewId) {
  const c = data.crew[id];
  const cards = Object.values(data.tactics).filter((t) => t.owner === id).map((t) => t.name.replace('{other}', '…'));
  return `
    <button class="crew-card" data-crew="${id}" style="--owner:${c.color}">
      <span class="badge"></span>
      ${portrait(id)}
      <div class="crew-name">${esc(c.name)}</div>
      <div class="crew-role">${esc(c.role ?? '')}</div>
      <ul>${cards.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
    </button>`;
}

// ---------------------------------------------------------------- Narración

export function showNarration(level: Level, onContinue: () => void) {
  const tips = level.tutorial ? `
    <ul class="tips">
      <li>Pulsa una <b>carta</b> para usar esa táctica. Cuesta <b>●</b> Confianza.</li>
      <li>Llena el <span class="c-int">Interés</span> hasta 100 sin que la <span class="c-sus">Sospecha</span> llegue a 100.</li>
      <li>Cuando no te quede Confianza, pulsa <b>Terminar turno</b>.</li>
    </ul>` : '';
  const el = show(`
    <div class="narration">
      <div class="narr-label">Futuro Ted</div>
      <p>«${esc(level.narration)}»</p>
      ${tips}
      <button class="btn primary" data-a="go">Continuar</button>
    </div>`, 'center dim');
  bind(el, { go: onContinue });
}

// ---------------------------------------------------------------- HUD de conversación

export interface HudHandlers {
  play: (i: number) => void;
  endTurn: () => void;
  legendary: () => void;
  quit: () => void;
}

export function mountHud(level: Level, h: HudHandlers) {
  const hud = $('#hud');
  const npc = data.npcs[level.npc];
  hud.innerHTML = `
    <div class="npc-panel">
      ${portrait(level.npc)}
      <div class="npc-body">
        <div class="npc-name">${esc(npc.name)}</div>
        <div class="npc-role">${esc(npc.role)}</div>
        <div class="meter int"><label>Interés</label><div class="track"><div class="fill"></div><div class="ghost"></div></div><span class="val"></span></div>
        <div class="meter sus"><label>Sospecha</label><div class="track"><div class="fill"></div></div><span class="val"></span></div>
        <div class="patience"><label>Paciencia</label><span class="glasses"></span></div>
        <div class="chips traits"></div>
      </div>
    </div>
    <div class="side-panel">
      <div class="objective"><div class="eyebrow">Noche ${data.levels.indexOf(level) + 1}</div><b>${esc(level.objective)}</b><span>✋ ${esc(level.bet.text)}</span></div>
      <div class="legendary">
        <div class="leg-label">LEGEN<span>…wait for it…</span>DARY</div>
        <div class="leg-track"><div class="leg-fill"></div></div>
        <button class="btn gold" data-a="legendary" disabled>¡Legendary!</button>
      </div>
      <button class="btn ghost small" data-a="quit">Abandonar</button>
    </div>
    <div class="bottom">
      <div class="energy"><div class="pips"></div><div class="turn"></div><div class="buffs"></div></div>
      <div class="hand"></div>
      <div class="end-col">
        <button class="btn primary" data-a="endTurn">Terminar turno</button>
        <div class="deck-info"></div>
      </div>
    </div>`;
  hud.hidden = false;
  bind(hud, { endTurn: h.endTurn, legendary: h.legendary, quit: h.quit });
  $('.hand', hud).addEventListener('click', (e) => {
    const card = (e.target as HTMLElement).closest<HTMLElement>('.card');
    if (card && !card.classList.contains('disabled')) h.play(Number(card.dataset.i));
  });
}

export function unmountHud() {
  const hud = $('#hud');
  hud.hidden = true;
  hud.innerHTML = '';
}

export function renderHud(s: ConversationState, busy: boolean) {
  const hud = $('#hud');
  if (hud.hidden) return;
  $('.meter.int .fill', hud).style.width = `${s.interest}%`;
  $('.meter.int .val', hud).textContent = `${s.interest}/100`;
  $('.meter.sus .fill', hud).style.width = `${s.suspicion}%`;
  $('.meter.sus .val', hud).textContent = `${s.suspicion}/100`;
  $('.meter.sus', hud).classList.toggle('danger', s.suspicion >= 70);
  $('.glasses', hud).innerHTML = Array.from({ length: Math.max(0, s.patience) }, () => '<i>🍺</i>').join('') || '<em>¡se va!</em>';
  $('.patience', hud).classList.toggle('danger', s.patience <= 1);

  $('.traits', hud).innerHTML = [
    ...s.revealed.map((t) => `<span class="chip" title="${esc(data.traits[t].desc)}">${esc(data.traits[t].name)}</span>`),
    ...s.hidden.map(() => '<span class="chip hidden-trait" title="Rasgo oculto: actívalo o usa Lectura de Lily">?</span>'),
  ].join('');

  $('.leg-fill', hud).style.width = `${(s.legendary / LEGENDARY_MAX) * 100}%`;
  const legBtn = $<HTMLButtonElement>('[data-a="legendary"]', hud);
  legBtn.disabled = busy || s.status !== 'playing' || s.legendary < LEGENDARY_MAX;
  $('.legendary', hud).classList.toggle('full', s.legendary >= LEGENDARY_MAX);

  $('.pips', hud).innerHTML = Array.from({ length: MAX_ENERGY }, (_, i) => `<i class="${i < s.energy ? 'on' : ''}"></i>`).join('') + '<span>Confianza</span>';
  $('.turn', hud).textContent = `Turno ${s.turn}`;
  const buffs: string[] = [];
  if (s.nextMult > 1) buffs.push(`<span class="buff">Siguiente ×${+s.nextMult.toFixed(2)}</span>`);
  if (s.introduced) buffs.push('<span class="buff intro">Presentados +20%</span>');
  $('.buffs', hud).innerHTML = buffs.join('');
  $('.deck-info', hud).textContent = `Mazo ${s.drawPile.length} · Descarte ${s.discard.length}`;
  $<HTMLButtonElement>('[data-a="endTurn"]', hud).disabled = busy || s.status !== 'playing';
  $('.end-col', hud).classList.toggle('nudge', !busy && s.status === 'playing' && !s.hand.some((_, i) => canPlay(data, s, i)));

  $('.hand', hud).innerHTML = s.hand.map((id, i) => {
    const t = data.tactics[id];
    const owner = data.crew[t.owner === 'any' ? s.lead : t.owner];
    const p = computeEffect(data, s, t, true);
    const playable = !busy && canPlay(data, s, i);
    const stats: string[] = [];
    if (p.interest) stats.push(`<span class="st-int">${p.interest > 0 ? '+' : ''}${p.interest} ♥</span>`);
    if (p.suspicion) stats.push(`<span class="st-sus ${p.suspicion < 0 ? 'good' : ''}">${p.suspicion > 0 ? '+' : ''}${p.suspicion} ⚠</span>`);
    if (t.patience) stats.push(`<span class="st-pat">+${t.patience} 🍺</span>`);
    if (t.legendary) stats.push(`<span class="st-leg">+${t.legendary} ★</span>`);
    return `
      <div class="card ${playable ? '' : 'disabled'}" data-i="${i}" style="--owner:${owner.color}; --i:${i}; --n:${s.hand.length}; --off:${Math.abs(i - (s.hand.length - 1) / 2)}" role="button" tabindex="0">
        <div class="card-top"><span class="cost">${'●'.repeat(t.cost) || '0'}</span><span class="owner">${esc(owner.name)}</span></div>
        <div class="card-name">${esc(fillText(t.name, data, s, t))}</div>
        <div class="card-desc">${esc(t.desc)}</div>
        <div class="card-stats">${stats.join('')}</div>
        <div class="card-tags">${t.tags.map((g) => `#${g}`).join(' ')}</div>
      </div>`;
  }).join('');
}

// ---------------------------------------------------------------- Efectos

let subTimer = 0;
export function subtitle(speaker: string, color: string, text: string, ms = 2600) {
  const el = $('#subtitle');
  el.innerHTML = `<b style="color:${color}">${esc(speaker)}</b><span>${esc(text)}</span>`;
  el.classList.add('show');
  window.clearTimeout(subTimer);
  subTimer = window.setTimeout(() => el.classList.remove('show'), ms);
}

export function floatText(x: number, y: number, text: string, cls: string, delay = 0) {
  const el = document.createElement('div');
  el.className = `float ${cls}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.animationDelay = `${delay}ms`;
  $('#fx').appendChild(el);
  setTimeout(() => el.remove(), 2200 + delay);
}

export function toast(html: string, cls = '', ms = 2600) {
  const el = document.createElement('div');
  el.className = `toast ${cls}`;
  el.innerHTML = html;
  $('#toasts').appendChild(el);
  setTimeout(() => el.classList.add('out'), ms);
  setTimeout(() => el.remove(), ms + 500);
}

export async function legendaryBanner() {
  const el = document.createElement('div');
  el.className = 'legendary-banner';
  el.innerHTML = '<span class="a">LEGEN…</span><span class="b">wait for it…</span><span class="c">…DARY!</span>';
  $('#fx').appendChild(el);
  await new Promise((r) => setTimeout(r, 3000));
  el.remove();
}

// ---------------------------------------------------------------- Resultado

export function showResult(opts: {
  won: boolean; npcName: string; npcLine: string; reason?: string; stars: number;
  bet: boolean; betText: string; firstBet: boolean; score: number; hasNext: boolean;
}, h: { retry: () => void; next: () => void; menu: () => void }) {
  $('#subtitle').classList.remove('show');
  const stars = [1, 2, 3].map((s, i) => `<span class="${opts.stars >= s ? 'on' : ''}" style="--d:${i * 180 + 300}ms">★</span>`).join('');
  const el = show(`
    <div class="panel result ${opts.won ? 'won' : 'lost'}">
      <div class="eyebrow">${opts.won ? 'Noche completada' : 'Rechazados'}</div>
      <h2>${opts.won ? (opts.stars === 3 ? '¡LEGENDARY!' : '¡Lo conseguiste!') : (opts.reason ?? 'No ha funcionado')}</h2>
      <blockquote><b>${esc(opts.npcName)}:</b> «${esc(opts.npcLine)}»</blockquote>
      ${opts.won ? `<div class="stars big">${stars}</div>
      <ul class="breakdown">
        <li>★ Victoria</li><li>★ Terminar con 2+ de paciencia</li><li>★ Terminar con menos de 40 de sospecha</li>
      </ul>` : ''}
      <div class="bet ${opts.bet ? 'won' : ''}">✋ ${esc(opts.betText)} — ${opts.bet ? (opts.firstBet ? '¡Apuesta ganada! +1 bofetada' : 'Apuesta ganada') : 'apuesta no cumplida'}</div>
      ${opts.won ? `<div class="score">${opts.score} pts Legendary</div>` : ''}
      <footer>
        <button class="btn ghost" data-a="menu">Noches</button>
        <button class="btn ${opts.won && opts.hasNext ? '' : 'primary'}" data-a="retry">Reintentar</button>
        ${opts.won && opts.hasNext ? '<button class="btn primary" data-a="next">Siguiente noche →</button>' : ''}
      </footer>
    </div>`, 'center dim');
  bind(el, h);
}

// ----------------------------------------------------------------

function bind(root: HTMLElement, handlers: Record<string, () => void>) {
  root.querySelectorAll<HTMLElement>('[data-a]').forEach((b) => {
    const fn = handlers[b.dataset.a!];
    if (fn) b.addEventListener('click', fn);
  });
}
