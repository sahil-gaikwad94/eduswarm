/**
 * TideSurface — the 5.0 signature 3D system (see REDESIGN-5.0.md §5).
 *
 * One lazy Three.js chunk: a faceted wave plane rendered four ways
 * (swell / chop / current / calm). Colour reads the live universe accent
 * from CSS variables and follows universe/theme switches via a
 * MutationObserver. `amplitude` (0–1) is data-driven by the caller —
 * week XP on Home, session pressure on Practice, edition freshness on
 * Reads, mastery density on Profile — the sea IS the chart.
 * Pauses off-screen/in background tabs; reduced-motion draws one frame.
 */
import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export type TideVariant = 'swell' | 'chop' | 'current' | 'calm';

const PARAMS: Record<TideVariant, { freq: number; speed: number; amp: number; chop: number }> = {
  swell: { freq: 0.34, speed: 0.7, amp: 0.55, chop: 0.12 },
  chop: { freq: 1.05, speed: 1.7, amp: 0.38, chop: 0.3 },
  current: { freq: 0.5, speed: 1.25, amp: 0.34, chop: 0.05 },
  calm: { freq: 0.16, speed: 0.32, amp: 0.3, chop: 0.04 },
};

function cssColor(varName: string, fallback: string): THREE.Color {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  const m = raw.match(/(\d+)[^\d]+(\d+)[^\d]+(\d+)/);
  if (!m) return new THREE.Color(fallback);
  return new THREE.Color(`rgb(${m[1]},${m[2]},${m[3]})`);
}

