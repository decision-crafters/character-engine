import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { rooftop, jabShadows } from './stage.mjs';
jabShadows();
writeFileSync('out/rooftop.png', rooftop.toBuffer('image/png'));
const { frames, fps, indices } = JSON.parse(readFileSync('out/sequence/sequence.json'));
if (frames !== 90 || fps !== 60 || indices.length !== frames)
  throw Error('Expected the full 90-frame jab');
const ff = (...args) =>
  execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', ...args], {
    cwd: 'out',
    stdio: 'inherit',
  });
const codec = ['-c:v', 'libx264', '-preset', 'fast', '-threads', '4', '-movflags', '+faststart'];
ff(
  '-loop',
  '1',
  '-framerate',
  '60',
  '-i',
  'rooftop.png',
  '-framerate',
  '60',
  '-i',
  'sequence/%04d.png',
  '-filter_complex',
  '[1:v]scale=1220:942:flags=lanczos[char];[0:v][char]overlay=x=370:y=32:shortest=1:format=rgb,format=yuv420p',
  '-r',
  '60',
  '-frames:v',
  '90',
  ...codec,
  '-crf',
  '12',
  '-g',
  '90',
  'cycle.mp4',
);
ff('-stream_loop', '3', '-i', 'cycle.mp4', '-c', 'copy', '-movflags', '+faststart', 'jab.mp4');
ff(
  '-i',
  'cycle.mp4',
  '-vf',
  'setpts=4*PTS',
  '-r',
  '15',
  '-fps_mode',
  'cfr',
  ...codec,
  '-crf',
  '13',
  'slow.mp4',
);
ff(
  '-i',
  'cycle.mp4',
  '-filter_complex',
  'fps=30,scale=768:432:flags=lanczos,split[o][i];[i]palettegen=stats_mode=full:max_colors=256:reserve_transparent=0[pal];[o][pal]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle',
  '-loop',
  '0',
  'jab.gif',
);
