/**
 * Material + texture factories for the stage. Everything is procedural: no
 * image or model downloads, so the whole 3D layer is one small JS chunk.
 */
import {
  AdditiveBlending, BufferAttribute, CanvasTexture, Color, DoubleSide, Mesh, MeshBasicMaterial, MeshPhysicalMaterial,
  MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, type BufferGeometry,
} from 'three';

/** Mix a colour toward white (amount 0–1). Accent objects on an accent stage need lifting. */
export function tint(color: string, amount = 0.5): string {
  return `#${new Color(color).lerp(new Color('#ffffff'), amount).getHexString()}`;
}

export type ClayOptions = { roughness?: number; clearcoat?: number; flat?: boolean };

/** Soft-touch "clay" — the default surface of every object. */
export function clay(color: string, options: ClayOptions = {}): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({
    color,
    roughness: options.roughness ?? 0.46,
    metalness: 0,
    clearcoat: options.clearcoat ?? 0.35,
    clearcoatRoughness: 0.45,
    flatShading: options.flat ?? false,
  });
}

/** Wet-look plastic for the few things that should catch a highlight. */
export function gloss(color: string): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({ color, roughness: 0.16, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08 });
}

export function metal(color: string, roughness = 0.24): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, roughness, metalness: 1 });
}

/** Cheap glass: tinted, clear-coated, alpha blended — no transmission pass. */
export function glass(color: string, opacity = 0.4): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({
    color,
    transparent: true,
    opacity,
    roughness: 0.06,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    depthWrite: false,
    side: DoubleSide,
  });
}

export function glow(color: string, intensity = 1.4): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.4 });
}

export function matte(color: string): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, roughness: 0.92, metalness: 0 });
}

/**
 * Paint a vertical (or horizontal) colour ramp into a geometry's vertex
 * colours. Stops are [position 0–1, css colour].
 */
export function paintGradient(geometry: BufferGeometry, stops: Array<[number, string]>, axis: 'x' | 'y' = 'y'): BufferGeometry {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const min = axis === 'y' ? box.min.y : box.min.x;
  const max = axis === 'y' ? box.max.y : box.max.x;
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const from = new Color();
  const to = new Color();
  const out = new Color();

  for (let i = 0; i < position.count; i += 1) {
    const value = axis === 'y' ? position.getY(i) : position.getX(i);
    const t = max === min ? 0 : (value - min) / (max - min);
    let segment = 0;
    while (segment < stops.length - 2 && t > stops[segment + 1][0]) segment += 1;
    const [t0, c0] = stops[segment];
    const [t1, c1] = stops[segment + 1];
    from.set(c0);
    to.set(c1);
    out.copy(from).lerp(to, Math.min(1, Math.max(0, (t - t0) / Math.max(1e-5, t1 - t0))));
    colors[i * 3] = out.r;
    colors[i * 3 + 1] = out.g;
    colors[i * 3 + 2] = out.b;
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return geometry;
}

let halo: CanvasTexture | null = null;
function haloTexture(): CanvasTexture {
  if (halo) return halo;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,0.9)');
  gradient.addColorStop(0.45, 'rgba(255,255,255,0.28)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  halo = new CanvasTexture(canvas);
  halo.colorSpace = SRGBColorSpace;
  halo.userData.shared = true;
  return halo;
}

/** A soft light field behind a composition — separates objects from the sky. */
export function haloPlane(width: number, height: number, opacity = 0.3, color = '#ffffff', additive = true): Mesh {
  const material = new MeshBasicMaterial({
    map: haloTexture(), color, transparent: true, opacity, depthWrite: false, toneMapped: false,
    ...(additive ? { blending: AdditiveBlending } : {}),
  });
  const mesh = new Mesh(new PlaneGeometry(width, height), material);
  mesh.renderOrder = -1;
  return mesh;
}

/** Free every GPU resource under a root. Shared textures are left alone. */
export function disposeTree(root: { traverse: (fn: (node: any) => void) => void }): void {
  root.traverse((node: any) => {
    if (node.geometry) node.geometry.dispose();
    const materials = Array.isArray(node.material) ? node.material : node.material ? [node.material] : [];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value && (value as any).isTexture && !(value as any).userData?.shared) (value as any).dispose();
      }
      material.dispose();
    }
  });
}
