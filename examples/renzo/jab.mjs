import { setupWorld, localFromWorld, multiply, invert } from '@openbone/core';
import { OpenBoneInstance } from '@openbone/runtime';

export function leadJab(guard, punch, sequence) {
  const doc = structuredClone(guard);
  const FPS = 60,
    N = sequence?.frames ?? 90;
  Object.assign(doc, { name: 'Renzo · Lead jab', fps: FPS, width: punch.width });
  const rest = setupWorld(guard),
    hit = setupWorld(punch);
  const view = (d) => new OpenBoneInstance(d).drawList();
  const byName = (n) => doc.skeleton.bones.find((b) => b.name === n);
  const mix = (a, b, t) => a + (b - a) * t;
  const pt = (m, x, y) => [m.a * x + m.b * y + m.x, m.c * x + m.d * y + m.y];
  const xy = (x, y) => [x - 201, 196 - y];
  const deg = (a) => (a * Math.PI) / 180;
  const angle = (m) => (Math.atan2(m.c, m.a) * 180) / Math.PI;
  const unit = { a: 1, b: 0, c: 0, d: 1, x: 0, y: 0 };
  function pivot(px, py, x, y, theta, s = 1) {
    const a = s * Math.cos(deg(theta)),
      b = s * Math.sin(deg(theta));
    return {
      a,
      b,
      c: -b,
      d: a,
      x: x - 201 - a * (px - 201) - b * (196 - py),
      y: 196 - y + b * (px - 201) - a * (196 - py),
    };
  }
  function bone(x, y, theta) {
    const a = Math.cos(deg(theta)),
      c = Math.sin(deg(theta));
    return { a, b: -c, c, d: a, x, y };
  }
  // Reuse the two meshes' UVs at both keys. Store their guard shapes in bind space.
  const meshes = [];
  for (const item of view(guard)) {
    const slot = item.slot.data;
    const key = item.attachment.name;
    const end = punch.skeleton.skins[0].attachments[slot.id][key];
    if (end.type !== 'mesh') continue;
    const start = structuredClone(end),
      inv = invert(rest.get(slot.bone));
    for (let j = 0; j < start.uvs.length; j += 2) {
      const x = item.vertices[0] + item.attachment.width * start.uvs[j];
      const y = item.vertices[1] - item.attachment.height * start.uvs[j + 1];
      [start.vertices[j], start.vertices[j + 1]] = pt(inv, x, y);
    }
    doc.skeleton.skins[0].attachments[slot.id][key] = start;
    meshes.push({ slot, key, start, end });
  }
  const clip = { id: 'jab01', name: 'Lead jab', duration: N / FPS, timelines: [], events: [] };
  if (sequence) {
    Object.assign(doc, sequence.page);
    Object.assign(clip, { id: sequence.id, name: sequence.name });
  }
  doc.animations = [clip];
  const tracks = new Map();
  function put(opts, f, value) {
    const key = [opts.target, opts.id, opts.property].join('.');
    if (!tracks.has(key)) tracks.set(key, { ...opts, keys: [] });
    const keys = tracks.get(key).keys;
    if (opts.property === 'rotation' && keys.length) {
      const prev = keys.at(-1).value;
      while (value - prev > 180) value -= 360;
      while (value - prev < -180) value += 360;
    }
    const trim = (v) => Math.round(v * 1e5) / 1e5;
    keys.push({
      time: f / FPS,
      curve: 'linear',
      value: Array.isArray(value) ? value.map(trim) : trim(value),
    });
  }
  function curve(f, points) {
    let i = points.findIndex((p) => f <= p[0]);
    if (i < 0) return points.at(-1)[1];
    if (i === 0) return points[0][1];
    const [a, l] = points[i - 1],
      [b, r] = points[i],
      q = (f - a) / (b - a);
    return mix(l, r, q * q * (3 - 2 * q));
  }
  // Chamber, sharp drive, hold on contact, then recoil and settle.
  // The wrist leads the return. The sash swings past the torso on the follow-through.
  for (let f = 0; f <= N; f++) {
    // Sample the approved jab on the sequence clock, including both returns.
    const j = sequence ? sequence.jabTime(f) : f;
    const C = (...p) => curve(j, p);
    const reach = C([0, 0], [20, 0], [30, 1], [34, 1], [49, 0]);
    const lean = C([0, 0], [10, 0], [18, -0.16], [30, 1], [34, 1], [52, -0.055], [66, 0]);
    const load = C([0, 0], [10, 0], [19, 1], [28, 0], [40, 0], [50, 0.36], [61, 0]);
    const breath = C([0, 0], [9, -1.8], [19, 0], [50, 0], [64, -2.7], [78, 1.4], [90, 0]);
    const dx = -2.8 * load,
      dy = breath + 4.1 * load;
    const returnStroke = j > 34;
    const arc = 4 * reach * (1 - reach);
    const leadX = 127 * reach + dx - 8 * load;
    const leadY = -11 * reach + dy + 1.8 * load + arc * (returnStroke ? 2.0 : -7.5);
    const roll = reach - 0.065 * arc;
    const torso = pivot(187, 207, 187 + 4 * lean + dx, 207 + dy, 13 * lean);
    const head = pivot(
      235,
      115,
      235 + 28 * lean + dx,
      115 + 10 * lean + 1.25 * dy,
      -4 * lean + 1.8 * load,
    );
    const back = pivot(175, 130, 175 + 17 * lean + dx, 130 - 4 * lean + dy, 6 * lean - 3 * load);
    const elbow = pt(back, ...xy(196, 179));
    const direct = new Map();
    function set(n, m) {
      const b = byName(n);
      direct.set(b.id, multiply(m, rest.get(b.id)));
    }
    set('torso', torso);
    set('head', head);
    set('upper_arm_r', back);
    set(
      'forearm_r',
      pivot(196, 179, 201 + elbow[0], 196 - elbow[1], -3 * lean - 7 * load + breath * 0.7),
    );
    for (const s of ['l', 'r']) {
      set('foot_' + s, unit);
      const scale = 1 - dy / 124;
      set('thigh_' + s, { ...unit, d: scale, y: (196 - 326) * (1 - scale) });
    }
    set('skirt3', pivot(211, 205, 211 + dx * 0.45, 205 + dy, 1.5 * load));
    for (const [i, n] of ['tail', 'tail2'].entries()) {
      const a = rest.get(byName(n).id),
        [tx, ty] = pt(head, a.x, a.y);
      const wind = C(
        [0, 0],
        [9, 1.8],
        [20, -3],
        [30, 7 + 2 * i],
        [34, 7 + 2 * i],
        [38, 10 + 4 * i],
        [53, -6 - 2 * i],
        [65, 3 + i],
        [80, -1],
        [90, 0],
      );
      set(n, pivot(a.x + 201, 196 - a.y, tx + 201, 196 - ty, wind));
    }
    for (const [i, n] of ['skirt', 'skirt2'].entries()) {
      const x = 211 + 10 * i,
        y = 206 - i;
      const swing = C(
        [0, 0],
        [10, -1],
        [21, -4 - i],
        [30, 11 + 4 * i],
        [34, 11 + 4 * i],
        [38, 14 + 5 * i],
        [55, -8 - i],
        [69, 4],
        [82, -1.5],
        [90, 0],
      );
      set(n, pivot(x, y, x + dx * 0.45, y + dy, swing));
    }
    set(
      'upper_arm_l',
      pivot(262, 148, 262 + 16 * lean + dx, 148 + 2 * lean + dy, -55 * reach, 1 - 0.05 * reach),
    );
    set('hand_l', pivot(310, 137, 310 + leadX, 137 + leadY, 98 * roll, 1 + 0.105 * reach));
    for (const { slot, key, start, end } of meshes) {
      const r = rest.get(slot.bone),
        e = hit.get(slot.bone);
      const wrap = slot.id === 's_wrapLeft';
      const t = wrap ? reach : reach - 0.025 * arc;
      const rot = mix(angle(r), angle(e), t);
      let m;
      if (wrap) {
        // Pivot the wrapped forearm around the wrist instead of interpolating its centre.
        const startPivot = pt(invert(r), ...xy(310, 137)),
          endPivot = pt(invert(e), ...xy(437, 126));
        const off = pt(bone(0, 0, rot), ...startPivot.map((v, i) => mix(v, endPivot[i], t)));
        const wrist = xy(310 + leadX, 137 + leadY);
        m = bone(wrist[0] - off[0], wrist[1] - off[1], rot);
      } else {
        m = bone(
          mix(r.x, e.x, t) + dx - 2 * load,
          mix(r.y, e.y, t) - dy - arc * (returnStroke ? 6 : 2),
          rot,
        );
      }
      direct.set(slot.bone, m);
      if (f === 0 || f === N || (j >= 20 && j <= 49))
        put(
          { target: 'deform', id: slot.id, attachment: key, property: 'offsets' },
          f,
          start.vertices.map((v, j) => (end.vertices[j] - v) * t),
        );
    }
    sequence?.pose(f, {
      set,
      pivot,
      unit,
      lean,
      load,
      dx,
      dy,
      adjust(name, delta) {
        const id = byName(name).id;
        direct.set(id, multiply(delta, direct.get(id) ?? rest.get(id)));
      },
    });
    const world = new Map();
    for (const b of doc.skeleton.bones) {
      const parent = world.get(b.parent) || unit;
      const current = direct.get(b.id);
      const local = current ? localFromWorld(parent, current, b.inherit, b) : b;
      world.set(
        b.id,
        current ?? multiply(parent, multiply(invert(rest.get(b.parent) ?? unit), rest.get(b.id))),
      );
      // Later overrides need explicit inherited keys before their first frame.
      if (!current && !(sequence && ['hand_r', 'deltoid'].includes(b.name))) continue;
      for (const prop of ['x', 'y', 'rotation', 'scaleX', 'scaleY', 'shearY'])
        put({ target: 'bone', id: b.id, property: prop }, f, local[prop]);
    }
  }
  for (const t of tracks.values()) {
    if (t.target === 'bone' && t.keys.every((k) => k.value === t.keys[0].value)) continue;
    const all = t.keys;
    t.keys = all.filter(
      (k, i) =>
        !i || i === all.length - 1 || k.value !== all[i - 1].value || k.value !== all[i + 1].value,
    );
    clip.timelines.push(t);
  }
  return doc;
}
