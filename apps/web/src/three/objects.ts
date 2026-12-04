/**
 * Procedural object library. Every object is built from primitives at call
 * time (no GLTF, no textures), sized to fit roughly inside a 2-unit sphere
 * centred on the origin so scenes can mix and match them freely.
 *
 * Each factory returns a Group; animation hooks live on `group.userData`.
 */
import {
  BoxGeometry, CatmullRomCurve3, CircleGeometry, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Group, IcosahedronGeometry,
  LatheGeometry, Mesh, Object3D, Shape, SphereGeometry, TorusGeometry, Vector2, Vector3,
  type BufferGeometry, type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { clay, glass, gloss, glow, haloPlane, matte, metal, paintGradient } from './materials';

// The same pigments the CSS tokens use, so the 3D props sit on the page
// instead of glowing on it. Deep and chalky, never neon.
export const INK = '#1d2236';
export const CREAM = '#fbf6ea';
export const FLAME = '#cf5f3a';
export const GOLD = '#e2ae4a';
export const LIME = '#a9c46a';
export const SKY = '#3d82ad';
export const VIOLET = '#75569f';

type V3 = [number, number, number];

function part(geometry: BufferGeometry, material: Material, position: V3 = [0, 0, 0], rotation: V3 = [0, 0, 0], scale: V3 | number = 1): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  if (typeof scale === 'number') mesh.scale.setScalar(scale);
  else mesh.scale.set(...scale);
  return mesh;
}

function group(...children: Object3D[]): Group {
  const root = new Group();
  for (const child of children) root.add(child);
  return root;
}

const rbox = (w: number, h: number, d: number, r = 0.08, segments = 4) => new RoundedBoxGeometry(w, h, d, segments, r);

function lathe(points: Array<[number, number]>, segments = 48): LatheGeometry {
  const curve = new CatmullRomCurve3(points.map(([x, y]) => new Vector3(x, y, 0)));
  const smooth = curve.getPoints(40).map((point) => new Vector2(Math.max(0, point.x), point.y));
  return new LatheGeometry(smooth, segments);
}

function extrude(shape: Shape, depth: number, bevel = 0.03): ExtrudeGeometry {
  const geometry = new ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 16,
  });
  geometry.center();
  return geometry;
}

/** Thin cylinder between two points — used for wires, connectors and tassels. */
function rod(from: Vector3, to: Vector3, radius: number, material: Material): Mesh {
  const delta = to.clone().sub(from);
  const mesh = new Mesh(new CylinderGeometry(radius, radius, delta.length(), 10), material);
  mesh.position.copy(from).addScaledVector(delta, 0.5);
  mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), delta.clone().normalize());
  return mesh;
}

/** Soft contact shadow that sits under a floating object. */
export function contactShadow(radius = 1, opacity = 0.22): Mesh {
  const shadow = haloPlane(radius * 2.2, radius * 2.2, opacity, '#000000', false);
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = 0;
  return shadow;
}

/* ------------------------------------------------------------- the mascot */

/**
 * Doddly — the eduSwarm owl-flame. A teardrop body that fades from flame to
 * gold, round eyes behind glasses, two little feet and a flickering tip.
 */
