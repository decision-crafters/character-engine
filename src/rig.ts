import { createCanvas, loadImage } from '@napi-rs/canvas';
import {
  applyAutoRig,
  createDocument,
  DocumentStore,
  planAutoRig,
  validate,
  type AutoRigPlan,
  type PartMask,
} from '@openbone/core';
import { OpenBoneInstance } from '@openbone/runtime';
import { readFile, realpath } from 'node:fs/promises';
import path from 'node:path';

export interface Layer {
  id: string;
  name: string;
  file: string;
  x: number;
  y: number;
  /** Joint and tip in full artboard units, top-left origin. */
  bone?: [number, number, number, number];
}
export interface Character {
  name: string;
  width: number;
  height: number;
  density: number;
  layers: Layer[];
  parents?: Record<string, string>;
}

// Parent overrides use artwork ids. OpenBone's plan uses slot ids and bone names.
// Sort after reparenting since applyAutoRig expects parents to exist first.
export function reparent(plan: AutoRigPlan, parents: Record<string, string>) {
  const bySlot = new Map(plan.bones.map((b) => [b.slot, b]));
  const byName = new Map(plan.bones.map((b) => [b.name, b]));
  for (const [child, parent] of Object.entries(parents)) {
    const c = bySlot.get('s_' + child),
      p = bySlot.get('s_' + parent);
    if (!c || !p) throw Error('Unknown attachment pair ' + child + ' -> ' + parent);
    c.parent = p.name;
  }
  const visiting = new Set<string>(),
    done = new Set<string>();
  const ordered: AutoRigPlan['bones'] = [];
  function visit(b: AutoRigPlan['bones'][number]) {
    if (done.has(b.name)) return;
    if (visiting.has(b.name)) throw Error('Cyclic parent rules at ' + b.name);
    visiting.add(b.name);
    const parent = byName.get(b.parent);
    if (parent) visit(parent);
    visiting.delete(b.name);
    done.add(b.name);
    ordered.push(b);
  }
  plan.bones.forEach(visit);
  plan.bones = ordered;
}

export async function rig(file: string) {
  const root = await realpath(path.dirname(file));
  const cfg: Character = JSON.parse(await readFile(file, 'utf8'));
  const { width, height, density, layers } = cfg;
  if (
    ![width, height, density].every((v) => Number.isInteger(v) && v > 0) ||
    !Array.isArray(layers) ||
    !layers.length ||
    !cfg.name
  )
    throw Error('Expected a named character, positive dimensions, density and layers');
  const store = new DocumentStore(
    createDocument(cfg.name, { width, height, originX: width / 2, originY: height / 2 }),
  );
  const artworkWarnings: string[] = [];
  if (layers.length === 1)
    artworkWarnings.push(
      'One layer moves as one piece. Export separate PNGs for parts that need independent motion.',
    );
  const masks = new Map<string, PartMask>();
  const names = new Set<string>();
  for (const layer of layers) {
    const { id, name, x, y } = layer,
      tex = 'tex_' + id;
    if (
      !/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(id) ||
      masks.has(tex) ||
      !name ||
      names.has(name) ||
      ![x, y].every(Number.isFinite)
    )
      throw Error('Invalid or duplicate layer ' + id);
    names.add(name);
    const filename = await realpath(path.resolve(root, layer.file));
    if (!filename.startsWith(root + path.sep) || !filename.endsWith('.png'))
      throw Error('Use a local PNG in the character directory');
    const png = await readFile(filename);
    const img = await loadImage(png),
      w = img.width,
      h = img.height;
    const ctx = createCanvas(w, h).getContext('2d');
    ctx.drawImage(img, 0, 0);
    const rgba = ctx.getImageData(0, 0, w, h).data;
    const alpha = Uint8Array.from({ length: w * h }, (_, i) => rgba[i * 4 + 3]);
    if (!alpha.some((a) => a > 32)) throw Error('Empty layer ' + id);
    if (alpha.every((a) => a === 255))
      artworkWarnings.push(
        layer.file + ' is fully opaque. Check for a background rectangle around this part.',
      );
    masks.set(tex, { alpha, width: w, height: h });
    store.apply('addImage', {
      id: tex,
      name,
      src: 'data:image/png;base64,' + png.toString('base64'),
      width: w,
      height: h,
    });
    store.apply('addSlot', { name, bone: 'root', id: 's_' + id });
    store.apply('addRegion', {
      slot: 's_' + id,
      image: tex,
      width: w / density,
      height: h / density,
      x: x + w / (2 * density) - width / 2,
      y: height / 2 - y - h / (2 * density),
    });
  }
  const draw = () => new OpenBoneInstance(store.doc).drawList();
  const before = draw();
  // In folded guards the hand can touch the face or chest. Give authored
  // joints priority over overlap, and avoid IK targets at stale inferred ankles.
  const authored = layers.some((l) => l.bone !== undefined);
  const plan = planAutoRig(store.doc, { masks, details: 'bones', ik: !authored });
  if (authored) {
    const bySlot = new Map(plan.bones.map((b) => [b.slot, b]));
    for (const { id, bone } of layers) {
      if (!Array.isArray(bone) || bone.length !== 4 || !bone.every(Number.isFinite))
        throw Error('Supply four finite bone coordinates for every layer. Check ' + id);
      const [x, y, tx, ty] = bone;
      const length = Math.hypot(tx - x, ty - y);
      if (!(length > 0) || !Number.isFinite(length)) throw Error('Invalid bone length for ' + id);
      const b = bySlot.get('s_' + id)!;
      b.x = x - width / 2;
      b.y = height / 2 - y;
      b.rotation = (Math.atan2(y - ty, tx - x) * 180) / Math.PI;
      b.length = length;
    }
  }
  reparent(plan, cfg.parents ?? {});
  const stats = applyAutoRig(store, plan);
  const issues = validate(store.doc);
  if (issues.length) throw Error(JSON.stringify(issues));
  const after = draw();
  if (after.length !== layers.length || stats.slots !== layers.length)
    throw Error('Missing layers after binding');
  let maxDrift = 0;
  after.forEach((item, i) => {
    if (item.image?.id !== before[i].image?.id) throw Error('Layer order changed during rigging');
    item.vertices.forEach((v, k) => {
      maxDrift = Math.max(maxDrift, Math.abs(v - before[i].vertices[k]));
    });
  });
  if (!(maxDrift < 0.01)) throw Error('Binding changed the setup pose');
  return {
    doc: store.doc,
    report: {
      ...stats,
      warnings: [...artworkWarnings, ...stats.warnings],
      maxDrift,
      parents: cfg.parents ?? {},
    },
  };
}
