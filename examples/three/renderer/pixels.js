export function cropIdx(idx, w, h) {
  let x0 = w,
    y0 = h,
    x1 = -1,
    y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (idx[y * w + x]) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) return { x0: 0, y0: 0, w: 1, h: 1, idx: new Uint8Array(1) };
  const cw = x1 - x0 + 1,
    ch = y1 - y0 + 1,
    o = new Uint8Array(cw * ch);
  for (let y = 0; y < ch; y++) o.set(idx.subarray((y + y0) * w + x0, (y + y0) * w + x0 + cw), y * cw);
  return { x0, y0, w: cw, h: ch, idx: o };
}

function nearestColor(r, g, b, pal) {
  let best = pal[0],
    bd = Infinity;
  for (const p of pal) {
    const dr = r - p[0],
      dg = g - p[1],
      db = b - p[2];
    const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

export function toGrid(rgba, w, h, outW, outH, opt) {
  const gw = Math.floor(outW / opt.grid),
    gh = Math.floor(outH / opt.grid);
  const grid = new Uint8Array(gw * gh * 4);
  for (let y = 0; y < gh; y++)
    for (let x = 0; x < gw; x++) {
      const x0 = Math.floor((x * w) / gw),
        x1 = Math.floor(((x + 1) * w) / gw),
        y0 = Math.floor((y * h) / gh),
        y1 = Math.floor(((y + 1) * h) / gh);
      let cov = 0,
        n = 0,
        dark = 0,
        rs = 0,
        gs = 0,
        bs = 0,
        lit = 0;
      for (let yy = y0; yy < y1; yy++)
        for (let xx = x0; xx < x1; xx++) {
          const i = (yy * w + xx) * 4;
          n++;
          if (rgba[i + 3] >= 128) {
            cov++;
            if (rgba[i] + rgba[i + 1] + rgba[i + 2] < 58) dark++;
            else {
              rs += rgba[i];
              gs += rgba[i + 1];
              bs += rgba[i + 2];
              lit++;
            }
          }
        }
      const o = (y * gw + x) * 4;
      if (!n || cov < opt.alpha * n) continue;
      if (dark * 2 >= cov || lit === 0) {
        grid[o] = opt.ink[0];
        grid[o + 1] = opt.ink[1];
        grid[o + 2] = opt.ink[2];
      } else if (opt.palette) {
        const c = nearestColor(
          Math.round(rs / lit),
          Math.round(gs / lit),
          Math.round(bs / lit),
          opt.palette,
        );
        grid[o] = c[0];
        grid[o + 1] = c[1];
        grid[o + 2] = c[2];
      } else {
        grid[o] = Math.round(rs / lit);
        grid[o + 1] = Math.round(gs / lit);
        grid[o + 2] = Math.round(bs / lit);
      }
      grid[o + 3] = 255;
    }
  return { data: grid, w: gw, h: gh };
}

export function inkOutline(img, ink) {
  const { data, w, h } = img,
    out = new Uint8Array(data);
  const isInk = (o) => data[o] === ink[0] && data[o + 1] === ink[1] && data[o + 2] === ink[2];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      if (data[o + 3]) continue;
      const nb = (xx, yy) =>
        xx >= 0 &&
        yy >= 0 &&
        xx < w &&
        yy < h &&
        data[(yy * w + xx) * 4 + 3] > 0 &&
        !isInk((yy * w + xx) * 4);
      if (nb(x - 1, y) || nb(x + 1, y) || nb(x, y - 1) || nb(x, y + 1)) {
        out[o] = ink[0];
        out[o + 1] = ink[1];
        out[o + 2] = ink[2];
        out[o + 3] = 255;
      }
    }
  return { data: out, w, h };
}

export function parseHex(c) {
  if (Array.isArray(c)) return c;
  const h = String(c).replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
