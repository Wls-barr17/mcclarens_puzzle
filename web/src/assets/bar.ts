// Generador procedural del interior del bar (inspirado en MacLaren's, no una copia).
// Incluye "marcadores" (nodos vacíos) con las posiciones de juego: dónde se colocan
// NPCs, compañeros, cámaras, asientos, lámparas y clientes. Así la distribución
// viaja dentro del .glb y el juego (o Unreal) la lee por nombre.

import * as THREE from 'three';

const W = 14; // ancho (x)
const D = 10; // fondo (z)
const CEIL = 3.4;

function mat(color: string, roughness = 0.8, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness, metalness: 0, ...extra });
}

const M = {
  floor: mat('#5a3a26', 0.7),
  wall: mat('#5b2a20', 0.9),
  wainscot: mat('#3a2216', 0.6),
  trim: mat('#2a170e', 0.5),
  ceiling: mat('#221510', 0.95),
  wood: mat('#4a2716', 0.55),
  woodTop: mat('#2c150c', 0.3),
  leather: mat('#8a1f1f', 0.55),
  brass: mat('#c9a24a', 0.3, { metalness: 0.85 }),
  metal: mat('#2b2b2e', 0.4, { metalness: 0.7 }),
  mirror: mat('#9aa7a6', 0.08, { metalness: 0.95 }),
  shade: mat('#2f5a3a', 0.5, { side: THREE.DoubleSide }),
  bulb: mat('#ffe2a8', 0.4, { emissive: new THREE.Color('#ffc870'), emissiveIntensity: 2.5 }),
  window: mat('#1b2a4a', 0.2, { emissive: new THREE.Color('#22355e'), emissiveIntensity: 0.6 }),
  frame: mat('#1e120b', 0.5),
};

const BOTTLE_COLORS = ['#7a4a1a', '#2f5a2a', '#c9d6d0', '#8a2a1a', '#d4a24a', '#3a2a5a', '#5a3a1a'];

function box(name: string, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.name = name;
  b.position.set(x, y, z);
  b.castShadow = true;
  b.receiveShadow = true;
  return b;
}

function cyl(name: string, rt: number, rb: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 16) {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  c.name = name;
  c.position.set(x, y, z);
  c.castShadow = true;
  c.receiveShadow = true;
  return c;
}

function marker(parent: THREE.Object3D, name: string, x: number, y: number, z: number, rotY = 0) {
  const o = new THREE.Object3D();
  o.name = name;
  o.position.set(x, y, z);
  o.rotation.y = rotY;
  parent.add(o);
  return o;
}

/** rotY para que un personaje (que mira a +z) mire en la dirección (dx, dz). */
const facing = (dx: number, dz: number) => Math.atan2(dx, dz);

