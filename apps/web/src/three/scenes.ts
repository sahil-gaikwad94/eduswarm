/**
 * Scene compositions. A scene is a handful of library objects arranged in
 * space plus an `update` that animates them. Compositions stay declarative so
 * the engine can build, animate and dispose them uniformly.
 *
 * Colour rule: the stage is already the universe accent, so objects speak in
 * white, cream, ink, flame, gold and lime; the accent only appears lifted
 * (`tint`) in small details and in the rim light. Gold is always "the win".
 */
import { Group, MathUtils, type Object3D } from 'three';
import {
  atom, bars, blob, bolt, book, bookStack, bulb, capsule, cardStack, clipboard, codeBrackets, coin, contactShadow, cursor,
  doddly, gradCap, neuralCluster, pencil, ring, sparkle, speechBubbles, stopwatch, target, tensorCubes, trophy, browserWindow,
} from './objects';
import { disposeTree, haloPlane, tint } from './materials';

export type SceneKey =
  | 'landing' | 'welcome' | 'home' | 'mission' | 'lesson' | 'sprint' | 'mocks' | 'cards' | 'mistakes'
  | 'reading' | 'discuss' | 'progress' | 'profile' | 'code' | 'ai' | 'exam';

export interface StageScene {
  root: Group;
  radius: number;
  update: (time: number, reduced: boolean) => void;
}

const WHITE = '#ffffff';
const GOLD = '#ffc53d';
const LIME = '#b9f440';
const FLAME = '#ff5b2e';

interface FloatSpec { amp: number; speed: number; phase: number; yaw: number; sway: number; turn: number; roll: number }
let floatCounter = 0;

/**
 * Objects face the viewer and breathe: they bob, and rock a few degrees
 * around their resting pose. `turn` (full spins) is reserved for things that
 * read from every side — coins, rings, atoms.
 */
function floater(object: Object3D, spec: Partial<FloatSpec> = {}): Object3D {
  const phase = (floatCounter++ * 2.399) % (Math.PI * 2);
  object.userData.float = {
    amp: 0.1, speed: 0.9, phase, yaw: 0.3, sway: 0.05, turn: 0, roll: 0, ...spec,
    y0: object.position.y, ry0: object.rotation.y, rx0: object.rotation.x, rz0: object.rotation.z,
  };
  return object;
}

function at<T extends Object3D>(object: T, x: number, y: number, z = 0, scale = 1): T {
  object.position.set(x, y, z);
  object.scale.setScalar(scale);
  return object;
}

function pose<T extends Object3D>(object: T, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): T {
  object.position.set(x, y, z);
  object.rotation.set(rx, ry, rz);
  return object;
}

function tickFloaters(root: Object3D, time: number, reduced: boolean): void {
  root.traverse((object) => {
    const spec = object.userData.float as (FloatSpec & { y0: number; ry0: number; rx0: number; rz0: number }) | undefined;
    if (!spec) return;
    if (reduced) {
      object.position.y = spec.y0;
      object.rotation.set(spec.rx0, spec.ry0, spec.rz0);
      return;
    }
    object.position.y = spec.y0 + Math.sin(time * spec.speed + spec.phase) * spec.amp;
    object.rotation.y = spec.ry0 + Math.sin(time * spec.speed * 0.55 + spec.phase * 1.7) * spec.yaw + time * spec.turn;
    object.rotation.x = spec.rx0 + Math.sin(time * spec.speed * 0.6 + spec.phase) * spec.sway;
    object.rotation.z = spec.rz0 + time * spec.roll;
  });
}

function animateDoddly(mascot: Group, time: number, reduced: boolean): void {
  const { eyes, tip } = mascot.userData as { eyes: Group; tip: Object3D };
  if (reduced) return;
  const blink = time % 3.6;
  const lid = blink > 3.42 ? Math.sin(((blink - 3.42) / 0.18) * Math.PI) : 0;
  eyes.scale.y = 1 - lid * 0.92;
  tip.scale.set(1 + Math.sin(time * 9) * 0.08, 1 + Math.sin(time * 7.3) * 0.16, 1 + Math.cos(time * 8.1) * 0.08);
  mascot.rotation.z = Math.sin(time * 1.1) * 0.04;
}

