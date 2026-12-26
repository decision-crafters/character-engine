import { parseDocument } from '@openbone/core';
import { OpenBoneInstance } from '@openbone/runtime';
import type { Box } from './types.ts';
import { readFile } from 'node:fs/promises';

// Sample the deformed mesh, including parent rotations and secondary motion.
// Coordinates are artboard pixels relative to the rig origin, positive Y down.
export async function sampleRig(file: string, parts: string[], count: number) {
  const doc = parseDocument(await readFile(file));
  const anim = new OpenBoneInstance(doc);
  anim.play(doc.animations[0].name, false);
  return Array.from({ length: count }, (_, i) => {
    if (i) anim.advance(1 / doc.fps);
    const list = anim.drawList();
    const result: Record<string, Box> = {};
    for (const part of parts) {
      const item = list.find((x) => x.image?.id === 'tex_' + part);
      if (!item) throw Error('Missing collision layer ' + part);
      const x = [],
        y = [];
      for (let j = 0; j < item.vertices.length; j += 2) {
        x.push(item.vertices[j]);
        y.push(-item.vertices[j + 1]);
      }
      result[part] = [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
    }
    return result;
  });
}
export function translate(box: Box, x: number, y: number): Box {
  return box.map((v, i) => Math.round(v + (i % 2 ? y : x))) as Box;
}
