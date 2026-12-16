// Animaciones por fotogramas clave para los personajes de character.ts.
// Se exportan dentro de cada .glb, así que el juego (y Unreal/Blender) las ve
// como clips normales: idle, talk, laugh, crossArms...

import * as THREE from 'three';
import { HIPS_Y } from './character.ts';

type V3 = [number, number, number];
const NODES = [
  'hips', 'torso', 'head', 'armL', 'foreArmL', 'armR', 'foreArmR',
  'legL', 'shinL', 'legR', 'shinR', 'browL', 'browR',
] as const;
type NodeName = (typeof NODES)[number];
type Pose = Partial<Record<NodeName, V3>>;

interface Key {
  t: number;
  pose?: Pose;
  hipsY?: number;
  mouth?: number;
}

const REST: Record<NodeName, V3> = {
  hips: [0, 0, 0],
  torso: [0, 0, 0],
  head: [0, 0, 0],
  armL: [0, 0, 0.06],
  foreArmL: [-0.12, 0, 0],
  armR: [0, 0, -0.06],
  foreArmR: [-0.12, 0, 0],
  legL: [0, 0, 0],
  shinL: [0, 0, 0],
  legR: [0, 0, 0],
  shinR: [0, 0, 0],
  browL: [0, 0, 0],
  browR: [0, 0, 0],
};

const q = new THREE.Quaternion();
const e = new THREE.Euler();

/** Crea un clip: todo nodo no indicado en una clave vuelve a la pose de reposo. */
function clip(name: string, duration: number, keys: Key[]): THREE.AnimationClip {
  const times = keys.map((k) => k.t);
  const tracks: THREE.KeyframeTrack[] = [];
  for (const node of NODES) {
    const values: number[] = [];
    for (const k of keys) {
      const [x, y, z] = k.pose?.[node] ?? REST[node];
      q.setFromEuler(e.set(x, y, z));
      values.push(q.x, q.y, q.z, q.w);
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(`${node}.quaternion`, times, values));
  }
  tracks.push(new THREE.VectorKeyframeTrack('hips.position', times, keys.flatMap((k) => [0, k.hipsY ?? HIPS_Y, 0])));
  tracks.push(new THREE.VectorKeyframeTrack('mouth.scale', times, keys.flatMap((k) => [1, k.mouth ?? 1, 1])));
  return new THREE.AnimationClip(name, duration, tracks);
}

const SIT: Pose = {
  legL: [-1.57, 0, 0.06], shinL: [1.57, 0, 0],
  legR: [-1.57, 0, -0.06], shinR: [1.57, 0, 0],
  armL: [-0.35, 0, 0.08], foreArmL: [-1.1, 0, 0],
  armR: [-0.35, 0, -0.08], foreArmR: [-1.1, 0, 0],
};
const SIT_Y = 0.56;

const ANGRY: Pose = { browL: [0, 0, 0.3], browR: [0, 0, -0.3] };
const WORRIED: Pose = { browL: [0, 0, -0.25], browR: [0, 0, 0.25] };

/** Genera claves cada 'step' segundos usando una función. */
function sample(duration: number, step: number, f: (t: number, i: number) => Omit<Key, 't'>): Key[] {
  const keys: Key[] = [];
  const n = Math.round(duration / step);
  for (let i = 0; i <= n; i++) keys.push({ t: +(i * step).toFixed(4), ...f(i * step, i) });
  return keys;
}

