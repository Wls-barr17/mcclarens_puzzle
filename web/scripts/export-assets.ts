// Genera los assets 3D iniciales (.glb) a partir de /design-data/characters.json.
//   npm run assets
// Salida: web/public/assets/  (el juego los carga; Blender y Unreal los importan)

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { buildCharacter } from '../src/assets/character.ts';
import { buildClips } from '../src/assets/animations.ts';
import { buildBar } from '../src/assets/bar.ts';
import type { CharacterLook } from '../src/game/types.ts';

// GLTFExporter usa FileReader (API de navegador) para empaquetar el binario.
class NodeFileReader {
  result: ArrayBuffer | string | null = null;
  onload: ((e: unknown) => void) | null = null;
  onloadend: ((e: unknown) => void) | null = null;
  private done() {
    this.onload?.({ target: this });
    this.onloadend?.({ target: this });
  }
  readAsArrayBuffer(blob: Blob) {
    blob.arrayBuffer().then((b) => { this.result = b; this.done(); });
  }
  readAsDataURL(blob: Blob) {
    blob.arrayBuffer().then((b) => {
      this.result = `data:${blob.type || 'application/octet-stream'};base64,${Buffer.from(b).toString('base64')}`;
      this.done();
    });
  }
}
(globalThis as unknown as { FileReader: unknown }).FileReader = NodeFileReader;

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const OUT = here('../public/assets/');
mkdirSync(OUT + 'characters', { recursive: true });

const characters = JSON.parse(readFileSync(here('../../design-data/characters.json'), 'utf8')) as Record<
  'crew' | 'npcs' | 'patrons', Record<string, CharacterLook>
>;

const exporter = new GLTFExporter();

async function save(object: THREE.Object3D, file: string, animations: THREE.AnimationClip[] = []) {
  const scene = new THREE.Scene();
  scene.add(object);
  const glb = (await exporter.parseAsync(scene, { binary: true, animations })) as ArrayBuffer;
  writeFileSync(OUT + file, Buffer.from(glb));
  console.log(`  ✓ ${file.padEnd(32)} ${(glb.byteLength / 1024).toFixed(0)} KB`);
}

console.log('Generando assets en web/public/assets/');
const clips = buildClips();
const manifest: { characters: string[]; clips: string[] } = { characters: [], clips: clips.map((c) => c.name) };

for (const group of ['crew', 'npcs', 'patrons'] as const) {
  for (const [id, look] of Object.entries(characters[group])) {
    await save(buildCharacter(id, look), `characters/${id}.glb`, clips);
    manifest.characters.push(id);
  }
}
await save(buildBar(), 'maclarens_bar.glb');
writeFileSync(OUT + 'manifest.json', JSON.stringify(manifest, null, 2));
console.log(`Listo: ${manifest.characters.length} personajes, ${clips.length} animaciones cada uno, 1 escenario.`);
