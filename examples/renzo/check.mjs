import { validate } from '@openbone/core';
import { OpenBoneInstance } from '@openbone/runtime';
import { loadImage, createCanvas } from '@napi-rs/canvas';
import assert from 'node:assert/strict';
export async function checkJab(initial, contact, animation, sequence) {
  const gd = new OpenBoneInstance(initial),
    pn = new OpenBoneInstance(contact),
    anim = new OpenBoneInstance(animation);
  const guard = gd.drawList(),
    punch = pn.drawList(),
    errors = validate(anim.doc);
  const groups = ['chest', 'upperArmLeft', 'bicepsLeft', 'wrapLeft', 'fistLeft'];
  const frames = sequence?.frames ?? 90;
  const links = groups.slice(1).map((g, i) => [groups[i], g]);
  if (sequence)
    links.push(
      ['chest', 'deltoid'],
      ['deltoid', 'upperArmRight'],
      ['upperArmRight', 'wrapRight'],
      ['wrapRight', 'fistRight'],
      ['trouserLeft', 'bootLeft'],
      ['trouserRight', 'bootRight'],
    );
  const tex = {};
  for (const g of new Set(links.flat())) {
    const src = guard.find((i) => i.image.id === 'tex_' + g).image;
    const im = await loadImage(src.src),
      ctx = createCanvas(im.width, im.height).getContext('2d');
    ctx.drawImage(im, 0, 0);
    tex[g] = { data: ctx.getImageData(0, 0, im.width, im.height).data, w: im.width, h: im.height };
  }
  const report = {
    errors,
    frames,
    samples: frames * 2 + 1,
    inversions: 0,
    bootDrift: 0,
    subframeDrift: 0,
    minMargin: Infinity,
    guardError: 0,
    hitError: 0,
    seamError: 0,
    minSharedPixels: Array(links.length).fill(1e6),
    maxSharedPixels: Array(links.length).fill(0),
    links,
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
  anim.play(sequence?.name ?? 'Lead jab', false);
  const poses = [];
  for (let frame = 0; frame <= frames; frame += 0.5) {
    anim.advance(frame === 0 ? 0 : 1 / 120);
    const items = anim.drawList(),
      m = {};
    assert.equal(items.length, 24);
    const feet = sequence?.motion(frame);
    const atHit = frame === (sequence ? 49 : 30);
    for (const [j, item] of items.entries()) {
      const name = item.image.id.slice(4);
      m[name] = validateTri(item);
      for (let k = 0; k < item.vertices.length; k += 2) {
        const x = animation.originX + item.vertices[k],
          y = animation.originY - item.vertices[k + 1];
        report.minMargin = Math.min(report.minMargin, x, y, animation.width - x, animation.height - y);
      }
      const ref = atHit ? punch[j] : guard[j];
      const test = atHit ? 'hitError' : frame === 0 ? 'guardError' : frame === frames ? 'seamError' : '';
      const foot = feet?.[name === 'bootLeft' ? 'left' : 'right'];
      const planted = name.startsWith('boot') && (!foot || foot.lift === 0);
      if (test || planted) {
        for (let k = 0; k < item.vertices.length; k++) {
          const a = k - (k % 2),
            offset = k % 2;
          const base =
            ref.vertices.length === item.vertices.length
              ? ref.vertices[k]
              : ref.vertices[offset] +
                item.uvs[a] * (ref.vertices[2 + offset] - ref.vertices[offset]) +
                item.uvs[a + 1] * (ref.vertices[6 + offset] - ref.vertices[offset]);
          const delta = offset === 0 ? (atHit && feet ? 56 : planted && foot ? foot.x : 0) : 0;
          const d = Math.abs(base + delta - item.vertices[k]);
          if (test) report[test] = Math.max(d, report[test]);
          if (planted) {
            const key = sequence && !Number.isInteger(frame) ? 'subframeDrift' : 'bootDrift';
            report[key] = Math.max(d, report[key]);
          }
        }
      }
    }
    for (let j = 0; j < links.length; j++) {
      const n = m[links[j][0]].intersection(m[links[j][1]]).size;
      report.minSharedPixels[j] = Math.min(report.minSharedPixels[j], n);
      report.maxSharedPixels[j] = Math.max(report.maxSharedPixels[j], n);
    }
    if (Number.isInteger(frame)) {
      if (sequence) {
        const centers = {};
        for (const part of ['fistLeft', 'fistRight', 'bootLeft', 'bootRight', 'belt']) {
          const v = items.find((i) => i.image.id === 'tex_' + part).vertices;
          centers[part] = [animation.originX + (v[0] + v[4]) / 2, animation.originY - (v[1] + v[5]) / 2];
        }
        poses.push(centers);
        continue;
      }
      const fist = items.find((i) => i.image.id === 'tex_fistLeft').vertices;
      poses.push([frame, 201 + (fist[0] + fist[4]) * 0.5, 196 - (fist[1] + fist[5]) * 0.5]);
    }
  }
  assert(
    !errors.length &&
      !report.inversions &&
      report.minMargin > 0 &&
      report.bootDrift < 0.01 &&
      report.subframeDrift < 0.05 &&
      report.minSharedPixels.every((x) => x > 5) &&
      report.hitError < 0.01 &&
      report.guardError < 0.01 &&
      report.seamError < 0.01,
    JSON.stringify(report),
  );
  return { report, poses };
}
