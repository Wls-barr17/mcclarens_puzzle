// Generador procedural de personajes low-poly estilizados.
// Se ejecuta en Node (scripts/export-assets.ts) para crear los .glb iniciales.
// Cada personaje es una jerarquía de nodos con nombre (hips, torso, head, armL...)
// que las animaciones de animations.ts mueven por nombre.

import * as THREE from 'three';
import type { CharacterLook } from '../game/types.ts';

const SEG = 14;

function mat(color: string, roughness = 0.75, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness, metalness: 0, ...extra });
}

function mesh(geo: THREE.BufferGeometry, material: THREE.Material, name?: string) {
  const m = new THREE.Mesh(geo, material);
  if (name) m.name = name;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function group(name: string, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, y, z);
  return g;
}

function darker(hex: string, k = 0.8) {
  return '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
}

/** Altura de la cadera en reposo (antes de aplicar la escala de altura). */
export const HIPS_Y = 0.95;

export function buildCharacter(id: string, look: CharacterLook): THREE.Group {
  const H = look.height ?? 1;
  const B = look.build ?? 1;
  const skin = mat(look.skin, 0.65);
  const topM = mat(look.top.color, 0.8);
  const bottomM = mat(look.bottom, 0.85);
  const shoesM = mat(look.shoes, 0.45);
  const hairM = mat(look.hair.color, 0.9, { side: THREE.DoubleSide });
  const innerM = mat(look.top.inner ?? '#eeeeee', 0.8);
  const isDress = look.top.type === 'dress';

  const root = group(id);
  root.scale.setScalar(H);

  const hips = group('hips', 0, HIPS_Y, 0);
  root.add(hips);
  hips.add(mesh(new THREE.BoxGeometry(0.3 * B, 0.16, 0.19 * B), bottomM));

  // Piernas
  for (const side of [1, -1]) {
    const L = side === 1 ? 'L' : 'R';
    const leg = group('leg' + L, 0.09 * side * B, -0.02, 0);
    hips.add(leg);
    const thigh = mesh(new THREE.CylinderGeometry(0.078 * B, 0.066 * B, 0.45, SEG), bottomM);
    thigh.position.y = -0.225;
    leg.add(thigh);
    const shin = group('shin' + L, 0, -0.45, 0);
    leg.add(shin);
    const shinMesh = mesh(new THREE.CylinderGeometry(0.063 * B, 0.05 * B, 0.43, SEG), isDress ? skin : bottomM);
    shinMesh.position.y = -0.215;
    shin.add(shinMesh);
    const foot = mesh(new THREE.BoxGeometry(0.095 * B, 0.07, 0.21), shoesM);
    foot.position.set(0, -0.455, 0.04);
    shin.add(foot);
  }

  if (isDress) {
    const skirt = mesh(new THREE.CylinderGeometry(0.17 * B, 0.27 * B, 0.48, SEG, 1, true), mat(look.top.color, 0.8, { side: THREE.DoubleSide }));
    skirt.position.y = -0.2;
    hips.add(skirt);
  }

  // Torso
  const torso = group('torso', 0, 0.05, 0);
  hips.add(torso);
  const body = mesh(new THREE.CylinderGeometry(0.19 * B, 0.155 * B, 0.56, SEG), topM);
  body.scale.z = 0.62;
  body.position.y = 0.28;
  torso.add(body);
  const shoulders = mesh(new THREE.CapsuleGeometry(0.065, 0.3 * B, 4, 10), topM);
  shoulders.rotation.z = Math.PI / 2;
  shoulders.scale.z = 0.9;
  shoulders.position.y = 0.52;
  torso.add(shoulders);
  addOutfit(torso, look, B, innerM);

  const neck = mesh(new THREE.CylinderGeometry(0.05, 0.056, 0.1, 10), skin);
  neck.position.y = 0.6;
  torso.add(neck);

  // Cabeza
  const head = group('head', 0, 0.63, 0);
  torso.add(head);
  buildHead(head, look, skin, hairM);

  // Brazos
  for (const side of [1, -1]) {
    const L = side === 1 ? 'L' : 'R';
    const arm = group('arm' + L, 0.215 * B * side, 0.52, 0);
    arm.rotation.z = 0.06 * side;
    torso.add(arm);
    const sleeveM = isDress ? skin : topM;
    const upper = mesh(new THREE.CapsuleGeometry(0.052 * B, 0.2, 4, 10), sleeveM);
    upper.position.y = -0.15;
    arm.add(upper);
    const fore = group('foreArm' + L, 0, -0.3, 0);
    fore.rotation.x = -0.12;
    arm.add(fore);
    const foreMesh = mesh(new THREE.CapsuleGeometry(0.046 * B, 0.18, 4, 10), isDress ? skin : sleeveM);
    foreMesh.position.y = -0.12;
    fore.add(foreMesh);
    const hand = mesh(new THREE.SphereGeometry(0.052, 10, 8), skin);
    hand.scale.set(0.8, 1, 0.6);
    hand.position.y = -0.28;
    fore.add(hand);
  }

  return root;
}

