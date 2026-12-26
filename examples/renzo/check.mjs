import { validate } from '@openbone/core';
import { OpenBoneInstance } from '@openbone/runtime';
import { loadImage, createCanvas } from '@napi-rs/canvas';
import assert from 'node:assert/strict';
export async function checkJab(initial, contact, animation) {
  const gd = new OpenBoneInstance(initial),
    pn = new OpenBoneInstance(contact),
    anim = new OpenBoneInstance(animation);
  const guard = gd.drawList(),
    punch = pn.drawList(),
    errors = validate(anim.doc);
  const groups = ['chest', 'upperArmLeft', 'bicepsLeft', 'wrapLeft', 'fistLeft'];
  const tex = {};
  for (const g of groups) {
    const src = guard.find((i) => i.image.id === 'tex_' + g).image;
    const im = await loadImage(src.src),
      ctx = createCanvas(im.width, im.height).getContext('2d');
    ctx.drawImage(im, 0, 0);
    tex[g] = { data: ctx.getImageData(0, 0, im.width, im.height).data, w: im.width, h: im.height };
  }
  const report = {
    errors,
    frames: 90,
    samples: 181,
    inversions: 0,
    bootDrift: 0,
    guardError: 0,
    hitError: 0,
    seamError: 0,
    minSharedPixels: Array(4).fill(1e6),
    maxSharedPixels: [0, 0, 0, 0],
  };
  function validateTri(item) {
    const uv = item.uvs,
      v = item.vertices,
      ind = item.indices;
    const src = tex[item.image.id.slice(4)];
    const mask = new Set();
    for (let j = 0; j < ind.length; j += 3) {
      const a = ind[j] * 2,
        b = ind[j + 1] * 2,
        c = ind[j + 2] * 2;
      const dx = v[b] - v[a],
        dy = v[b + 1] - v[a + 1],
        ex = v[c] - v[a],
        ey = v[c + 1] - v[a + 1];
      const det = dx * ey - dy * ex;
      if (
        ((uv[b] - uv[a]) * (uv[c + 1] - uv[a + 1]) - (uv[b + 1] - uv[a + 1]) * (uv[c] - uv[a])) * det >=
        0
      )
        report.inversions++;
      if (!src) continue;
      const x0 = Math.min(v[a], v[b], v[c]),
        x1 = Math.max(v[a], v[b], v[c]),
        y0 = Math.min(v[a + 1], v[b + 1], v[c + 1]),
        y1 = Math.max(v[a + 1], v[b + 1], v[c + 1]);
      for (let y = Math.ceil(y0); y <= y1; y++)
        for (let x = Math.ceil(x0); x <= x1; x++) {
          const u = ((x - v[a]) * ey - (y - v[a + 1]) * ex) / det,
            l = (dx * (y - v[a + 1]) - dy * (x - v[a])) / det;
          if (u < 0 || l < 0 || u + l > 1) continue;
          const p = Math.floor(src.w * (uv[a] + (uv[b] - uv[a]) * u + (uv[c] - uv[a]) * l));
          const q = Math.floor(
            src.h * (uv[a + 1] + (uv[b + 1] - uv[a + 1]) * u + (uv[c + 1] - uv[a + 1]) * l),
          );
          if (src.data[4 * (q * src.w + p) + 3] > 128) mask.add(y * 1024 + x);
        }
    }
    return mask;
  }
  anim.play('Lead jab', false);
  const poses = [];
  for (let frame = 0; frame <= 90; frame += 0.5) {
    anim.advance(frame === 0 ? 0 : 1 / 120);
    const items = anim.drawList(),
      m = {};
    assert.equal(items.length, 24);
    for (const [j, item] of items.entries()) {
      const name = item.image.id.slice(4);
      m[name] = validateTri(item);
      const ref = frame === 30 ? punch[j] : guard[j];
      const test =
        frame === 30 ? 'hitError' : frame === 0 ? 'guardError' : frame === 90 ? 'seamError' : '';
      if (test || name.startsWith('boot')) {
        for (let k = 0; k < item.vertices.length; k++) {
          const a = k - (k % 2),
            offset = k % 2;
          const base =
            ref.vertices.length === item.vertices.length
              ? ref.vertices[k]
              : ref.vertices[offset] +
                item.uvs[a] * (ref.vertices[2 + offset] - ref.vertices[offset]) +
                item.uvs[a + 1] * (ref.vertices[6 + offset] - ref.vertices[offset]);
          const d = Math.abs(base - item.vertices[k]);
          if (test) report[test] = Math.max(d, report[test]);
          if (name.startsWith('boot')) report.bootDrift = Math.max(d, report.bootDrift);
        }
      }
    }
    for (let j = 0; j < 4; j++) {
      const n = m[groups[j]].intersection(m[groups[j + 1]]).size;
      report.minSharedPixels[j] = Math.min(report.minSharedPixels[j], n);
      report.maxSharedPixels[j] = Math.max(report.maxSharedPixels[j], n);
    }
    if (Number.isInteger(frame)) {
      const fist = items.find((i) => i.image.id === 'tex_fistLeft').vertices;
      poses.push([frame, 201 + (fist[0] + fist[4]) * 0.5, 196 - (fist[1] + fist[5]) * 0.5]);
    }
  }
  assert(
    !errors.length &&
      !report.inversions &&
      report.bootDrift < 0.01 &&
      report.minSharedPixels.every((x) => x > 5) &&
      report.hitError < 0.01 &&
      report.guardError < 0.01 &&
      report.seamError < 0.01,
  );
  return { report, poses };
}