export function buildBar(): THREE.Group {
  const bar = new THREE.Group();
  bar.name = 'MacLarens';
  const markers = new THREE.Group();
  markers.name = 'markers';
  bar.add(markers);

  // --- Sala ---
  bar.add(box('floor', W, 0.1, D, M.floor, 0, -0.05, 0));
  bar.add(box('ceiling', W, 0.1, D, M.ceiling, 0, CEIL + 0.05, 0));
  for (let i = -2; i <= 2; i++) bar.add(box(`beam_${i + 2}`, W, 0.16, 0.22, M.trim, 0, CEIL - 0.08, i * 2.2));
  const walls: [string, number, number, number, number, number][] = [
    ['wall_back', W, CEIL, 0.2, 0, -D / 2],
    ['wall_front', W, CEIL, 0.2, 0, D / 2],
  ];
  for (const [n, w, h, d, x, z] of walls) {
    bar.add(box(n, w, h, d, M.wall, x, h / 2, z));
    bar.add(box(n + '_wainscot', w, 1.1, d + 0.06, M.wainscot, x, 0.55, z));
    bar.add(box(n + '_rail', w, 0.06, d + 0.12, M.trim, x, 1.12, z));
  }
  for (const [n, x] of [['wall_left', -W / 2], ['wall_right', W / 2]] as const) {
    bar.add(box(n, 0.2, CEIL, D, M.wall, x, CEIL / 2, 0));
    bar.add(box(n + '_wainscot', 0.26, 1.1, D, M.wainscot, x, 0.55, 0));
    bar.add(box(n + '_rail', 0.32, 0.06, D, M.trim, x, 1.12, 0));
  }

  // --- Barra (pared izquierda) ---
  const barX = -5.0;
  bar.add(box('bar_base', 0.7, 1.05, 7.2, M.wood, barX, 0.525, -0.3));
  bar.add(box('bar_top', 0.98, 0.07, 7.4, M.woodTop, barX + 0.05, 1.09, -0.3));
  for (let i = 0; i < 6; i++) bar.add(box(`bar_panel_${i}`, 0.04, 0.65, 0.95, M.trim, barX + 0.36, 0.55, -3.3 + i * 1.2));
  const rail = cyl('bar_footrail', 0.025, 0.025, 7.0, M.brass, barX + 0.48, 0.2, -0.3, 10);
  rail.rotation.x = Math.PI / 2;
  bar.add(rail);
  for (let i = 0; i < 4; i++) {
    bar.add(cyl(`tap_${i}`, 0.018, 0.018, 0.28, M.brass, barX - 0.12, 1.26, -1.6 + i * 0.22, 8));
    bar.add(cyl(`tap_handle_${i}`, 0.022, 0.016, 0.12, mat(BOTTLE_COLORS[i]), barX - 0.12, 1.45, -1.6 + i * 0.22, 8));
  }

  // Mueble trasero, espejo y botellas
  const backX = -6.72;
  bar.add(box('backbar_cabinet', 0.5, 1.0, 6.6, M.wood, backX, 0.5, -0.3));
  bar.add(box('backbar_top', 0.56, 0.05, 6.7, M.woodTop, backX, 1.02, -0.3));
  bar.add(box('backbar_mirror', 0.04, 1.3, 5.6, M.mirror, -6.86, 1.85, -0.3));
  bar.add(box('backbar_frame', 0.06, 1.42, 5.72, M.frame, -6.88, 1.85, -0.3));
  const bottleGeo = new THREE.CylinderGeometry(0.04, 0.045, 0.24, 10);
  const neckGeo = new THREE.CylinderGeometry(0.014, 0.02, 0.1, 8);
  let b = 0;
  for (const [si, sy] of [1.4, 1.85, 2.3].entries()) {
    bar.add(box(`shelf_${si}`, 0.32, 0.03, 5.6, M.woodTop, -6.66, sy, -0.3));
    for (let z = -2.9; z < 2.3; z += 0.17 + ((b * 7) % 5) * 0.012) {
      const color = BOTTLE_COLORS[(b * 5 + si) % BOTTLE_COLORS.length];
      const bm = mat(color, 0.15, { transparent: true, opacity: 0.86 });
      const body = new THREE.Mesh(bottleGeo, bm);
      const h = 0.85 + ((b * 13) % 5) * 0.08;
      body.scale.y = h;
      body.position.set(-6.66, sy + 0.015 + 0.12 * h, z);
      body.name = `bottle_${b}`;
      const neck = new THREE.Mesh(neckGeo, bm);
      neck.position.set(-6.66, sy + 0.015 + 0.24 * h + 0.05, z);
      bar.add(body, neck);
      b++;
    }
  }

  // Taburetes (hueco libre junto a la zona de conversación)
  for (const [i, z] of [-3.2, -2.2, -1.2, 1.5, 2.5].entries()) {
    bar.add(cyl(`stool_seat_${i}`, 0.2, 0.19, 0.08, M.leather, -4.3, 0.76, z));
    bar.add(cyl(`stool_post_${i}`, 0.035, 0.035, 0.72, M.metal, -4.3, 0.37, z, 8));
    bar.add(cyl(`stool_base_${i}`, 0.18, 0.2, 0.03, M.metal, -4.3, 0.015, z));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 6, 16), M.brass);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(-4.3, 0.3, z);
    bar.add(ring);
  }

  // --- El reservado (esquina del fondo a la derecha) ---
  const tX = 4.2, tZ = -3.4;
  bar.add(box('booth_table', 1.5, 0.06, 0.85, M.woodTop, tX, 0.76, tZ));
  bar.add(cyl('booth_table_leg', 0.06, 0.06, 0.72, M.metal, tX, 0.37, tZ, 8));
  bar.add(box('booth_table_foot', 0.6, 0.04, 0.4, M.metal, tX, 0.02, tZ));
  // banco del fondo
  bar.add(box('booth_back_base', 2.3, 0.38, 0.62, M.wood, tX, 0.19, -4.45));
  bar.add(box('booth_back_seat', 2.3, 0.12, 0.62, M.leather, tX, 0.44, -4.45));
  bar.add(box('booth_back_rest', 2.3, 0.85, 0.16, M.leather, tX, 0.92, -4.82));
  // bancos laterales
  for (const [n, sx, rx] of [['left', 2.72, 2.4], ['right', 5.68, 6.0]] as const) {
    bar.add(box(`booth_${n}_base`, 0.62, 0.38, 1.5, M.wood, sx, 0.19, -3.55));
    bar.add(box(`booth_${n}_seat`, 0.62, 0.12, 1.5, M.leather, sx, 0.44, -3.55));
    bar.add(box(`booth_${n}_rest`, 0.16, 0.85, 1.5, M.leather, rx, 0.92, -3.55));
  }
  // vasos en la mesa
  const glass = mat('#e8d9a8', 0.1, { transparent: true, opacity: 0.7 });
  for (const [i, [gx, gz]] of [[-0.45, -0.2], [-0.1, 0.15], [0.3, -0.15], [0.55, 0.2], [0.05, -0.25]].entries()) {
    bar.add(cyl(`booth_glass_${i}`, 0.035, 0.03, 0.14, glass, tX + gx, 0.86, tZ + gz, 10));
  }

  // Asientos del grupo en el reservado
  marker(markers, 'seat_booth_0', 3.65, 0, -4.33, 0);
  marker(markers, 'seat_booth_1', 4.75, 0, -4.33, 0);
  marker(markers, 'seat_booth_2', 2.86, 0, -3.05, Math.PI / 2);
  marker(markers, 'seat_booth_3', 2.86, 0, -3.85, Math.PI / 2);
  marker(markers, 'seat_booth_4', 5.54, 0, -3.4, -Math.PI / 2);

  // --- Mesas de la sala ---
  const tables: [number, number][] = [[1.0, 1.6], [3.6, 1.4], [0.2, -2.4]];
  tables.forEach(([x, z], i) => {
    bar.add(cyl(`table_top_${i}`, 0.45, 0.45, 0.05, M.woodTop, x, 0.75, z, 20));
    bar.add(cyl(`table_leg_${i}`, 0.05, 0.05, 0.72, M.metal, x, 0.37, z, 8));
    bar.add(cyl(`table_foot_${i}`, 0.25, 0.28, 0.03, M.metal, x, 0.015, z, 16));
    for (const [j, s] of [1, -1].entries()) {
      const cz = z - 0.72 * s;
      bar.add(box(`chair_seat_${i}_${j}`, 0.44, 0.06, 0.42, M.wood, x, 0.46, cz));
      bar.add(box(`chair_back_${i}_${j}`, 0.44, 0.5, 0.05, M.wood, x, 0.74, cz - 0.21 * s));
      for (const [lx, lz] of [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.17], [0.18, 0.17]]) {
        bar.add(box(`chair_leg_${i}_${j}`, 0.04, 0.44, 0.04, M.wood, x + lx, 0.22, cz + lz));
      }
      marker(markers, `chair_${i}_${j}`, x, 0, cz + 0.05 * s, s === 1 ? 0 : Math.PI);
    }
  });

  // --- Lámparas colgantes ---
  const lamps: [number, number][] = [[-4.8, -2.4], [-4.8, 0.3], [-4.8, 2.6], [4.2, -3.4], [1.0, 1.6], [3.6, 1.4], [0.2, -2.4]];
  lamps.forEach(([x, z], i) => {
    bar.add(cyl(`lamp_cord_${i}`, 0.008, 0.008, 0.75, M.metal, x, CEIL - 0.38, z, 6));
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.26, 0.22, 18, 1, true), M.shade);
    shade.name = `lamp_shade_${i}`;
    shade.position.set(x, CEIL - 0.85, z);
    bar.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), M.bulb);
    bulb.position.set(x, CEIL - 0.92, z);
    bulb.name = `lamp_bulb_${i}`;
    bar.add(bulb);
    marker(markers, `lamp_${i}`, x, CEIL - 1.0, z);
  });

  // --- Cuadros, diana y ventanas ---
  const pics: [number, number, number, number, string][] = [
    [6.88, 1.9, -1.5, -Math.PI / 2, '#6b5a3a'], [6.88, 2.0, 0.6, -Math.PI / 2, '#3a4a5a'],
    [6.88, 1.8, 2.4, -Math.PI / 2, '#5a3a3a'], [2.0, 2.0, -4.88, 0, '#4a5a3a'],
    [4.2, 2.1, -4.88, 0, '#7a6a4a'], [-1.0, 1.9, -4.88, 0, '#3a3a5a'],
  ];
  pics.forEach(([x, y, z, ry, c], i) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    g.add(box(`picture_frame_${i}`, 0.62, 0.78, 0.05, M.frame, 0, 0, 0));
    g.add(box(`picture_${i}`, 0.5, 0.66, 0.02, mat(c, 0.9), 0, 0, 0.03));
    bar.add(g);
  });
  const dart = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.04, 24), mat('#1d1d1d', 0.9));
  dart.rotation.z = Math.PI / 2;
  dart.position.set(6.86, 1.7, 3.6);
  dart.name = 'dartboard';
  bar.add(dart);
  const bull = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.045, 24), mat('#7a1e1e', 0.8));
  bull.rotation.z = Math.PI / 2;
  bull.position.set(6.85, 1.7, 3.6);
  bar.add(bull);
  for (const [i, x] of [6.0, 1.2].entries()) {
    bar.add(box(`window_frame_${i}`, 1.3, 1.5, 0.1, M.frame, x, 1.95, 4.88));
    bar.add(box(`window_${i}`, 1.1, 1.3, 0.04, M.window, x, 1.95, 4.84));
  }
  bar.add(box('door', 1.1, 2.3, 0.08, M.wood, -2.6, 1.15, 4.86));
  bar.add(box('door_frame', 1.3, 2.45, 0.06, M.frame, -2.6, 1.22, 4.9));

  // Escalera de entrada (MacLaren's está en un sótano)
  for (let i = 0; i < 5; i++) bar.add(box(`stair_${i}`, 1.1, 0.18, 0.3, M.wood, -2.6, 0.09 + i * 0.18, 4.6 - i * 0.3 - 0.15));

  // --- Marcadores de juego ---
  // Conversación en la barra: NPC a la izquierda, equipo a la derecha, cámara de lado.
  marker(markers, 'spot_bar_npc', -3.65, 0, 0.0, facing(1, 0.25));
  marker(markers, 'spot_bar_lead', -2.45, 0, 0.3, facing(-1, -0.1));
  marker(markers, 'spot_bar_wing', -2.05, 0, -0.85, facing(-1, 0.5));
  marker(markers, 'cam_bar', -2.35, 1.7, 3.7);
  marker(markers, 'look_bar', -2.95, 1.05, -0.2);
  // Conversación con el barman (detrás de la barra)
  marker(markers, 'spot_counter_npc', -5.85, 0, 0.0, facing(1, 0.3));
  marker(markers, 'spot_counter_lead', -4.05, 0, 0.55, facing(-1, -0.2));
  marker(markers, 'spot_counter_wing', -3.25, 0, -0.15, facing(-1, 0.15));
  marker(markers, 'cam_counter', -4.0, 1.85, 3.8);
  marker(markers, 'look_counter', -4.9, 1.1, -0.2);
  // Vista del reservado y de título
  marker(markers, 'cam_hub', 3.3, 1.95, -0.2);
  marker(markers, 'look_hub', 3.3, 0.9, -3.6);
  marker(markers, 'cam_title_center', 0, 1.4, -0.5);
  // Clientes de pie en la barra
  marker(markers, 'patron_stand_0', -4.0, 0, -2.7, facing(-1, 0.2));
  marker(markers, 'patron_stand_1', -3.95, 0, -3.75, facing(-1, 0.3));

  return bar;
}
