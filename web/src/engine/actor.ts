import * as THREE from 'three';
import type { AnimName } from '../game/types.ts';

const LOOPING: AnimName[] = ['idle', 'talk', 'sit', 'sitTalk', 'sing', 'crossArms', 'think', 'sad'];

/** Un personaje cargado desde .glb con su mezclador de animaciones. */
export class Actor {
  readonly id: string;
  readonly root: THREE.Object3D;
  readonly mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private current?: THREE.AnimationAction;
  private base: AnimName = 'idle';
  private timer = 0;
  private head: THREE.Object3D;

  constructor(id: string, root: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.id = id;
    this.root = root;
    this.mixer = new THREE.AnimationMixer(root);
    for (const c of clips) this.actions.set(c.name, this.mixer.clipAction(c));
    this.head = root.getObjectByName('head') ?? root;
    root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    this.mixer.addEventListener('finished', (e) => {
      if (e.action === this.current) this.play(this.base);
    });
    // Desfase aleatorio para que no respiren todos a la vez.
    this.play('idle');
    this.mixer.update(Math.random() * 4);
  }

  play(name: AnimName, fade = 0.3) {
    const next = this.actions.get(name);
    if (!next) return;
    window.clearTimeout(this.timer);
    if (next === this.current && LOOPING.includes(name)) return;
    const once = !LOOPING.includes(name);
    next.reset();
    next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = once;
    next.enabled = true;
    next.setEffectiveWeight(1);
    if (this.current && this.current !== next) next.crossFadeFrom(this.current, fade, false);
    next.play();
    this.current = next;
  }

  /** Reproduce una animación durante ms milisegundos y vuelve a la base. */
  playFor(name: AnimName, ms: number) {
    this.play(name);
    this.timer = window.setTimeout(() => this.play(this.base), ms);
  }

  setBase(name: AnimName) {
    this.base = name;
    this.play(name);
  }

  get baseAnim() {
    return this.base;
  }

  placeAt(marker: THREE.Object3D) {
    marker.getWorldPosition(this.root.position);
    this.root.rotation.set(0, marker.rotation.y, 0);
  }

  headWorld(target = new THREE.Vector3()) {
    return this.head.getWorldPosition(target).add(new THREE.Vector3(0, 0.25, 0));
  }

  update(dt: number) {
    if (this.root.visible) this.mixer.update(dt);
  }
}
