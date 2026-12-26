import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { canvas, draw } from './draw.mjs';
import { clock, hits, shots, specials, health } from './round.mjs';
import { sound } from './audio.mjs';
sound();
const out = 'out/fight';
const encoder = spawn(
  'ffmpeg',
  [
    '-loglevel',
    'error',
    '-y',
    '-nostdin',
    '-f',
    'rawvideo',
    '-pixel_format',
    'rgba',
    '-video_size',
    '1920x1080',
    '-framerate',
    '60',
    '-i',
    '-',
    '-f',
    's16le',
    '-ar',
    '48000',
    '-ac',
    '1',
    '-i',
    'foley.pcm',
    '-c:v',
    'libx264',
    '-threads',
    '4',
    '-preset',
    'veryfast',
    '-crf',
    '15',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '160k',
    '-movflags',
    '+faststart',
    'rooftop.mp4',
  ],
  { cwd: out, stdio: ['pipe', 'inherit', 'inherit'] },
);
const done = once(encoder, 'close');
try {
  for (let i = 0; i < clock.length; i++) {
    await draw(i);
    if (i % 120 === 0) console.log('Frame', i, '/', clock.length);
    if (i === clock.indexOf(289)) writeFileSync(out + '/contact.png', canvas.toBuffer('image/png'));
    if (!encoder.stdin.write(Buffer.from(canvas.data()))) await once(encoder.stdin, 'drain');
  }
} finally {
  encoder.stdin.end();
}
if ((await done)[0] !== 0) throw Error('Fight encoding failed');
writeFileSync(
  out + '/timeline.json',
  JSON.stringify(
    {
      fps: 60,
      frames: clock.length,
      health: [health(clock.at(-1), 0), health(clock.at(-1), 1)],
      hits,
      shots,
      specials,
      clock,
    },
    null,
    2,
  ),
);
