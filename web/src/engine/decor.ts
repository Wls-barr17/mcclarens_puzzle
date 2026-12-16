// Detalles que solo existen en la versión web: texturas dibujadas en canvas
// y el letrero de neón. (El .glb del bar no lleva texturas para pesar poco.)

import * as THREE from 'three';

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat: [number, number]) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  return t;
}

function rand(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

const planks = () => canvasTex(512, 512, (g) => {
  const r = rand(7);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const l = 26 + r() * 10;
    g.fillStyle = `hsl(22, 42%, ${l}%)`;
    g.fillRect(0, (i * 512) / n, 512, 512 / n);
    for (let k = 0; k < 40; k++) {
      g.strokeStyle = `rgba(30,15,5,${0.05 + r() * 0.08})`;
      g.beginPath();
      const y = (i * 512) / n + r() * (512 / n);
      g.moveTo(0, y);
      g.bezierCurveTo(170, y + r() * 6 - 3, 340, y + r() * 6 - 3, 512, y);
      g.stroke();
    }
    g.fillStyle = 'rgba(15,6,2,0.7)';
    g.fillRect(0, (i * 512) / n, 512, 2);
    g.fillRect(((i * 137) % 512), (i * 512) / n, 2, 512 / n);
  }
}, [4, 3]);

const wallpaper = () => canvasTex(256, 256, (g) => {
  g.fillStyle = '#6a2f24';
  g.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 32) {
    g.fillStyle = 'rgba(40,10,5,0.35)';
    g.fillRect(x, 0, 12, 256);
    g.fillStyle = 'rgba(220,170,90,0.08)';
    g.fillRect(x + 14, 0, 2, 256);
  }
  g.fillStyle = 'rgba(220,170,90,0.12)';
  for (let y = 16; y < 256; y += 64) for (let x = 22; x < 256; x += 64) {
    g.beginPath();
    g.arc(x, y, 5, 0, Math.PI * 2);
    g.fill();
  }
}, [6, 2]);

function neonSign(text: string, sub: string) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 320;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(0,0,0,0)';
  g.fillRect(0, 0, c.width, c.height);
  g.textAlign = 'center';
  g.font = 'italic 700 150px Georgia, "Times New Roman", serif';
  g.shadowColor = '#ff7a3d';
  g.shadowBlur = 40;
  g.fillStyle = '#ffd9a0';
  for (let i = 0; i < 3; i++) g.fillText(text, 512, 175);
  g.font = '600 54px Georgia, serif';
  g.shadowColor = '#5fd4ff';
  g.fillStyle = '#d9f4ff';
  g.fillText(sub, 512, 270);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false });
  return new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.81), m);
}

export function decorate(bar: THREE.Object3D) {
  const floorTex = planks();
  const wallTex = wallpaper();
  bar.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (o.name === 'floor') {
      const m = (mesh.material as THREE.MeshStandardMaterial).clone();
      m.map = floorTex;
      m.color.set('#ffffff');
      mesh.material = m;
    } else if (/^wall_(back|front|left|right)$/.test(o.name)) {
      const m = (mesh.material as THREE.MeshStandardMaterial).clone();
      m.map = wallTex;
      m.color.set('#ffffff');
      mesh.material = m;
    }
  });

  const sign = neonSign("MacLaren's", 'PUB · EST. 1977');
  sign.position.set(-3.0, 2.55, -4.88);
  bar.add(sign);
  const glow = new THREE.PointLight('#ff8a4a', 3, 4, 2);
  glow.position.set(-3.0, 2.5, -4.4);
  bar.add(glow);
}
