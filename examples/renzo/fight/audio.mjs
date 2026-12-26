// Deterministic foley. Each short noise burst and pitch drop follows the output frame clock.
import { clock, hits, shots } from './round.mjs';
import { writeFileSync } from 'node:fs';
function mixer(frames) {
  const rate = 48000,
    pcm = new Float32Array(frames * 800);
  let seed = 81;
  function burst(frame, length, level, hz, noise, smoothing, attack = 0.002) {
    let low = 0,
      phase = 0;
    for (let n = 0; n < length * rate; n++) {
      const t = n / rate,
        p = t / length;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      low += smoothing * (seed / 2147483648 - 1 - low);
      phase += (Math.PI * 2 * hz * (0.24 + Math.exp(-p * 9))) / rate;
      const envelope = Math.min(t / attack, 1) * (1 - p) ** 3;
      const index = frame * 800 + n;
      if (index >= 0 && index < pcm.length)
        pcm[index] += level * envelope * (noise * low + (1 - noise) * Math.sin(phase));
    }
  }
  function encode() {
    const bytes = Buffer.alloc(pcm.length * 2);
    for (let i = 0; i < pcm.length; i++)
      bytes.writeInt16LE(Math.round(29000 * Math.tanh(pcm[i])), i * 2);
    return bytes;
  }
  return { burst, encode };
}

export function impactSounds() {
  function impact(block) {
    const { burst, encode } = mixer(30);
    burst(0, 0.115, 0.78, 330, 0.81, 0.93);
    burst(0, block ? 0.19 : 0.45, block ? 0.42 : 0.96, block ? 420 : 161, 0.28, 0.28);
    if (block) burst(0, 0.25, 0.24, 1860, 0.48, 0.84);
    const pcm = encode(),
      head = Buffer.alloc(44);
    head.write('RIFF');
    head.writeUInt32LE(pcm.length + 36, 4);
    head.write('WAVEfmt ', 8);
    head.writeUInt32LE(16, 16);
    head.writeUInt16LE(1, 20);
    head.writeUInt16LE(1, 22);
    head.writeUInt32LE(48000, 24);
    head.writeUInt32LE(96000, 28);
    head.writeUInt16LE(2, 32);
    head.writeUInt16LE(16, 34);
    head.write('data', 36);
    head.writeUInt32LE(pcm.length, 40);
    return Buffer.concat([head, pcm]);
  }
  return { hit: impact(false), guard: impact(true) };
}
export function sound() {
  const { burst, encode } = mixer(clock.length);
  const at = (t) => clock.indexOf(t);
  for (const h of hits) {
    const a = h.frame,
      block = h.damage <= 2;
    burst(a - 10, 0.27, 0.74, 70, 1, 0.1, 0.1);
    burst(a, 0.115, 0.78, 330, 0.81, 0.93);
    burst(a, block ? 0.19 : 0.45, block ? 0.42 : 0.96, block ? 420 : 161, 0.28, 0.28);
    if (block) burst(a, 0.25, 0.24, 1860, 0.48, 0.84);
    if (h.damage >= 18 || h.name === 'Clash') {
      burst(a + 3, 1, 0.9, 103, 0.42, 0.12);
      burst(a + 7, 0.65, 0.53, 96, 1, 0.55);
    }
  }
  for (const s of shots) {
    burst(at(s.start) - 20, 0.7, 0.73, 780, 0.74, 0.22, 0.29);
    burst(at(s.start), 0.8, 0.86, 280, 0.72, 0.24);
  }
  for (const t of [112, 215, 320, 336, 459, 518, 535, 671, 681, 864, 970, 1126, 1139, 1157]) {
    burst(at(t), 0.28, t === 1139 ? 0.96 : 0.32, 118, 0.42, 0.24);
  }
  for (const t of [52, 1090, 1177]) burst(at(t), 0.78, 0.76, 156, 0.41, 0.32);
  writeFileSync('out/fight/foley.pcm', encode());
}