export function TideSurface({ variant, amplitude = 0.55 }: { variant: TideVariant; amplitude?: number }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const ampRef = useRef(amplitude);
  ampRef.current = THREE.MathUtils.clamp(amplitude, 0.12, 1);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const p = PARAMS[variant];

    // Fail soft to the CSS poster wherever WebGL is unavailable (headless,
    // blocklisted GPUs, context limits): probe first, never throw into the
    // app's error boundary.
    try {
      const probe = document.createElement('canvas');
      if (!probe.getContext('webgl2') && !probe.getContext('webgl')) return undefined;
    } catch { return undefined; }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch { return undefined; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.domElement.setAttribute('aria-hidden', 'true');
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x0a2436, 12, 30);
    const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 80);
    camera.position.set(0, 3.4, 10.2);
    camera.lookAt(0, -0.4, -1.5);

    const hemi = new THREE.HemisphereLight(0xbfe3ee, 0x0a2436, 1.15);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(-5, 8, 4);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x9adcf2, 0.7);
    rim.position.set(6, 2, -6);
    scene.add(rim);

    const SEG = 72;
    const geo = new THREE.PlaneGeometry(30, 20, SEG, SEG);
    const mat = new THREE.MeshStandardMaterial({
      color: cssColor('--accent-strong', '#8a6414'), roughness: 0.42, metalness: 0.08,
      flatShading: true, transparent: true, opacity: 0.96,
    });
    const sea = new THREE.Mesh(geo, mat);
    sea.rotation.x = -Math.PI / 2.35;
    sea.position.set(0, -0.9, -2.4);
    scene.add(sea);

    // Floating glossy props (reference DNA: oversized 3D objects drifting
    // over the field, breaking the card edge). All procedural geometry.
    const glossy = (color: number, roughness = 0.28) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.05 });
    const makeLifebuoy = () => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.19, 14, 32), glossy(0xffffff, 0.32)));
      for (let i = 0; i < 4; i += 1) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const seg = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.4), glossy(0xd1541e, 0.35));
        seg.position.set(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0);
        seg.rotation.z = a + Math.PI / 2;
        g.add(seg);
      }
      return g;
    };
    const makeBuoy = () => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 18), glossy(0xe86a10, 0.3));
      g.add(body);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.5, 20), glossy(0xf2f8fa, 0.3));
      cap.position.y = 0.55;
      g.add(cap);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8), glossy(0x33505f, 0.4));
      mast.position.y = 0.95;
      g.add(mast);
      const lampMat = new THREE.MeshStandardMaterial({ color: 0xffd9b8, emissive: 0xff9a3d, emissiveIntensity: 1.6, roughness: 0.4 });
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), lampMat);
      lamp.position.y = 1.24;
      g.add(lamp);
      return g;
    };
    const makeShell = () => {
      const m = new THREE.Mesh(
        new THREE.TorusKnotGeometry(0.34, 0.15, 72, 12),
        new THREE.MeshStandardMaterial({ color: 0xf6d9c8, roughness: 0.22, metalness: 0.08 }),
      );
      return m;
    };
    const makeBottle = () => {
      const pts = [
        new THREE.Vector2(0.001, 0), new THREE.Vector2(0.27, 0.02), new THREE.Vector2(0.3, 0.5),
        new THREE.Vector2(0.13, 1.02), new THREE.Vector2(0.11, 1.32), new THREE.Vector2(0.15, 1.4),
      ];
      const g = new THREE.Group();
      const glass = new THREE.Mesh(
        new THREE.LatheGeometry(pts, 24),
        new THREE.MeshStandardMaterial({ color: 0x2e8a6b, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.82 }),
      );
      g.add(glass);
      const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.22, 12), glossy(0xd9a86c, 0.7));
      cork.position.y = 1.48;
      g.add(cork);
      return g;
    };
    const makeStarfish = () => {
      const shape = new THREE.Shape();
      for (let i = 0; i < 10; i += 1) {
        const r = i % 2 === 0 ? 0.58 : 0.27;
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const x = Math.cos(a) * r; const y = Math.sin(a) * r;
        if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
      }
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.13, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05 });
      geo.center();
      return new THREE.Mesh(geo, glossy(0xf08a4b, 0.45));
    };
    const PROP_BUILDERS: Record<string, () => THREE.Object3D> = {
      lifebuoy: makeLifebuoy, buoy: makeBuoy, shell: makeShell, bottle: makeBottle, starfish: makeStarfish,
    };
    const PROP_LAYOUT: Record<TideVariant, Array<{ kind: string; pos: [number, number, number]; rot: [number, number, number]; scale: number }>> = {
      swell: [
        { kind: 'lifebuoy', pos: [4.7, 1.5, -0.6], rot: [0.5, 0.2, 0.25], scale: 1.3 },
        { kind: 'buoy', pos: [6.3, 1.0, 1.1], rot: [0, 0.4, 0.08], scale: 1.15 },
        { kind: 'shell', pos: [-5.6, 1.3, -1.4], rot: [0.4, 0.8, 0], scale: 0.85 },
      ],
      chop: [
        { kind: 'buoy', pos: [5.3, 1.6, -0.9], rot: [0, 0.3, -0.28], scale: 1.5 },
        { kind: 'lifebuoy', pos: [3.3, 0.9, 1.3], rot: [-0.6, 0.3, 0.4], scale: 1.0 },
      ],
      current: [
        { kind: 'bottle', pos: [5.5, 0.95, 0.1], rot: [0.3, 0.4, 1.25], scale: 1.35 },
        { kind: 'shell', pos: [3.7, 1.6, -1.5], rot: [0.5, 0.7, 0.2], scale: 1.05 },
        { kind: 'lifebuoy', pos: [-5.8, 1.25, -0.9], rot: [0.8, 0.2, -0.15], scale: 0.75 },
      ],
      calm: [
        { kind: 'starfish', pos: [4.9, 1.15, -0.7], rot: [-0.7, 0.3, 0.3], scale: 1.35 },
        { kind: 'shell', pos: [6.3, 0.85, 0.9], rot: [0.3, 1.1, 0], scale: 0.95 },
        { kind: 'buoy', pos: [3.1, 1.7, -1.9], rot: [0, 0.5, 0.12], scale: 0.7 },
      ],
    };
    const propsGroup = new THREE.Group();
    const floaters: Array<{ obj: THREE.Object3D; baseY: number; phase: number; spin: number }> = [];
    PROP_LAYOUT[variant].forEach((spec, i) => {
      const obj = PROP_BUILDERS[spec.kind]();
      obj.position.set(...spec.pos);
      obj.rotation.set(...spec.rot);
      obj.scale.setScalar(spec.scale);
      propsGroup.add(obj);
      floaters.push({ obj, baseY: spec.pos[1], phase: i * 1.7 + 0.6, spin: (i % 2 === 0 ? 1 : -1) * 0.12 });
    });
    scene.add(propsGroup);

    // Drifting specks (current variant only): flotsam on the flow.
    let motes: THREE.Points | null = null;
    let moteBase: Float32Array | null = null;
    if (variant === 'current') {
      const N = 260;
      moteBase = new Float32Array(N * 3);
      for (let i = 0; i < N; i += 1) {
        moteBase[i * 3] = (Math.random() - 0.5) * 26;
        moteBase[i * 3 + 1] = Math.random() * 0.5;
        moteBase[i * 3 + 2] = (Math.random() - 0.5) * 13;
      }
      const moteGeo = new THREE.BufferGeometry();
      moteGeo.setAttribute('position', new THREE.BufferAttribute(moteBase.slice(), 3));
      const moteMat = new THREE.PointsMaterial({
        color: 0xdff3f8, size: 0.07, transparent: true, opacity: 0.75, depthWrite: false,
      });
      motes = new THREE.Points(moteGeo, moteMat);
      motes.rotation.x = -Math.PI / 2.35;
      motes.position.set(0, -0.55, -2.4);
      scene.add(motes);
    }

    const resize = () => {
      const w = mount.clientWidth || 1;
      const h = mount.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    const updateColour = () => {
      mat.color.copy(cssColor('--accent-strong', '#8a6414')).lerp(new THREE.Color('#141210'), 0.35);
    };
    updateColour();
    const mo = new MutationObserver(updateColour);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-universe', 'data-theme'] });

    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const baseX = new Float32Array(pos.count);
    const baseY = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i += 1) { baseX[i] = pos.getX(i); baseY[i] = pos.getY(i); }

    const frame = (now: number) => {
      const t = now / 1000;
      const amp = p.amp * (0.35 + ampRef.current * 0.85);
      for (let i = 0; i < pos.count; i += 1) {
        const x = baseX[i]; const y = baseY[i];
        let z = Math.sin(x * p.freq + t * p.speed) * amp
          + Math.sin(y * p.freq * 1.35 - t * p.speed * 0.8) * amp * 0.62;
        if (variant === 'current') z += Math.sin(x * 0.42 - t * 2.1 + y * 1.15) * amp * 0.8;
        if (p.chop > 0) z += Math.sin((x + y) * p.freq * 3.1 + t * p.speed * 2.3) * amp * p.chop;
        pos.setZ(i, z);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      for (const f of floaters) {
        f.obj.position.y = f.baseY + Math.sin(t * 0.9 + f.phase) * 0.17;
        f.obj.rotation.y += f.spin * 0.0035;
        f.obj.rotation.z += Math.sin(t * 0.6 + f.phase) * 0.0006;
      }
      if (motes && moteBase) {
        const mp = (motes.geometry.getAttribute('position') as THREE.BufferAttribute);
        for (let i = 0; i < mp.count; i += 1) {
          let x = moteBase[i * 3] + t * 0.85;
          if (x > 13) x -= 26;
          mp.setXYZ(i, x, moteBase[i * 3 + 1] + Math.sin(t * 1.3 + i) * 0.06, moteBase[i * 3 + 2]);
        }
        mp.needsUpdate = true;
      }
      renderer.render(scene, camera);
    };

    let raf = 0;
    let visible = true;
    const loop = (now: number) => {
      if (visible && !document.hidden) frame(now);
      raf = requestAnimationFrame(loop);
    };
    if (reduced) frame(1800);
    else raf = requestAnimationFrame(loop);

    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { threshold: 0.02 });
    io.observe(mount);

    let pointer = { x: 0, y: 0 };
    const onPointer = (e: PointerEvent) => {
      const r = mount.getBoundingClientRect();
      pointer = {
        x: ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2,
        y: ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2,
      };
      sea.rotation.z = pointer.x * 0.012;
    };
    if (finePointer && !reduced) window.addEventListener('pointermove', onPointer, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      mo.disconnect();
      if (finePointer) window.removeEventListener('pointermove', onPointer);
      geo.dispose();
      mat.dispose();
      propsGroup.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const m = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(m)) m.forEach((x) => x.dispose());
        else if (m) m.dispose();
      });
      (motes?.geometry as THREE.BufferGeometry | undefined)?.dispose();
      (motes?.material as THREE.Material | undefined)?.dispose();
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, [variant]);

  return <div ref={mountRef} className="tide-canvas" aria-hidden="true" />;
}