export function doddly(): Group {
  const body = lathe([
    [0, -0.92], [0.58, -0.88], [0.92, -0.55], [1.0, -0.05], [0.9, 0.4], [0.66, 0.78], [0.4, 1.05], [0.2, 1.25], [0.07, 1.4], [0, 1.48],
  ]);
  paintGradient(body, [[0, '#a13f20'], [0.42, FLAME], [0.78, '#dd8a5f'], [1, GOLD]]);
  const skin = clay('#ffffff', { roughness: 0.5, clearcoat: 0.5 });
  skin.vertexColors = true;
  const root = group(part(body, skin));

  const white = gloss('#ffffff');
  const dark = gloss(INK);
  const frame = clay(INK, { roughness: 0.3, clearcoat: 0.8 });
  const eyes = new Group();
  for (const side of [-1, 1]) {
    eyes.add(part(new SphereGeometry(0.23, 32, 24), white, [side * 0.31, 0.12, 0.8]));
    eyes.add(part(new SphereGeometry(0.115, 24, 18), dark, [side * 0.32, 0.12, 0.98]));
    eyes.add(part(new SphereGeometry(0.036, 12, 10), white, [side * 0.35, 0.19, 1.07]));
    eyes.add(part(new TorusGeometry(0.275, 0.032, 16, 48), frame, [side * 0.31, 0.12, 0.93], [0.12, side * 0.22, 0]));
  }
  eyes.add(part(rbox(0.18, 0.055, 0.055, 0.02), frame, [0, 0.19, 0.97]));
  root.add(eyes);

  root.add(part(new SphereGeometry(0.1, 20, 16), clay(GOLD), [0, -0.14, 0.97], [0, 0, 0], [1.1, 0.75, 0.9]));

  const limbs = clay('#b5502f', { roughness: 0.55 });
  for (const side of [-1, 1]) {
    root.add(part(new SphereGeometry(0.2, 24, 18), limbs, [side * 0.93, -0.2, 0.12], [0, 0, side * -0.5], [0.62, 1.25, 0.95]));
    root.add(part(new SphereGeometry(0.22, 24, 18), limbs, [side * 0.36, -0.93, 0.3], [0, 0, 0], [1, 0.5, 1.5]));
  }

  const tip = part(new ConeGeometry(0.15, 0.44, 24), glow('#e2ae4a', 0.9), [0, 1.4, 0]);
  root.add(tip);

  root.userData = { eyes, tip, baseY: 0 };
  return root;
}

/* ------------------------------------------------------------ study props */

export function book(cover = '#2b6a90', accent = FLAME): Group {
  const root = group(
    part(rbox(1.5, 0.34, 1.12, 0.07), clay(cover, { roughness: 0.5 })),
    part(new BoxGeometry(1.4, 0.24, 1.04), matte('#fbf6ea'), [0.03, 0, 0]),
    part(rbox(0.12, 0.36, 1.14, 0.05), clay(accent), [-0.71, 0, 0]),
    part(rbox(0.62, 0.02, 0.16, 0.01), clay('#ffffff', { roughness: 0.4 }), [0.12, 0.176, -0.18]),
    part(rbox(0.4, 0.02, 0.1, 0.01), clay('#ffffff', { roughness: 0.4, clearcoat: 0 }), [0.02, 0.176, 0.08]),
  );
  root.userData = { baseY: 0 };
  return root;
}

export function cardStack(accent = '#2b6a90'): Group {
  const root = new Group();
  const tones = ['#e7dcc5', '#f3ebd8', '#fbf6ea', '#fbf6ea'];
  tones.forEach((tone, index) => {
    const card = group(
      part(rbox(1.5, 0.05, 1.02, 0.024), clay(tone, { roughness: 0.55 })),
    );
    card.position.set(index * 0.05 - 0.07, index * 0.075 - 0.1, -index * 0.04);
    card.rotation.y = (index - 1.5) * 0.11;
    root.add(card);
  });
  const top = root.children[root.children.length - 1];
  top.add(part(rbox(0.42, 0.02, 0.42, 0.01), clay(accent), [-0.4, 0.035, -0.18]));
  top.add(part(rbox(0.8, 0.02, 0.09, 0.01), clay(INK, { roughness: 0.6, clearcoat: 0 }), [0, 0.035, 0.24]));
  top.add(part(rbox(0.56, 0.02, 0.09, 0.01), clay('#c9cfdd', { roughness: 0.6, clearcoat: 0 }), [-0.12, 0.035, 0.4]));
  root.userData = { cards: root.children, baseY: 0 };
  return root;
}

export function pencil(body = GOLD): Group {
  const hex = new CylinderGeometry(0.13, 0.13, 1.5, 6);
  const root = group(
    part(hex, clay(body, { roughness: 0.42 }), [0, 0, 0]),
    part(new ConeGeometry(0.13, 0.3, 6), matte('#f1d3a8'), [0, 0.9, 0]),
    part(new ConeGeometry(0.05, 0.12, 12), clay(INK, { roughness: 0.5 }), [0, 1.03, 0]),
    part(new CylinderGeometry(0.135, 0.135, 0.12, 16), metal('#c9ced9', 0.3), [0, -0.8, 0]),
    part(new CylinderGeometry(0.13, 0.13, 0.2, 16), clay('#d98a98', { roughness: 0.7 }), [0, -0.95, 0]),
  );
  root.userData = { baseY: 0 };
  return root;
}