function addOutfit(torso: THREE.Group, look: CharacterLook, B: number, innerM: THREE.Material) {
  const type = look.top.type;
  const front = (w: number, h: number, y: number, m: THREE.Material, z = 0.112, d = 0.012) => {
    const b = mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(0, y, z);
    b.rotation.x = -0.04;
    torso.add(b);
    return b;
  };
  if (type === 'suit' || type === 'jacket') {
    front(0.12 * B, 0.3, 0.4, innerM);
    // Solapas
    for (const s of [1, -1]) {
      const lapel = mesh(new THREE.BoxGeometry(0.045, 0.26, 0.014), mat(darker(look.top.color, 0.75)));
      lapel.position.set(0.055 * s * B, 0.4, 0.116);
      lapel.rotation.set(-0.04, 0, 0.25 * s);
      torso.add(lapel);
    }
    if (look.top.tie) front(0.036, 0.25, 0.37, mat(look.top.tie, 0.5), 0.122, 0.01);
  } else if (type === 'sweater') {
    const collar = mesh(new THREE.TorusGeometry(0.062, 0.02, 6, 14), innerM);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.565;
    torso.add(collar);
  } else if (type === 'dress') {
    const neckline = mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 14), mat(darker(look.top.color, 0.7)));
    neckline.rotation.x = Math.PI / 2;
    neckline.position.y = 0.56;
    torso.add(neckline);
  }
  // Cinturón
  const belt = mesh(new THREE.CylinderGeometry(0.158 * B, 0.158 * B, 0.04, SEG), mat(type === 'dress' ? darker(look.top.color, 0.6) : '#2a1d14', 0.5));
  belt.scale.z = 0.64;
  belt.position.y = 0.03;
  torso.add(belt);

  for (const acc of look.accessories) {
    if (acc === 'pocketSquare') {
      const sq = mesh(new THREE.BoxGeometry(0.05, 0.03, 0.01), mat('#f4f4f4', 0.6));
      sq.position.set(0.1 * B, 0.44, 0.11);
      torso.add(sq);
    } else if (acc === 'apron') {
      const apron = mesh(new THREE.BoxGeometry(0.3 * B, 0.62, 0.012), mat('#3a2418', 0.9));
      apron.position.set(0, 0.12, 0.112);
      torso.add(apron);
    } else if (acc === 'scarf') {
      const scarf = mesh(new THREE.TorusGeometry(0.075, 0.032, 8, 16), mat('#a33b3b', 0.95));
      scarf.rotation.x = Math.PI / 2;
      scarf.position.y = 0.57;
      torso.add(scarf);
      const tail = mesh(new THREE.BoxGeometry(0.06, 0.22, 0.02), mat('#a33b3b', 0.95));
      tail.position.set(0.05, 0.44, 0.12);
      torso.add(tail);
    }
  }
}

