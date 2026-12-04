/**
 * One WebGL context for the whole app.
 *
 * A single renderer, scene, camera and environment are created once and the
 * canvas is re-parented into whichever <Stage> is currently on screen, so page
 * changes never pay for a new context. A page may hold several stages (the
 * landing page pairs a hero with a universe preview): every mounted stage
 * registers, and the one that occupies most of the viewport gets the canvas
 * while the others fall back to their CSS poster. Rendering is on demand: it
 * pauses when no stage is visible, the tab is hidden, or motion is reduced.
 * Quality adapts too: on a high-density screen that cannot hold ~30 fps the
 * render scale steps down towards 1x instead of dropping frames.
 */
import {
  DirectionalLight, HemisphereLight, NeutralToneMapping, PMREMGenerator, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildScene, disposeScene, type SceneKey, type StageScene } from './scenes';

const FOV = 32;
/** Scenes are framed a touch inside the viewport so nothing clips at the edges. */
const FIT = 1.08;
const RATIOS = [0, 0.05, 0.15, 0.3, 0.5, 0.7, 0.85, 1];

type Mounted = { key: SceneKey; accent: string; onReady: (() => void) | null; ratio: number; order: number };

class StageEngine {
  private renderer: WebGLRenderer | null = null;
  private failed = false;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FOV, 1, 0.1, 200);
  private key = new DirectionalLight('#ffffff', 2.3);
  private rim = new DirectionalLight('#ffffff', 1.9);
  private hemi = new HemisphereLight('#ffffff', '#a9b6cf', 0.75);
  private host: HTMLElement | null = null;
  private instance: StageScene | null = null;
  private sceneKey: SceneKey | null = null;
  private accent = '#2b6a90';
  private startedAt = performance.now();
  private frame = 0;
  private visible = true;
  private dirty = true;
  private lost = false;
  private reduced = false;
  private onReady: (() => void) | null = null;
  private pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  private themeObserver: MutationObserver | null = null;
  private mounts = new Map<HTMLElement, Mounted>();
  private observer: IntersectionObserver | null = null;
  private active: HTMLElement | null = null;
  private order = 0;
  private lastTick = 0;
  private slowFrames = 0;
  private scale = 1;

  constructor() {
    this.camera.position.set(0, 0, 8);
    this.key.position.set(3.5, 5, 6);
    this.rim.position.set(-5, 2.5, -4);
    this.scene.add(this.hemi, this.key, this.rim);
    this.reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener?.('change', (event) => {
      this.reduced = event.matches;
      this.dirty = true;
    });
    window.addEventListener('pointermove', (event) => {
      this.pointer.tx = (event.clientX / window.innerWidth) * 2 - 1;
      this.pointer.ty = (event.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
    document.addEventListener('visibilitychange', () => { this.dirty = true; });
  }

  get supported(): boolean {
    return this.ensure();
  }

  /** Create the context on first use. Returns false when WebGL is unavailable. */
  private ensure(): boolean {
    if (this.renderer) return true;
    if (this.failed) return false;
    try {
      const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      renderer.outputColorSpace = SRGBColorSpace;
      renderer.toneMapping = NeutralToneMapping;
      renderer.toneMappingExposure = 1.02;
      renderer.setClearColor(0x000000, 0);
      const canvas = renderer.domElement;
      canvas.className = 'stage-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); this.lost = true; });
      canvas.addEventListener('webglcontextrestored', () => {
        this.lost = false;
        this.applyEnvironment();
        this.dirty = true;
      });
      this.renderer = renderer;
      this.applyEnvironment();
      this.applyTheme();
      this.themeObserver = new MutationObserver(() => { this.applyTheme(); this.dirty = true; });
      this.themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-universe'] });
      return true;
    } catch {
      this.failed = true;
      this.renderer = null;
      return false;
    }
  }

  private applyEnvironment(): void {
    if (!this.renderer) return;
    const pmrem = new PMREMGenerator(this.renderer);
    const target = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment?.dispose();
    this.scene.environment = target.texture;
    pmrem.dispose();
  }

  private applyTheme(): void {
    const dark = document.documentElement.dataset.theme === 'dark';
    this.scene.environmentIntensity = dark ? 0.6 : 0.85;
    this.rim.intensity = dark ? 2.7 : 1.9;
    this.key.intensity = dark ? 2.0 : 2.3;
  }

  /** Register `host` to play `key`. Returns false without WebGL. */
  mount(host: HTMLElement, key: SceneKey, accent: string, onReady?: () => void): boolean {
    if (!this.ensure()) return false;
    // Optimistic until the observer reports: a stage that has just mounted is
    // assumed to be on screen, so the first paint is never a poster flash.
    this.mounts.set(host, { key, accent, onReady: onReady ?? null, ratio: 1, order: ++this.order });
    if (!this.observer) {
      this.observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          const mounted = this.mounts.get(entry.target as HTMLElement);
          if (mounted) mounted.ratio = entry.isIntersecting ? entry.intersectionRatio : 0;
        }
        this.elect();
      }, { threshold: RATIOS });
    }
    this.observer.observe(host);
    this.elect();
    return true;
  }

  unmount(host: HTMLElement): void {
    if (!this.mounts.has(host)) return;
    this.mounts.delete(host);
    this.observer?.unobserve(host);
    if (this.active !== host) return;
    // The canvas leaves with its host; hand the next visible stage its turn.
    this.active = null;
    this.host = null;
    this.onReady = null;
    this.renderer?.domElement.remove();
    this.elect();
  }

  /** Give the canvas to the stage that fills most of the viewport. */
  private elect(): void {
    let best: HTMLElement | null = null;
    let bestScore = 0;
    for (const [host, mounted] of this.mounts) {
      if (mounted.ratio <= 0) continue;
      const score = mounted.ratio + mounted.order * 1e-6;
      if (!best || score > bestScore) { best = host; bestScore = score; }
    }
    this.visible = Boolean(best);
    this.dirty = true;
    if (best === this.active) return;
    this.active = best;
    if (best) { this.attach(best); return; }
    // Nothing on screen: keep the canvas where it is and stop drawing.
    if (this.frame) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
  }

  private attach(host: HTMLElement): void {
    const mounted = this.mounts.get(host);
    if (!mounted || !this.renderer) return;
    this.host = host;
    this.onReady = mounted.onReady;
    this.lastTick = 0;
    this.slowFrames = 0;

    if (this.sceneKey !== mounted.key || this.accent !== mounted.accent || !this.instance) {
      if (this.instance) {
        this.scene.remove(this.instance.root);
        disposeScene(this.instance);
      }
      this.instance = buildScene(mounted.key, mounted.accent);
      this.scene.add(this.instance.root);
      this.sceneKey = mounted.key;
      this.accent = mounted.accent;
      this.rim.color.set(mounted.accent);
      this.startedAt = performance.now();
    }
    if (this.renderer.domElement.parentElement !== host) host.appendChild(this.renderer.domElement);
    this.resize();
    if (!this.frame) this.frame = requestAnimationFrame(this.tick);
  }

  invalidate(): void {
    this.dirty = true;
  }

  resize(): void {
    const host = this.host;
    if (!host || !this.renderer || !this.instance) return;
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height) return;
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2) * this.scale);
    this.renderer.setSize(width, height, false);

    const aspect = width / height;
    const vertical = (FOV * Math.PI) / 360;
    const horizontal = Math.atan(Math.tan(vertical) * aspect);
    const distance = (this.instance.radius * FIT) / Math.sin(Math.min(vertical, horizontal));
    this.camera.aspect = aspect;
    this.camera.position.set(0, 0, distance);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  private tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick);
    const { renderer, host, instance } = this;
    if (!renderer || !host || !instance || this.lost || !this.visible || document.hidden) return;
    if (this.reduced && !this.dirty) return;

    // Adaptive quality: a sustained sub-30 fps on a high-density screen gives
    // up resolution one step at a time, never below 1x where it would blur.
    const elapsed = this.lastTick ? now - this.lastTick : 0;
    this.lastTick = now;
    if (!this.reduced && elapsed > 0 && elapsed < 250) {
      this.slowFrames = elapsed > 34 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 2);
      const base = renderer.getPixelRatio() / this.scale;
      if (this.slowFrames > 40 && base * this.scale > 1) {
        this.scale = Math.max(1 / base, this.scale - 0.25);
        this.slowFrames = 0;
        this.resize();
      }
    }

    const time = (now - this.startedAt) / 1000;
    if (this.reduced) {
      instance.update(0, true);
      instance.root.rotation.set(0.06, -0.18, 0);
    } else {
      this.pointer.x += (this.pointer.tx - this.pointer.x) * 0.05;
      this.pointer.y += (this.pointer.ty - this.pointer.y) * 0.05;
      instance.update(time, false);
      instance.root.rotation.set(0.04 + this.pointer.y * 0.1, this.pointer.x * 0.24, 0);
    }
    renderer.render(this.scene, this.camera);
    this.dirty = false;
    if (this.onReady) {
      const notify = this.onReady;
      this.onReady = null;
      notify();
    }
  };
}

let engine: StageEngine | null = null;

export function stageEngine(): StageEngine {
  if (!engine) engine = new StageEngine();
  return engine;
}

export type { SceneKey };
