/**
 * Suggested Builds catalog (Phase 2): curated seeds across all worlds.
 * Suggestions are starting points only — `POST /api/builds/projects/propose`
 * still designs a project-native arc (runtime planner preferred, local
 * archetype templates as the offline floor), so two learners starting from
 * the same card diverge via their ADRs, code and misconceptions.
 */
import type { BuildInspectorMode, BuildRuntimeKind } from './schemas.js';

export interface BuildCatalogEntry {
  id: string;
  title: string;
  pitch: string;
  world: string;
  runtime: BuildRuntimeKind;
  inspectorMode: BuildInspectorMode;
  minutes: number;
  milestoneCount: number;
  fileCount: number;
  treePreview: string[];
  concepts: string[];
  promptSeed: string;
}

export const BUILD_CATALOG: BuildCatalogEntry[] = [
  {
    id: 'dispatch-backend',
    title: 'Dispatch Backend',
    pitch: 'State machine, geo matching and atomic assignment behind HTTP routes — with a live API + DB inspector to poke it.',
    world: 'web-dev',
    runtime: 'typescript',
    inspectorMode: 'api_db',
    minutes: 90,
    milestoneCount: 5,
    fileCount: 9,
    treePreview: ['src/', '  domain.ts', '  db/ (client, seed)', '  services/ (matching, pricing)', '  routes/ (drivers, jobs)', '  main.ts', 'tests/'],
    concepts: ['SQLite schema', 'matching rules', 'HTTP contracts', 'optimistic locking'],
    promptSeed: 'Build a dispatch backend: drivers and jobs in SQLite, nearest-driver matching with capped surge pricing, HTTP routes, and a concurrency-safe assignment flow.',
  },
  {
    id: 'mini-redis',
    title: 'Mini-Redis',
    pitch: 'RESP wire protocol, streaming parser, TTL keyspace, AOF crash replay and LRU eviction — a systems engine from zero.',
    world: 'gate-cs',
    runtime: 'python',
    inspectorMode: 'protocol',
    minutes: 120,
    milestoneCount: 6,
    fileCount: 8,
    treePreview: ['protocol/ (resp.py)', 'store/ (keyspace.py)', 'persistence/ (aof.py)', 'eviction/ (policy.py)', 'server.py', 'tests/'],
    concepts: ['RESP', 'streaming parsers', 'TTL', 'AOF durability', 'LRU eviction'],
    promptSeed: 'Build a mini Redis in Python: RESP parser, string keyspace with TTL, PING/SET/GET/INCR commands, AOF persistence with crash replay, and LRU eviction.',
  },
  {
    id: 'micro-gpt',
    title: 'Micro-GPT',
    pitch: 'Byte-level BPE, a scalar autograd engine, causal attention and a training loop whose loss curve you watch fall.',
    world: 'ai-ml',
    runtime: 'python',
    inspectorMode: 'metrics',
    minutes: 150,
    milestoneCount: 6,
    fileCount: 7,
    treePreview: ['tokenizer/ (bpe.py)', 'autograd/ (engine.py)', 'model/ (attention, block)', 'train/ (train.py)', 'docs/', 'tests/'],
    concepts: ['BPE tokenization', 'backprop', 'causal attention', 'transformer blocks'],
    promptSeed: 'Build a micro GPT in Python from scratch: byte-level BPE tokenizer, scalar autograd, causal attention, one transformer block, and a tiny training loop.',
  },
  {
    id: 'raytracer',
    title: 'Raytracer',
    pitch: 'Vectors, ray–sphere intersection and diffuse shading rendered live in the preview — math you can see.',
    world: 'web-dev',
    runtime: 'typescript',
    inspectorMode: 'preview',
    minutes: 75,
    milestoneCount: 5,
    fileCount: 7,
    treePreview: ['src/', '  core/ (vec, color)', '  scene/ (scene.ts)', '  render/ (render, shade, ppm)', '  main.ts', 'tests/'],
    concepts: ['vector math', 'ray casting', 'Lambertian shading', 'PPM'],
    promptSeed: 'Build a raytracer in TypeScript: vector core, ray-sphere intersection, a pixel-buffer render loop, diffuse shading and PPM export, with a live canvas preview.',
  },
  {
    id: 'mini-git',
    title: 'Mini-Git',
    pitch: 'Content-addressed objects, canonical trees, diff and three-way merge — version control as a small, honest machine.',
    world: 'gate-cs',
    runtime: 'typescript',
    inspectorMode: 'none',
    minutes: 80,
    milestoneCount: 4,
    fileCount: 5,
    treePreview: ['src/', '  objects/ (hash, store)', '  diff/ (treeDiff)', '  refs/ (branches)', 'docs/', 'tests/'],
    concepts: ['content addressing', 'canonical serialization', 'tree diff', 'three-way merge'],
    promptSeed: 'Build a mini Git in TypeScript: content-addressed blob/tree object store, tree diff, and branch merge with precise conflict reporting.',
  },
];

export function catalogEntry(id: string | null | undefined): BuildCatalogEntry | null {
  if (!id) return null;
  return BUILD_CATALOG.find((entry) => entry.id === id) || null;
}

export function catalogForWorld(world: string | null | undefined): BuildCatalogEntry[] {
  const wanted = String(world || '').toLowerCase();
  if (!wanted) return BUILD_CATALOG;
  const own = BUILD_CATALOG.filter((entry) => entry.world === wanted);
  const rest = BUILD_CATALOG.filter((entry) => entry.world !== wanted);
  return [...own, ...rest];
}