function base(radius: number, update?: (time: number, reduced: boolean) => void, lift = 0): StageScene {
  const root = new Group();
  root.position.y = lift;
  const halo = haloPlane(radius * 3.6, radius * 3.6, 0.3);
  halo.position.z = -radius * 1.1;
  root.add(halo);
  return {
    root,
    radius,
    update(time, reduced) {
      tickFloaters(root, time, reduced);
      update?.(time, reduced);
    },
  };
}

function shadows(root: Group, y: number, width = 1.2, opacity = 0.2): void {
  const shadow = contactShadow(1, opacity);
  shadow.position.set(0, y, 0);
  shadow.scale.set(width, 0.3, 1);
  root.add(shadow);
}

const star = (color: string, size: number, x: number, y: number, z = -0.2, roll = 0.5) =>
  floater(pose(sparkle(color, size), x, y, z, 0, 0, 0), { amp: 0.09, yaw: 0.12, roll });

/* ---------------------------------------------------------------- scenes */

function landing(accent: string): StageScene {
  const pop = tint(accent, 0.5);
  const mascot = at(doddly(), 0, -0.5, 0.2, 1.55);
  const scene = base(2.9, (time, reduced) => {
    animateDoddly(mascot, time, reduced);
    if (!reduced) mascot.position.y = -0.5 + Math.sin(time * 1.2) * 0.08;
  });
  scene.root.add(
    mascot,
    floater(pose(book(pop, FLAME), -2.15, 0.9, -0.3, 0.5, 0.5, 0.15), { amp: 0.13, yaw: 0.35 }),
    floater(pose(pencil(GOLD), 2.2, 1.0, -0.2, 0, 0, -0.55), { amp: 0.15, yaw: 0.5 }),
    floater(pose(gradCap(GOLD), 2.0, -1.25, 0.1, 0.25, -0.3, 0.1), { amp: 0.12, yaw: 0.4 }),
    floater(at(coin(), -2.05, -1.2, 0.4, 0.7), { amp: 0.14, turn: 1.1 }),
    star(WHITE, 0.32, -1.25, 2.0, -0.5),
    star(GOLD, 0.22, 1.3, 2.15, -0.4, -0.6),
    star(LIME, 0.18, 1.25, -2.1, 0.1, 0.7),
    floater(at(ring(0.34, 0.08, WHITE), -2.6, -0.15, -0.8), { amp: 0.1, turn: 0.6 }),
    floater(at(blob(0.16, WHITE), 2.65, 0.1, -1), { amp: 0.14, turn: 0.2 }),
  );
  shadows(scene.root, -2.2, 1.4, 0.16);
  return scene;
}

function welcome(accent: string): StageScene {
  const pop = tint(accent, 0.5);
  const mascot = at(doddly(), 0, -0.5, 0, 1.5);
  const scene = base(2.6, (time, reduced) => {
    animateDoddly(mascot, time, reduced);
    if (!reduced) mascot.position.y = -0.5 + Math.sin(time * 1.2) * 0.08;
  });
  scene.root.add(
    mascot,
    floater(pose(book(pop, FLAME), -2.0, 0.55, 0, 0.5, 0.5, 0.12), { amp: 0.16, speed: 1.2, yaw: 0.35, phase: 0 }),
    floater(at(bulb(), 2.0, 0.8, 0.1, 0.62), { amp: 0.18, speed: 1.1, yaw: 0.4, phase: 2.1 }),
    floater(at(coin(), 1.55, -1.35, 0.3, 0.55), { amp: 0.14, turn: 1.2, phase: 4.2 }),
    star(GOLD, 0.3, -1.45, 1.85, -0.3),
    star(WHITE, 0.2, 1.5, 1.9, -0.3, -0.6),
  );
  shadows(scene.root, -2.1, 1.3, 0.16);
  return scene;
}

