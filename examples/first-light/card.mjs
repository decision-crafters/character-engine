import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import { readSff } from '../../src/exporters/mugen/sff.ts';
import { readFileSync, writeFileSync } from 'node:fs';
GlobalFonts.registerFromPath('../../docs/fonts/anton.woff2', 'Anton');
const canvas = createCanvas(1280, 720),
  g = canvas.getContext('2d');
const roster = ['renzo_sol', 'fl_sable', 'fl_bennu'],
  names = ['RENZO SOL', 'SABLE', 'BENNU'];
function label(text, x, y, sz, color = '#ffffff', align = 'left', thin = false) {
  g.save();
  g.translate(x, y);
  g.transform(1, 0, thin ? 0 : -0.121, 1, 0, 0);
  g.textAlign = align;
  g.fillStyle = color;
  g.font = thin ? 'bold ' + sz + 'px DejaVu Sans' : sz + 'px Anton';
  g.fillText(text, 0, 0);
  g.restore();
}
g.fillStyle = '#0a1022';
g.fillRect(0, 0, 1280, 720);
for (const [i, id] of roster.entries()) {
  const ix = i * 418 + 221;
  const bright = ['#55e2fe', '#cf8afa', '#ffc34b'][i],
    bg = ['#095e93', '#662f95', '#b12a16'][i];
  let p = readSff(readFileSync('kit/chars/' + id + '/' + id + '.sff')).sprites.find(
    (s) => s.group === 10 && s.image === 0,
  );
  let tex = await loadImage(p.data);
  g.save();
  g.beginPath();
  g.moveTo(ix - 165, 133);
  g.lineTo(ix + 241, 133);
  g.lineTo(ix + 155, 598);
  g.lineTo(ix - 251, 598);
  g.clip();
  let grad = g.createLinearGradient(0, 130, 0, 584);
  grad.addColorStop(0, bg);
  grad.addColorStop(0.6, '#161c3c');
  grad.addColorStop(1, '#070817');
  g.fillStyle = grad;
  g.fillRect(ix - 259, 130, 520, 470);
  g.fillStyle = bright;
  g.globalAlpha = 0.18;
  for (let j = 0; j < 33; j++) {
    g.fillRect(ix - 246, 140 + j * 14, 492, (j + 1) * 0.108);
  }
  g.globalAlpha = 0.2;
  label('0' + (i + 1), ix - 160, 348, 220, bright);
  g.globalAlpha = 1;
  g.fillStyle = bright;
  g.fillRect(ix - 250, 133, 500, 7);
  const s = Math.min(355 / p.h, 371 / p.w);
  const tx = ix - p.w * s * 0.5;
  g.translate(ix, 0);
  if (i === 2) g.scale(-1, 1);
  g.shadowColor = '#000000a0';
  g.shadowOffsetY = 8;
  g.shadowBlur = 6;
  g.drawImage(tex, tx - ix, 512 - p.h * s, p.w * s, p.h * s);
  g.restore();
  label(names[i], ix - 30, 572, 46, bright, 'center');
}
label('PLAY AS ALL THREE', 40, 97, 76);
label('FIRST LIGHT', 1230, 70, 45, '#ffd864', 'right');
label('IKEMEN GO     /     ARCADE EDITION', 1235, 105, 16, '#b5cce9', 'right', true);
for (let [i, x] of [36, 446, 853].entries()) {
  const s = ['ARROWS', 'A   S   D', 'Z   X   C'][i];
  label(s, x, 681, 42, '#fff');
  label(['MOVE', 'STRIKES', 'SPECIALS'][i], x + 167, 673, 21, '#b5cce9', 'left', true);
}
writeFileSync('kit/First-Light.png', canvas.toBuffer('image/png'));