export function gradCap(accent = GOLD): Group {
  const board = part(rbox(1.7, 0.09, 1.7, 0.04), clay('#ffffff', { roughness: 0.4, clearcoat: 0.6 }), [0, 0.42, 0], [0, Math.PI / 4, 0]);
  const crown = part(new CylinderGeometry(0.46, 0.54, 0.42, 40), clay('#262d47', { roughness: 0.6 }), [0, 0.2, 0]);
  const band = part(new CylinderGeometry(0.55, 0.55, 0.08, 40), clay(accent, { roughness: 0.4 }), [0, 0.02, 0]);
  const button = part(new SphereGeometry(0.07, 16, 12), clay(accent), [0, 0.49, 0]);
  const cord = rod(new Vector3(0, 0.47, 0), new Vector3(0.8, 0.45, 0.48), 0.03, clay(accent));
  const tassel = group(
    part(new CylinderGeometry(0.03, 0.03, 0.44, 8), clay(accent), [0.8, 0.23, 0.48]),
    part(new CylinderGeometry(0.09, 0.12, 0.26, 16), clay(accent), [0.8, -0.04, 0.48]),
  );
  const root = group(board, crown, band, button, cord, tassel);
  root.userData = { tassel, baseY: 0 };
  return root;
}

export function trophy(): Group {
  const cup = lathe([[0, 0.25], [0.2, 0.26], [0.3, 0.34], [0.34, 0.6], [0.52, 0.98], [0.6, 1.2], [0.56, 1.24], [0.46, 1.0], [0.28, 0.62], [0, 0.5]]);
  const gold = metal('#e2ae4a', 0.2);
  const root = group(
    part(cup, gold),
    part(new CylinderGeometry(0.09, 0.12, 0.3, 20), gold, [0, 0.12, 0]),
    part(new CylinderGeometry(0.42, 0.46, 0.16, 40), clay(INK, { roughness: 0.5 }), [0, -0.1, 0]),
    part(rbox(0.46, 0.16, 0.06, 0.02), clay(GOLD, { roughness: 0.4 }), [0, -0.1, 0.44]),
  );
  for (const side of [-1, 1]) {
    root.add(part(new TorusGeometry(0.24, 0.045, 14, 32, Math.PI), gold, [side * 0.52, 0.86, 0], [0, 0, side * -Math.PI / 2]));
  }
  root.userData = { baseY: 0 };
  return root;
}

export function bulb(): Group {
  const root = group(
    part(new SphereGeometry(0.62, 40, 32), glass('#f8ecd0', 0.58)),
    part(new SphereGeometry(0.3, 24, 18), glow('#edc46a', 2.6), [0, -0.05, 0]),
    part(new CylinderGeometry(0.3, 0.34, 0.36, 32), metal('#aeb6c8', 0.35), [0, -0.72, 0]),
    part(new CylinderGeometry(0.2, 0.14, 0.16, 24), metal('#8b93a7', 0.4), [0, -0.96, 0]),
  );
  const filament = new Group();
  filament.add(rod(new Vector3(-0.14, -0.5, 0), new Vector3(-0.12, -0.02, 0), 0.016, glow('#e2ae4a', 1.2)));
  filament.add(rod(new Vector3(0.14, -0.5, 0), new Vector3(0.12, -0.02, 0), 0.016, glow('#e2ae4a', 1.2)));
  filament.add(rod(new Vector3(-0.12, -0.02, 0), new Vector3(0.12, -0.02, 0), 0.016, glow('#e2ae4a', 1.2)));
  root.add(filament);
  root.userData = { core: root.children[1], baseY: 0 };
  return root;
}