function home(accent: string): StageScene {
  const pop = tint(accent, 0.5);
  const mascot = at(doddly(), 0.2, -0.5, 0.2, 1.45);
  const scene = base(2.3, (time, reduced) => animateDoddly(mascot, time, reduced), 0.3);
  scene.root.add(
    mascot,
    floater(pose(book(pop, FLAME), -1.7, -0.95, 0.4, 0.5, 0.5, 0.12), { amp: 0.11, yaw: 0.35 }),
    star(GOLD, 0.3, -1.4, 1.4),
    floater(at(coin(), 1.65, 0.95, 0.1, 0.58), { amp: 0.14, turn: 1.2 }),
    floater(at(ring(0.27, 0.07, WHITE), 1.7, -0.85, -0.3), { amp: 0.12, turn: 0.7 }),
    floater(at(blob(0.15, WHITE), -1.9, 0.4, -0.7), { amp: 0.15, turn: 0.2 }),
  );
  shadows(scene.root, -1.95, 1.2);
  return scene;
}

function mission(accent: string): StageScene {
  const pop = tint(accent, 0.5);
  const cap = at(gradCap(GOLD), 0, 0.1, 0, 1.6);
  const scene = base(2.1, (time, reduced) => {
    const tassel = (cap.userData as { tassel: Group }).tassel;
    if (reduced) return;
    tassel.rotation.z = Math.sin(time * 2.4) * 0.28;
  });
  scene.root.add(
    floater(cap, { amp: 0.11, yaw: 0.4 }),
    floater(at(coin(), 1.45, -0.8, 0.3, 0.62), { amp: 0.14, turn: 1.2 }),
    floater(pose(pencil(pop), -1.45, -0.5, 0.2, 0, 0, 0.5), { amp: 0.12, yaw: 0.5 }),
    star(WHITE, 0.28, -1.15, 1.25),
    star(GOLD, 0.2, 1.25, 1.2, -0.2, -0.6),
  );
  shadows(scene.root, -1.35, 1.3);
  return scene;
}

function lesson(accent: string): StageScene {
  const pop = tint(accent, 0.5);
  const lamp = at(bulb(), 0.1, 0.1, 0, 1.6);
  const scene = base(2.1, (time, reduced) => {
    const core = (lamp.userData as { core: Object3D }).core;
    (core as any).material.emissiveIntensity = reduced ? 2.2 : 2.3 + Math.sin(time * 3) * 0.6;
  });
  scene.root.add(
    floater(lamp, { amp: 0.1, yaw: 0.35 }),
    floater(pose(book(pop, FLAME), -1.4, -1.0, 0.4, 0.5, 0.5, 0.1), { amp: 0.1, yaw: 0.35 }),
    star(WHITE, 0.26, 1.45, 1.15),
    star(GOLD, 0.2, -1.25, 1.15, -0.2, -0.7),
  );
  shadows(scene.root, -1.75, 1.1);
  return scene;
}

function sprint(accent: string): StageScene {
  const pop = tint(accent, 0.5);
  const watch = at(stopwatch(FLAME), 0, -0.05, 0, 1.45);
  const spark = at(bolt(GOLD), 1.45, 0.95, 0.1, 0.62);
  const scene = base(2.1, (time, reduced) => {
    const hand = (watch.userData as { hand: Group }).hand;
    hand.rotation.z = reduced ? -0.8 : -time * 1.6;
  });
  scene.root.add(
    floater(watch, { amp: 0.09, yaw: 0.3 }),
    floater(spark, { amp: 0.14, yaw: 0.5 }),
    floater(pose(capsule(0.6, 0.13, pop), -1.5, -0.95, -0.2, 0, 0, 0.9), { amp: 0.14, yaw: 0.4 }),
    star(WHITE, 0.24, -1.35, 1.1),
  );
  shadows(scene.root, -1.5, 1.2);
  return scene;
}

