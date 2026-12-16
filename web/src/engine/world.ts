import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Actor } from './actor.ts';
import { decorate } from './decor.ts';

export type View = 'hub' | 'bar' | 'counter';

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(45, 1, 0.05, 60);
  readonly actors = new Map<string, Actor>();
  private markers = new Map<string, THREE.Object3D>();
  private clock = new THREE.Clock();
  private look = new THREE.Vector3();
  private tween?: { fromP: THREE.Vector3; toP: THREE.Vector3; fromL: THREE.Vector3; toL: THREE.Vector3; t: number; dur: number };
  private orbit = false;
  private orbitAngle = 0.6;
  private loader = new GLTFLoader();
  onFrame?: (dt: number) => void;

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.appendChild(this.renderer.domElement);
    this.scene.background = new THREE.Color('#120a07');
    this.scene.fog = new THREE.Fog('#120a07', 9, 22);
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    // En pantallas estrechas abrimos el campo de visión para que quepa la escena.
    this.camera.fov = w / h < 1 ? 62 : 45;
    this.camera.updateProjectionMatrix();
  }

  async load(characterIds: string[], onProgress: (p: number) => void) {
    const total = characterIds.length + 1;
    let done = 0;
    const tick = () => onProgress(++done / total);
    const barP = this.loader.loadAsync('assets/maclarens_bar.glb').then((g) => { tick(); return g; });
    const charP = characterIds.map((id) =>
      this.loader.loadAsync(`assets/characters/${id}.glb`).then((g) => { tick(); return [id, g] as const; }));
    const [bar, ...chars] = await Promise.all([barP, ...charP]);

    bar.scene.traverse((o) => {
      if (o.parent?.name === 'markers') this.markers.set(o.name, o);
      if ((o as THREE.Mesh).isMesh) {
        o.receiveShadow = true;
        o.castShadow = !o.name.startsWith('wall') && !o.name.startsWith('floor') && !o.name.startsWith('ceiling') && !o.name.startsWith('beam');
      }
    });
    this.scene.add(bar.scene);
    decorate(bar.scene);
    this.addLights();

    for (const [id, gltf] of chars) {
      const actor = new Actor(id, gltf.scene, gltf.animations);
      this.actors.set(id, actor);
      this.scene.add(actor.root);
    }
  }

  private addLights() {
    this.scene.add(new THREE.HemisphereLight('#ffd7a3', '#2a140a', 0.9));
    this.scene.add(new THREE.AmbientLight('#ffb98a', 0.25));
    for (const [name, m] of this.markers) {
      if (!name.startsWith('lamp_')) continue;
      const l = new THREE.PointLight('#ffb15e', 7, 7, 1.6);
      m.getWorldPosition(l.position);
      this.scene.add(l);
    }
    const key = new THREE.DirectionalLight('#ffd2a0', 1.1);
    key.position.set(2, 6, 3);
    key.target.position.set(-1, 0, -1);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -8;
    key.shadow.camera.right = 8;
    key.shadow.camera.top = 7;
    key.shadow.camera.bottom = -7;
    key.shadow.bias = -0.0008;
    key.shadow.normalBias = 0.02;
    this.scene.add(key, key.target);
    // Luz de relleno fría desde las ventanas
    const fill = new THREE.DirectionalLight('#8fa6d8', 0.35);
    fill.position.set(4, 3, 6);
    this.scene.add(fill);
  }

  marker(name: string): THREE.Object3D {
    const m = this.markers.get(name);
    if (!m) throw new Error(`Marcador desconocido: ${name}`);
    return m;
  }

  hasMarker(name: string) {
    return this.markers.has(name);
  }

  actor(id: string): Actor {
    const a = this.actors.get(id);
    if (!a) throw new Error(`Personaje no cargado: ${id}`);
    return a;
  }

  setView(view: View, duration = 1.6) {
    this.orbit = false;
    const toP = this.marker(`cam_${view}`).getWorldPosition(new THREE.Vector3());
    const toL = this.marker(`look_${view}`).getWorldPosition(new THREE.Vector3());
    if (duration <= 0) {
      this.camera.position.copy(toP);
      this.look.copy(toL);
      this.tween = undefined;
      return;
    }
    this.tween = { fromP: this.camera.position.clone(), toP, fromL: this.look.clone(), toL, t: 0, dur: duration };
  }

  startOrbit() {
    this.tween = undefined;
    this.orbit = true;
  }

  screenPos(p: THREE.Vector3) {
    const v = p.clone().project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight };
  }

  /** Retrato PNG de la cabeza de un personaje, para la interfaz. */
  portraits(ids: string[], size = 192): Record<string, string> {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(size, size);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#fff1dc', '#3a2418', 2.2));
    const keyL = new THREE.DirectionalLight('#ffffff', 1.6);
    keyL.position.set(1, 2, 3);
    scene.add(keyL);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 10);
    const out: Record<string, string> = {};
    for (const id of ids) {
      const src = this.actors.get(id);
      if (!src) continue;
      const clone = src.root.clone(true);
      clone.position.set(0, 0, 0);
      clone.rotation.set(0, 0, 0);
      scene.add(clone);
      clone.updateMatrixWorld(true);
      const head = clone.getObjectByName('head')!.getWorldPosition(new THREE.Vector3());
      head.y += 0.12 * clone.scale.y;
      cam.position.set(head.x + 0.18, head.y + 0.02, head.z + 0.95);
      cam.lookAt(head.x, head.y - 0.04, head.z);
      r.render(scene, cam);
      out[id] = r.domElement.toDataURL('image/png');
      scene.remove(clone);
    }
    r.dispose();
    return out;
  }

  start() {
    const loop = () => {
      const dt = Math.min(this.clock.getDelta(), 0.1);
      for (const a of this.actors.values()) a.update(dt);
      this.updateCamera(dt);
      this.onFrame?.(dt);
      this.renderer.render(this.scene, this.camera);
    };
    this.renderer.setAnimationLoop(loop);
  }

  private updateCamera(dt: number) {
    if (this.orbit) {
      this.orbitAngle += dt * 0.06;
      const c = this.marker('cam_title_center').position;
      this.camera.position.set(c.x + Math.cos(this.orbitAngle) * 4.4, 2.25 + Math.sin(this.orbitAngle * 0.7) * 0.25, c.z + Math.sin(this.orbitAngle) * 3.2);
      this.look.set(c.x - Math.cos(this.orbitAngle) * 1.5, 1.2, c.z - Math.sin(this.orbitAngle) * 1.2);
    } else if (this.tween) {
      const tw = this.tween;
      tw.t = Math.min(1, tw.t + dt / tw.dur);
      const k = ease(tw.t);
      this.camera.position.lerpVectors(tw.fromP, tw.toP, k);
      this.look.lerpVectors(tw.fromL, tw.toL, k);
      if (tw.t >= 1) this.tween = undefined;
    }
    this.camera.lookAt(this.look);
  }
}