export function buildClips(): THREE.AnimationClip[] {
  const clips: THREE.AnimationClip[] = [];

  clips.push(clip('idle', 4, sample(4, 0.5, (t) => {
    const s = Math.sin((t / 4) * Math.PI * 2);
    const c = Math.cos((t / 4) * Math.PI * 2);
    return {
      pose: {
        torso: [0.025 * s, 0.03 * c, 0],
        head: [0.03 * c, 0.12 * s, 0.02 * c],
        armL: [0.03 * s, 0, 0.07 + 0.015 * c],
        armR: [-0.03 * s, 0, -0.07 - 0.015 * c],
      },
    };
  })));

  clips.push(clip('talk', 2, sample(2, 0.2, (t, i) => {
    const s = Math.sin((t / 2) * Math.PI * 2);
    return {
      mouth: i % 2 === 0 ? 1 : 2.6 + (i % 3) * 0.4,
      pose: {
        torso: [0.02, 0.06 * s, 0],
        head: [0.05 * Math.sin(t * 7), 0.1 * s, 0],
        armR: [-0.45 - 0.2 * s, 0, -0.25],
        foreArmR: [-0.9 - 0.3 * s, 0.3, 0],
        armL: [-0.1, 0, 0.08],
      },
    };
  })));

  clips.push(clip('laugh', 1.6, sample(1.6, 0.1, (_t, i) => ({
    mouth: 3.2,
    pose: {
      torso: [-0.2 - (i % 2) * 0.07, 0, 0],
      head: [-0.3 - (i % 2) * 0.08, 0, 0],
      armL: [-0.25, 0, 0.3], foreArmL: [-1.3, 0, -0.4],
      armR: [-0.25, 0, -0.3], foreArmR: [-1.3, 0, 0.4],
    },
  }))));

  const crossed: Pose = {
    armL: [-0.5, 0, 0.12], foreArmL: [-0.2, 0, -1.45],
    armR: [-0.5, 0, -0.12], foreArmR: [-0.38, 0, 1.45],
    head: [0.05, 0, 0.08], ...ANGRY,
  };
  clips.push(clip('crossArms', 2, [
    { t: 0, pose: crossed },
    { t: 1, pose: { ...crossed, head: [0.05, 0.15, 0.06] } },
    { t: 2, pose: crossed },
  ]));

  clips.push(clip('nod', 1, [
    { t: 0 },
    { t: 0.25, pose: { head: [0.28, 0, 0] }, mouth: 1.4 },
    { t: 0.5, pose: { head: [0, 0, 0] } },
    { t: 0.75, pose: { head: [0.24, 0, 0] }, mouth: 1.4 },
    { t: 1 },
  ]));

  const highUp: Pose = { armR: [-2.85, 0, -0.35], foreArmR: [-0.15, 0, 0], torso: [0, -0.18, 0], head: [-0.15, 0, 0] };
  clips.push(clip('highFive', 1.2, [
    { t: 0 },
    { t: 0.35, pose: highUp, mouth: 2.5 },
    { t: 0.8, pose: { ...highUp, armR: [-2.6, 0, -0.35] }, mouth: 2.5 },
    { t: 1.2 },
  ]));

  const collar: Pose = {
    armL: [-0.45, 0, 0.3], foreArmL: [-2.3, 0, -0.55],
    armR: [-0.45, 0, -0.3], foreArmR: [-2.3, 0, 0.55],
    head: [-0.12, 0, 0], torso: [-0.05, 0, 0],
  };
  clips.push(clip('suitUp', 1.6, [
    { t: 0 },
    { t: 0.4, pose: collar },
    { t: 0.6, pose: { ...collar, armL: [-0.55, 0, 0.3], armR: [-0.55, 0, -0.3] } },
    { t: 0.8, pose: collar },
    { t: 1.1, pose: { ...collar, head: [-0.2, 0.2, 0] }, mouth: 2 },
    { t: 1.6 },
  ]));

  const sip: Pose = { armR: [-0.55, 0, -0.15], foreArmR: [-2.05, 0.3, 0.2] };
  clips.push(clip('drink', 2, [
    { t: 0 },
    { t: 0.6, pose: sip },
    { t: 1.0, pose: { ...sip, head: [-0.3, 0, 0], armR: [-0.75, 0, -0.15] } },
    { t: 1.4, pose: sip },
    { t: 2 },
  ]));

  clips.push(clip('sing', 2, sample(2, 0.25, (t, i) => {
    const s = Math.sin((t / 2) * Math.PI * 2);
    return {
      mouth: i % 2 === 0 ? 3.4 : 2.2,
      pose: {
        armL: [-0.7, 0, 0.95 + 0.1 * s], foreArmL: [-0.45, 0, 0],
        armR: [-0.7, 0, -0.95 - 0.1 * s], foreArmR: [-0.45, 0, 0],
        head: [-0.2, 0, 0.1 * s], torso: [-0.05, 0, 0.07 * s],
      },
    };
  })));

  const chin: Pose = {
    armR: [-0.55, 0, -0.1], foreArmR: [-2.35, 0, 0.35],
    armL: [-0.35, 0, 0.1], foreArmL: [-1.3, 0, -0.9],
    head: [0.08, 0, 0.12], browL: [0, 0, -0.2],
  };
  clips.push(clip('think', 1.6, [
    { t: 0, pose: chin },
    { t: 0.8, pose: { ...chin, head: [0.05, 0.12, 0.14] } },
    { t: 1.6, pose: chin },
  ]));

  const palm: Pose = { armR: [-1.0, 0, 0.1], foreArmR: [-1.95, 0, 0.5], head: [0.35, 0, 0], torso: [0.1, 0, 0], ...WORRIED };
  clips.push(clip('facepalm', 1.4, [
    { t: 0 },
    { t: 0.35, pose: palm },
    { t: 1.0, pose: { ...palm, head: [0.4, 0.1, 0] } },
    { t: 1.4 },
  ]));

  clips.push(clip('sit', 4, sample(4, 1, (t) => ({
    hipsY: SIT_Y,
    pose: { ...SIT, head: [0, 0.15 * Math.sin((t / 4) * Math.PI * 2), 0], torso: [-0.05, 0, 0] },
  }))));

  clips.push(clip('sitTalk', 2, sample(2, 0.2, (t, i) => ({
    hipsY: SIT_Y,
    mouth: i % 2 === 0 ? 1 : 2.6,
    pose: {
      ...SIT,
      torso: [-0.02, 0.05 * Math.sin(t * 3), 0],
      head: [0, 0.12 * Math.sin(t * 2), 0],
      armR: [-0.6, 0, -0.2], foreArmR: [-1.2 - 0.25 * Math.sin(t * 6), 0.3, 0],
    },
  }))));

  const cheer: Pose = {
    armL: [-2.8, 0, 0.35], foreArmL: [-0.2, 0, 0],
    armR: [-2.8, 0, -0.35], foreArmR: [-0.2, 0, 0],
    head: [-0.25, 0, 0],
  };
  clips.push(clip('cheer', 1.6, [
    { t: 0 },
    { t: 0.3, pose: cheer, mouth: 3 },
    { t: 0.55, pose: { ...cheer, armL: [-2.5, 0, 0.5], armR: [-2.5, 0, -0.5] }, mouth: 2.4, hipsY: HIPS_Y + 0.06 },
    { t: 0.8, pose: cheer, mouth: 3 },
    { t: 1.1, pose: { ...cheer, armL: [-2.5, 0, 0.5], armR: [-2.5, 0, -0.5] }, mouth: 2.4, hipsY: HIPS_Y + 0.06 },
    { t: 1.6 },
  ]));

  const sad: Pose = { head: [0.4, 0, 0], torso: [0.15, 0, 0], armL: [0.05, 0, 0.03], armR: [0.05, 0, -0.03], ...WORRIED };
  clips.push(clip('sad', 2, [
    { t: 0, pose: sad },
    { t: 1, pose: { ...sad, head: [0.45, 0.12, 0] } },
    { t: 2, pose: sad },
  ]));

  return clips;
}