export function atom(accent = SKY): Group {
  const root = group(part(new SphereGeometry(0.26, 32, 24), glow(accent, 0.7)));
  const orbits = new Group();
  const electrons: Mesh[] = [];
  for (let index = 0; index < 3; index += 1) {
    const orbit = new Group();
    orbit.rotation.set(0.5 + index * 1.05, index * 0.7, index * 0.4);
    orbit.add(part(new TorusGeometry(0.95, 0.022, 12, 96), clay('#ffffff', { roughness: 0.35, clearcoat: 0.6 })));
    const electron = part(new SphereGeometry(0.09, 20, 16), glow(GOLD, 1.2), [0.95, 0, 0]);
    electrons.push(electron);
    orbit.add(electron);
    orbits.add(orbit);
  }
  root.add(orbits);
  root.userData = { orbits, electrons, baseY: 0 };
  return root;
}

export function neuralCluster(accent = VIOLET): Group {
  const nodes = [
    [-0.8, 0.5, 0.1], [0, 0.75, -0.2], [0.8, 0.45, 0.15], [-0.5, -0.1, 0.35], [0.45, -0.05, 0.3], [0, -0.7, 0],
    [-0.9, -0.6, -0.2], [0.9, -0.55, -0.15],
  ].map(([x, y, z]) => new Vector3(x, y, z));
  const edges: Array<[number, number]> = [[0, 1], [1, 2], [0, 3], [1, 3], [1, 4], [2, 4], [3, 4], [3, 5], [4, 5], [3, 6], [4, 7], [5, 6], [5, 7]];
  const wire = clay('#ffffff', { roughness: 0.4, clearcoat: 0.4 });
  const root = new Group();
  for (const [a, b] of edges) root.add(rod(nodes[a], nodes[b], 0.018, wire));
  const spheres = nodes.map((position, index) => {
    const node = part(new SphereGeometry(index === 5 ? 0.2 : 0.15, 24, 18), index % 3 === 0 ? glow(accent, 0.9) : clay(index % 2 ? '#ffffff' : accent, { roughness: 0.3 }));
    node.position.copy(position);
    root.add(node);
    return node;
  });
  root.userData = { nodes: spheres, baseY: 0 };
  return root;
}

export function tensorCubes(accent = VIOLET): Group {
  const root = new Group();
  const geometry = rbox(0.26, 0.26, 0.26, 0.05, 3);
  for (let x = -1; x <= 1; x += 1) {
    for (let y = -1; y <= 1; y += 1) {
      for (let z = -1; z <= 1; z += 1) {
        const distance = Math.abs(x) + Math.abs(y) + Math.abs(z);
        const lit = distance === 0 || distance === 3;
        const cube = part(geometry, lit ? glow(accent, 0.8) : clay('#ffffff', { roughness: 0.3, clearcoat: 0.8 }), [x * 0.34, y * 0.34, z * 0.34]);
        root.add(cube);
      }
    }
  }
  root.userData = { cubes: root.children, baseY: 0 };
  return root;
}

function chevron(direction: 1 | -1): ExtrudeGeometry {
  const shape = new Shape();
  shape.moveTo(0.06, 0.6);
  shape.lineTo(0.4, 0.6);
  shape.lineTo(-0.1, 0);
  shape.lineTo(0.4, -0.6);
  shape.lineTo(0.06, -0.6);
  shape.lineTo(-0.44, 0);
  shape.closePath();
  const geometry = extrude(shape, 0.24, 0.03);
  if (direction === -1) geometry.rotateY(Math.PI);
  return geometry;
}

export function codeBrackets(accent = '#2b6a90'): Group {
  const material = clay(accent, { roughness: 0.3, clearcoat: 0.9 });
  const root = group(
    part(chevron(-1), material, [-0.62, 0, 0]),
    part(chevron(1), material, [0.62, 0, 0]),
    part(rbox(0.18, 1.05, 0.2, 0.05), clay(INK, { roughness: 0.4 }), [0, 0.02, 0], [0, 0, 0.22]),
  );
  root.userData = { slash: root.children[2], baseY: 0 };
  return root;
}