function buildHead(head: THREE.Group, look: CharacterLook, skin: THREE.Material, hairM: THREE.Material) {
  const skull = mesh(new THREE.SphereGeometry(0.12, 20, 16), skin);
  skull.scale.set(0.95, 1.06, 1);
  skull.position.y = 0.14;
  head.add(skull);
  for (const s of [1, -1]) {
    const ear = mesh(new THREE.SphereGeometry(0.03, 8, 6), skin);
    ear.scale.set(0.45, 0.85, 0.6);
    ear.position.set(0.114 * s, 0.13, 0);
    head.add(ear);
  }
  const nose = mesh(new THREE.SphereGeometry(0.022, 10, 8), mat(darker(look.skin, 0.92), 0.65));
  nose.scale.set(0.8, 1.05, 0.95);
  nose.position.set(0, 0.125, 0.118);
  head.add(nose);

  const white = mat('#f6f2ea', 0.3);
  const pupil = mat('#1a1410', 0.2);
  for (const s of [1, -1]) {
    const L = s === 1 ? 'L' : 'R';
    const eye = mesh(new THREE.SphereGeometry(0.022, 10, 8), white);
    eye.scale.set(1, 1.1, 0.5);
    eye.position.set(0.043 * s, 0.158, 0.104);
    head.add(eye);
    const p = mesh(new THREE.SphereGeometry(0.012, 8, 6), pupil);
    p.position.set(0.043 * s, 0.158, 0.114);
    head.add(p);
    const brow = group('brow' + L, 0.045 * s, 0.195, 0.112);
    head.add(brow);
    brow.add(mesh(new THREE.BoxGeometry(0.05, 0.012, 0.012), mat(darker(look.hair.color === '#000000' ? '#222' : look.hair.color, 0.8))));
  }
  const mouth = mesh(new THREE.BoxGeometry(0.05, 0.013, 0.012), mat('#7a3b36', 0.5), 'mouth');
  mouth.position.set(0, 0.083, 0.112);
  head.add(mouth);

  buildHair(head, look.hair.style, hairM);

  for (const acc of look.accessories) {
    if (acc === 'glasses') {
      const frame = mat('#1c1c1c', 0.3);
      for (const s of [1, -1]) {
        const ring = mesh(new THREE.TorusGeometry(0.027, 0.004, 6, 16), frame);
        ring.position.set(0.043 * s, 0.158, 0.122);
        head.add(ring);
      }
      const bridge = mesh(new THREE.BoxGeometry(0.03, 0.005, 0.005), frame);
      bridge.position.set(0, 0.162, 0.124);
      head.add(bridge);
    } else if (acc === 'earrings') {
      const gold = mat('#e0b84a', 0.25, { metalness: 0.9 });
      for (const s of [1, -1]) {
        const e = mesh(new THREE.SphereGeometry(0.01, 8, 6), gold);
        e.position.set(0.116 * s, 0.09, 0.005);
        head.add(e);
      }
    }
  }
}

function buildHair(head: THREE.Group, style: string, hairM: THREE.Material) {
  if (style === 'bald') return;
  const cap = (theta = Math.PI * 0.55, r = 0.128) => {
    const c = mesh(new THREE.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, theta), hairM);
    c.position.y = 0.145;
    c.rotation.x = -0.28;
    head.add(c);
    return c;
  };
  const add = (geo: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    const m = mesh(geo, hairM);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    head.add(m);
    return m;
  };
  switch (style) {
    case 'short':
      cap();
      break;
    case 'swept':
      cap();
      add(new THREE.BoxGeometry(0.17, 0.05, 0.1), 0.01, 0.255, 0.06, 0.35, 0, -0.18);
      break;
    case 'long':
      cap(Math.PI * 0.6);
      add(new THREE.BoxGeometry(0.235, 0.34, 0.06), 0, 0.04, -0.09);
      for (const s of [1, -1]) add(new THREE.BoxGeometry(0.04, 0.27, 0.13), 0.117 * s, 0.06, -0.01);
      break;
    case 'bob': {
      cap(Math.PI * 0.6);
      const shell = add(new THREE.CylinderGeometry(0.136, 0.15, 0.17, 18, 1, true, Math.PI * 0.32, Math.PI * 1.36), 0, 0.1, -0.005);
      shell.scale.z = 1.02;
      break;
    }
    case 'curly': {
      cap(Math.PI * 0.55, 0.13);
      const ball = new THREE.SphereGeometry(0.048, 10, 8);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const ring = i % 2 === 0 ? 0.105 : 0.08;
        add(ball, Math.cos(a) * ring, 0.22 + (i % 2) * 0.04, Math.sin(a) * ring - 0.02);
      }
      break;
    }
    case 'bun':
      cap(Math.PI * 0.6);
      add(new THREE.SphereGeometry(0.062, 12, 10), 0, 0.27, -0.08);
      break;
    case 'ponytail':
      cap(Math.PI * 0.6);
      add(new THREE.SphereGeometry(0.042, 10, 8), 0, 0.2, -0.125);
      add(new THREE.CylinderGeometry(0.036, 0.018, 0.24, 10), 0, 0.07, -0.15, 0.3);
      break;
    default:
      cap();
  }
}