function mocks(accent: string): StageScene {
  const pop = tint(accent, 0.5);
  const board = at(clipboard(pop), -0.1, 0, 0, 1.45);
  const scene = base(2.15, (time, reduced) => {
    const checks = (board.userData as { checks: Group }).checks;
    checks.children.forEach((row, index) => {
      const progress = reduced ? 1 : MathUtils.clamp((time - 0.6 - index * 0.45) / 0.4, 0, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      row.scale.setScalar(0.6 + eased * 0.4);
      row.position.x = (1 - eased) * 0.5;
    });
  });
  scene.root.add(
    floater(board, { amp: 0.08, yaw: 0.3 }),
    floater(pose(pencil(GOLD), 1.45, -0.3, 0.4, 0, 0, -0.35), { amp: 0.12, yaw: 0.5 }),
    star(LIME, 0.24, -1.4, 1.25),
  );
  shadows(scene.root, -1.55, 1.2);
  return scene;
}

function cards(accent: string): StageScene {
  const pop = tint(accent, 0.5);
  const stack = at(cardStack(pop), 0, -0.05, 0, 1.7);
  const scene = base(2.1, (time, reduced) => {
    const items = (stack.userData as { cards: Group[] }).cards;
    if (reduced) return;
    items.forEach((card, index) => {
      const wave = Math.sin(time * 1.3 - index * 0.7);
      card.position.y = (index * 0.075 - 0.1) + Math.max(0, wave) * 0.09 * (index + 1) * 0.4;
      card.rotation.z = wave * 0.05 * (index - 1.5);
    });
  });
  stack.rotation.set(0.55, -0.35, 0.1);
  scene.root.add(
    floater(stack, { amp: 0.1, yaw: 0.25 }),
    star(GOLD, 0.28, -1.55, 1.05),
    star(WHITE, 0.2, 1.55, 0.85, -0.2, -0.7),
    floater(at(blob(0.17, pop), 1.5, -1.05, -0.2), { amp: 0.14, turn: 0.2 }),
  );
  shadows(scene.root, -1.35, 1.4);
  return scene;
}

function mistakes(accent: string): StageScene {
  const pop = tint(accent, 0.5);
  const aim = at(target(FLAME), 0, 0, 0, 1.5);
  const scene = base(2.1, (time, reduced) => {
    if (reduced) return;
    aim.rotation.z = Math.sin(time * 1.5) * 0.08;
  });
  scene.root.add(
    floater(aim, { amp: 0.08, yaw: 0.3 }),
    star(LIME, 0.26, -1.45, 1.15),
    floater(at(ring(0.26, 0.07, pop), 1.55, -0.95, -0.2), { amp: 0.12, turn: 0.7 }),
  );
  shadows(scene.root, -1.6, 1.2);
  return scene;
}

function reading(accent: string): StageScene {
  const pop = tint(accent, 0.5);
  const stack = at(bookStack(pop), 0, -0.25, 0, 1.4);
  const lamp = at(bulb(), 1.4, 1.0, 0.1, 0.62);
  const scene = base(2.2, (time, reduced) => {
    const core = (lamp.userData as { core: Object3D }).core;
    (core as any).material.emissiveIntensity = reduced ? 2.2 : 2.3 + Math.sin(time * 2.6) * 0.6;
  });
  scene.root.add(
    floater(stack, { amp: 0.07, yaw: 0.3 }),
    floater(lamp, { amp: 0.14, yaw: 0.4 }),
    star(GOLD, 0.24, -1.5, 1.1),
  );
  shadows(scene.root, -1.5, 1.4);
  return scene;
}

function discuss(accent: string): StageScene {
  const pop = tint(accent, 0.45);
  const bubbles = at(speechBubbles(pop), 0, 0, 0, 1.45);
  const scene = base(2.1, (time, reduced) => {
    const { left, right } = bubbles.userData as { left: Group; right: Group };
    if (reduced) return;
    left.position.y = 0.26 + Math.sin(time * 1.6) * 0.07;
    right.position.y = -0.4 + Math.sin(time * 1.6 + 1.6) * 0.07;
  });
  scene.root.add(
    bubbles,
    star(GOLD, 0.26, 1.55, 1.15),
    floater(at(blob(0.17, WHITE), -1.55, -0.95, -0.2), { amp: 0.14, turn: 0.2 }),
  );
  shadows(scene.root, -1.5, 1.3);
  return scene;
}

function progress(accent: string): StageScene {
  const pop = tint(accent, 0.5);
  const chart = at(bars([0.34, 0.52, 0.46, 0.74, 1], GOLD, pop), 0, -0.1, 0, 1.2);
  const scene = base(2.3, (time, reduced) => {
    const items = (chart.userData as { bars: Object3D[] }).bars;
    items.forEach((bar, index) => {
      const progress = reduced ? 1 : MathUtils.clamp((time - 0.25 - index * 0.13) / 0.8, 0, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      bar.scale.y = Math.max(0.001, eased);
    });
  });
  chart.rotation.y = -0.5;
  scene.root.add(
    chart,
    floater(at(trophy(), 1.75, 1.0, 0.2, 0.55), { amp: 0.1, turn: 0.6 }),
    star(GOLD, 0.24, -1.7, 1.1),
  );
  shadows(scene.root, -1.45, 1.9);
  return scene;
}

function profile(accent: string): StageScene {
  const pop = tint(accent, 0.5);
  const cup = at(trophy(), 0, -0.3, 0, 1.6);
  const scene = base(2.1);
  scene.root.add(
    floater(cup, { amp: 0.1, turn: 0.5 }),
    floater(at(coin(), -1.45, 0.9, 0.2, 0.6), { amp: 0.14, turn: 1.2 }),
    star(WHITE, 0.28, 1.45, 1.1),
    star(GOLD, 0.2, 1.5, -0.85, -0.2, -0.7),
    floater(at(ring(0.24, 0.065, pop), -1.5, -0.9, -0.2), { amp: 0.12, turn: 0.7 }),
  );
  shadows(scene.root, -1.4, 1.1);
  return scene;
}

function code(accent: string): StageScene {
  const pop = tint(accent, 0.5);
  const pointer = at(cursor(FLAME), 1.45, -1.05, 0.7, 0.75);
  const scene = base(2.25, (time, reduced) => {
    if (reduced) return;
    pointer.position.y = -1.05 + Math.sin(time * 2.2) * 0.2;
    pointer.position.x = 1.45 + Math.cos(time * 1.1) * 0.1;
  });
  scene.root.add(
    floater(at(codeBrackets(pop), 0.1, 0.05, 0, 1.4), { amp: 0.1, yaw: 0.3 }),
    pointer,
    floater(pose(browserWindow(pop), -1.7, 1.1, -0.3, 0.1, 0.35, -0.08), { amp: 0.12, yaw: 0.3 }),
    star(LIME, 0.22, 1.6, 1.2),
  );
  shadows(scene.root, -1.5, 1.4);
  return scene;
}

function ai(accent: string): StageScene {
  const pop = tint(accent, 0.5);
  const network = at(neuralCluster(pop), 0, 0, 0, 1.45);
  const scene = base(2.2, (time, reduced) => {
    const nodes = (network.userData as { nodes: Object3D[] }).nodes;
    if (reduced) return;
    nodes.forEach((node, index) => {
      node.scale.setScalar(1 + Math.max(0, Math.sin(time * 2.4 - index * 0.9)) * 0.32);
    });
  });
  scene.root.add(
    floater(network, { amp: 0.07, turn: 0.22 }),
    floater(at(tensorCubes(pop), 1.6, 1.0, -0.3, 0.6), { amp: 0.12, turn: 0.5 }),
    star(WHITE, 0.24, -1.55, 1.05),
  );
  shadows(scene.root, -1.6, 1.2);
  return scene;
}

function exam(accent: string): StageScene {
  const pop = tint(accent, 0.5);
  const model = at(atom(pop), -0.1, -0.1, 0, 1.25);
  const scene = base(2.2, (time, reduced) => {
    const { orbits, electrons } = model.userData as { orbits: Group; electrons: Object3D[] };
    if (reduced) return;
    orbits.children.forEach((orbit, index) => {
      const angle = time * (1.4 + index * 0.35);
      electrons[index].position.set(Math.cos(angle) * 0.95, Math.sin(angle) * 0.95, 0);
    });
  });
  scene.root.add(
    floater(model, { amp: 0.08, yaw: 0.25 }),
    floater(pose(gradCap(GOLD), 1.7, 1.15, -0.2, 0.25, -0.3, 0.1), { amp: 0.12, yaw: 0.4 }),
    star(GOLD, 0.22, -1.6, -1.05, -0.2, -0.7),
  );
  shadows(scene.root, -1.7, 1.1);
  return scene;
}

const builders: Record<SceneKey, (accent: string) => StageScene> = {
  landing, welcome, home, mission, lesson, sprint, mocks, cards, mistakes, reading, discuss, progress, profile, code, ai, exam,
};

export function buildScene(key: SceneKey, accent: string): StageScene {
  floatCounter = 0;
  return builders[key](accent);
}

export function disposeScene(scene: StageScene): void {
  disposeTree(scene.root);
}