export function browserWindow(accent = '#2f8a8f'): Group {
  const root = group(
    part(rbox(1.9, 1.3, 0.12, 0.1), clay('#ffffff', { roughness: 0.35, clearcoat: 0.7 })),
    part(rbox(1.9, 0.26, 0.13, 0.06), clay('#ece4d2', { roughness: 0.5 }), [0, 0.52, 0.005]),
    part(rbox(0.7, 0.1, 0.03, 0.03), clay(accent, { roughness: 0.4 }), [-0.38, -0.02, 0.07]),
    part(rbox(1.3, 0.07, 0.03, 0.02), clay('#c9cfdd', { roughness: 0.6, clearcoat: 0 }), [-0.08, -0.22, 0.07]),
    part(rbox(0.9, 0.07, 0.03, 0.02), clay('#c9cfdd', { roughness: 0.6, clearcoat: 0 }), [-0.28, -0.38, 0.07]),
    part(rbox(0.36, 0.36, 0.04, 0.05), clay(FLAME, { roughness: 0.4 }), [0.6, -0.18, 0.07]),
  );
  ['#c0493a', '#e2ae4a', '#2f7a4f'].forEach((color, index) => {
    root.add(part(new SphereGeometry(0.045, 16, 12), clay(color, { roughness: 0.4 }), [-0.78 + index * 0.15, 0.52, 0.07]));
  });
  root.userData = { baseY: 0 };
  return root;
}

export function cursor(accent = FLAME): Group {
  const shape = new Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0, -1.15);
  shape.lineTo(0.3, -0.86);
  shape.lineTo(0.52, -1.34);
  shape.lineTo(0.72, -1.25);
  shape.lineTo(0.5, -0.78);
  shape.lineTo(0.9, -0.76);
  shape.closePath();
  const pointer = part(extrude(shape, 0.2, 0.04), clay('#ffffff', { roughness: 0.3, clearcoat: 0.8 }));
  pointer.position.set(-0.35, 0.62, 0);
  const badge = part(new SphereGeometry(0.2, 24, 18), clay(accent, { roughness: 0.4 }), [0.52, -0.82, 0.05]);
  const root = group(pointer, badge);
  root.userData = { baseY: 0 };
  return root;
}

