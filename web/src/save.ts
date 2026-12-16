export interface LevelRecord {
  stars: number;
  bet: boolean;
  best: number;
}

export interface SaveData {
  levels: Record<string, LevelRecord>;
  slaps: number;
  legendaryPoints: number;
  seenHowTo: boolean;
}

const KEY = 'mlp-save-v1';

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { levels: {}, slaps: 0, legendaryPoints: 0, seenHowTo: false, ...JSON.parse(raw) };
  } catch {
    /* partida corrupta: empezamos de cero */
  }
  return { levels: {}, slaps: 0, legendaryPoints: 0, seenHowTo: false };
}

export function writeSave(s: SaveData) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

/** Registra un resultado y devuelve si la apuesta se ganó por primera vez. */
export function recordResult(s: SaveData, levelId: string, stars: number, bet: boolean, score: number) {
  const prev = s.levels[levelId] ?? { stars: 0, bet: false, best: 0 };
  const firstBet = bet && !prev.bet;
  s.levels[levelId] = { stars: Math.max(prev.stars, stars), bet: prev.bet || bet, best: Math.max(prev.best, score) };
  if (firstBet) s.slaps += 1;
  s.legendaryPoints += score;
  writeSave(s);
  return firstBet;
}

export function isUnlocked(s: SaveData, levelIds: string[], index: number) {
  return index === 0 || (s.levels[levelIds[index - 1]]?.stars ?? 0) > 0;
}