export function sparkle(color = GOLD, size = 0.5): Group {
  const shape = new Shape();
  for (let index = 0; index < 8; index += 1) {
    const radius = index % 2 === 0 ? size : size * 0.3;
    const angle = (index / 8) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (index === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const root = group(part(extrude(shape, 0.14, 0.035), glow(color, 0.75)));
  root.userData = { baseY: 0 };
  return root;
}

export function coin(): Group {
  const disc = lathe([[0, -0.1], [0.52, -0.1], [0.58, -0.04], [0.58, 0.04], [0.52, 0.1], [0, 0.1]], 64);
  const root = group(
    part(disc, metal('#e2ae4a', 0.22)),
    part(new CircleGeometry(0.42, 48), clay(GOLD, { roughness: 0.35, clearcoat: 0.6 }), [0, 0.101, 0], [-Math.PI / 2, 0, 0]),
    part(new CircleGeometry(0.42, 48), clay(GOLD, { roughness: 0.35, clearcoat: 0.6 }), [0, -0.101, 0], [Math.PI / 2, 0, 0]),
  );
  const mark = sparkle('#f8ecd0', 0.24);
  mark.rotation.x = -Math.PI / 2;
  mark.position.y = 0.12;
  root.add(mark);
  root.userData = { baseY: 0 };
  return root;
}

/* ------------------------------------------------------------- decoration */

export function ring(radius = 0.5, tube = 0.09, color = '#ffffff'): Mesh {
  return part(new TorusGeometry(radius, tube, 20, 64), clay(color, { roughness: 0.35, clearcoat: 0.7 }));
}

export function blob(radius = 0.4, color = '#ffffff'): Mesh {
  return part(new IcosahedronGeometry(radius, 4), clay(color, { roughness: 0.5, clearcoat: 0.4 }));
}

export function capsule(length = 0.8, radius = 0.16, color = '#ffffff'): Group {
  const material = clay(color, { roughness: 0.4 });
  return group(
    part(new CylinderGeometry(radius, radius, length, 24), material),
    part(new SphereGeometry(radius, 24, 16), material, [0, length / 2, 0]),
    part(new SphereGeometry(radius, 24, 16), material, [0, -length / 2, 0]),
  );
}

/** A stopwatch whose hand sweeps — the Sprint timer. */
export function stopwatch(accent = FLAME): Group {
  const root = group(
    part(new CylinderGeometry(0.82, 0.82, 0.26, 64), clay('#ffffff', { roughness: 0.35, clearcoat: 0.7 }), [0, 0, 0], [Math.PI / 2, 0, 0]),
    part(new TorusGeometry(0.82, 0.075, 16, 64), clay(accent, { roughness: 0.4 }), [0, 0, 0.1]),
    part(new CircleGeometry(0.72, 48), matte('#fbf6ea'), [0, 0, 0.135]),
    part(rbox(0.3, 0.16, 0.2, 0.05), clay(accent, { roughness: 0.4 }), [0, 0.9, 0]),
    part(new CylinderGeometry(0.11, 0.11, 0.2, 20), clay(accent, { roughness: 0.4 }), [0, 1.04, 0], [0, 0, 0]),
    part(rbox(0.14, 0.14, 0.16, 0.04), clay(accent, { roughness: 0.4 }), [0.66, 0.66, 0], [0, 0, -Math.PI / 4]),
  );
  for (let index = 0; index < 12; index += 1) {
    const angle = (index / 12) * Math.PI * 2;
    const tick = part(rbox(0.035, index % 3 === 0 ? 0.13 : 0.07, 0.02, 0.01), clay(INK, { roughness: 0.6, clearcoat: 0 }), [Math.sin(angle) * 0.6, Math.cos(angle) * 0.6, 0.14], [0, 0, -angle]);
    root.add(tick);
  }
  const hand = new Group();
  hand.add(part(rbox(0.06, 0.52, 0.03, 0.02), clay(INK, { roughness: 0.5 }), [0, 0.2, 0.16]));
  hand.add(part(new SphereGeometry(0.08, 16, 12), clay(accent, { roughness: 0.4 }), [0, 0, 0.17]));
  root.add(hand);
  root.userData = { hand, baseY: 0 };
  return root;
}

export function bolt(color = GOLD): Group {
  const shape = new Shape();
  shape.moveTo(0.12, 0.9);
  shape.lineTo(-0.5, -0.1);
  shape.lineTo(-0.06, -0.1);
  shape.lineTo(-0.22, -0.9);
  shape.lineTo(0.5, 0.2);
  shape.lineTo(0.04, 0.2);
  shape.closePath();
  const root = group(part(extrude(shape, 0.26, 0.045), glow(color, 0.45)));
  root.userData = { baseY: 0 };
  return root;
}

export function target(accent = FLAME): Group {
  const rings = ['#ffffff', accent, '#ffffff', accent];
  const root = new Group();
  rings.forEach((color, index) => {
    const radius = 0.9 - index * 0.21;
    root.add(part(new CylinderGeometry(radius, radius, 0.2 - index * 0.02, 56), clay(color, { roughness: 0.4 }), [0, 0, index * 0.035], [Math.PI / 2, 0, 0]));
  });
  const shaft = rod(new Vector3(0.05, 0.05, 0.2), new Vector3(0.75, 0.75, 1.15), 0.03, clay(INK, { roughness: 0.4 }));
  const fletching = group(
    part(rbox(0.22, 0.04, 0.14, 0.02), clay(GOLD), [0.76, 0.76, 1.12], [0, 0, Math.PI / 4]),
    part(rbox(0.22, 0.04, 0.14, 0.02), clay(GOLD), [0.76, 0.76, 1.12], [0, 0, -Math.PI / 4]),
  );
  root.add(shaft, fletching);
  root.rotation.x = -0.18;
  root.userData = { baseY: 0 };
  return root;
}

export function speechBubbles(accent = '#2b6a90'): Group {
  const left = group(
    part(rbox(1.2, 0.8, 0.2, 0.2, 6), clay('#ffffff', { roughness: 0.35, clearcoat: 0.7 })),
    part(rbox(0.22, 0.22, 0.16, 0.05), clay('#ffffff', { roughness: 0.35, clearcoat: 0.7 }), [-0.36, -0.44, 0], [0, 0, Math.PI / 4]),
    part(rbox(0.7, 0.08, 0.04, 0.02), clay('#c9cfdd', { roughness: 0.6, clearcoat: 0 }), [-0.1, 0.1, 0.1]),
    part(rbox(0.46, 0.08, 0.04, 0.02), clay('#c9cfdd', { roughness: 0.6, clearcoat: 0 }), [-0.22, -0.1, 0.1]),
  );
  left.position.set(-0.42, 0.26, 0);
  left.rotation.set(0, 0.22, 0.05);
  const right = group(
    part(rbox(1.05, 0.7, 0.2, 0.2, 6), clay(accent, { roughness: 0.4, clearcoat: 0.7 })),
    part(rbox(0.2, 0.2, 0.16, 0.05), clay(accent, { roughness: 0.4, clearcoat: 0.7 }), [0.32, -0.38, 0], [0, 0, Math.PI / 4]),
  );
  for (let index = 0; index < 3; index += 1) {
    right.add(part(new SphereGeometry(0.07, 16, 12), clay('#ffffff', { roughness: 0.4 }), [-0.24 + index * 0.24, 0, 0.1]));
  }
  right.position.set(0.55, -0.4, 0.4);
  right.rotation.set(0, -0.3, -0.04);
  const root = group(left, right);
  root.userData = { left, right, baseY: 0 };
  return root;
}

export function bookStack(accent = '#2b6a90'): Group {
  const tones: Array<[string, string]> = [[accent, FLAME], ['#ffffff', accent], [FLAME, '#ffffff'], ['#262d47', GOLD]];
  const root = new Group();
  tones.forEach(([cover, spine], index) => {
    const item = book(cover, spine);
    item.scale.setScalar(0.92 - index * 0.04);
    item.position.set((index % 2 ? 0.1 : -0.06), index * 0.3 - 0.45, 0);
    item.rotation.y = (index % 2 ? -0.22 : 0.16) + index * 0.05;
    root.add(item);
  });
  root.userData = { books: root.children, baseY: 0 };
  return root;
}

export function clipboard(accent = '#2b6a90'): Group {
  const root = group(
    part(rbox(1.36, 1.76, 0.14, 0.1), clay('#ffffff', { roughness: 0.4, clearcoat: 0.6 })),
    part(rbox(1.5, 1.9, 0.1, 0.1), clay(accent, { roughness: 0.5 }), [0, 0, -0.06]),
    part(rbox(0.6, 0.22, 0.16, 0.06), clay(INK, { roughness: 0.45 }), [0, 0.88, 0.04]),
  );
  const checks = new Group();
  [0.42, 0.08, -0.26].forEach((y, index) => {
    const row = group(
      part(rbox(0.2, 0.2, 0.05, 0.05), clay(index === 2 ? '#ece4d2' : LIME, { roughness: 0.4 }), [-0.42, y, 0.08]),
      part(rbox(0.62, 0.09, 0.04, 0.03), clay(index === 2 ? '#c9cfdd' : INK, { roughness: 0.6, clearcoat: 0 }), [0.1, y, 0.08]),
    );
    checks.add(row);
  });
  root.add(checks);
  root.userData = { checks, baseY: 0 };
  return root;
}

/** Five rounded bars; heights come from `values` (0–1). The last bar is the highlight. */
export function bars(values: number[] = [0.4, 0.62, 0.5, 0.82, 1], highlight = GOLD, base = '#ffffff'): Group {
  const root = new Group();
  const width = 0.42;
  const gap = 0.2;
  const start = -((values.length - 1) * (width + gap)) / 2;
  const items: Mesh[] = [];
  values.forEach((value, index) => {
    const height = 0.3 + value * 1.5;
    const geometry = rbox(width, height, width, 0.09);
    geometry.translate(0, height / 2, 0);
    const bar = part(geometry, clay(index === values.length - 1 ? highlight : base, { roughness: 0.35, clearcoat: 0.8 }), [start + index * (width + gap), -0.9, 0]);
    bar.userData.height = height;
    bar.userData.value = value;
    items.push(bar);
    root.add(bar);
  });
  root.add(part(rbox(3.2, 0.08, 1.0, 0.04), clay('#ffffff', { roughness: 0.5, clearcoat: 0.3 }), [0, -0.95, 0]));
  root.userData = { bars: items, baseY: 0 };
  return root;
}
