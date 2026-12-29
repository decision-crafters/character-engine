import { createCanvas, loadImage } from '@napi-rs/canvas';
import { readSff, writeSff, type SffSprite } from '../exporters/mugen/sff.ts';
import type { RGB } from '../exporters/mugen/png.ts';

// Patina Break is an authored material treatment for Vesper's bronze kit.
// Preserve his warm skin tones, ink, silhouette, anchors and collision geometry.
export async function patina(data: Buffer) {
  const img = await loadImage(data);
  const canvas = createCanvas(img.width, img.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const pixels = ctx.getImageData(0, 0, img.width, img.height);
  const p = pixels.data;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i],
      g = p[i + 1],
      b = p[i + 2];
    if (!p[i + 3] || Math.max(r, g, b) < 32) continue;
    if (g > r && b > r) {
      p[i] = r * 0.64;
      p[i + 1] = g * 0.86;
      p[i + 2] = b * 1.65;
    } else if (r > g && g > b && r > 65) {
      const weight = Math.min(1, Math.max(0, (g / r - 0.51) * 10));
      p[i] = r * (1 - weight) + Math.max(0, (g - 134) * 2.3) * weight;
      p[i + 1] = g * (1 - weight) + Math.min(255, g * 1.59) * weight;
      p[i + 2] = b * (1 - weight) + Math.min(255, r * 1.24) * weight;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas.encode('png');
}

export async function buildForm(bytes: Buffer) {
  const { sprites, pals, ver } = readSff(bytes);
  if (
    ver !== '2.010' ||
    pals.length !== 1 ||
    pals[0].n !== 256 ||
    sprites.some(
      (s) => s.group >= 20000 || s.format !== 12 || s.depth !== 32 || !s.data.length || s.pal !== 0,
    )
  )
    throw new Error('Expected Character Engine RGBA SFF v2.01 with one dummy palette');
  const paletteOffset = bytes.readUInt32LE(52) + bytes.readUInt32LE(bytes.readUInt32LE(44) + 8);
  const colors: RGB[] = Array.from({ length: 256 }, (_, i) => {
    const pos = paletteOffset + i * 4;
    return [bytes[pos], bytes[pos + 1], bytes[pos + 2]];
  });
  const out: SffSprite[] = sprites.map((s) => ({ ...s, format: 12, png: s.data }));
  const preset = ['[RemapPreset patina]'];
  for (const s of sprites) {
    if (s.group < 10 || s.group > 17) continue;
    const group = 20000 + s.group;
    preset.push(`${s.group},${s.image} = ${group},${s.image}`);
    out.push({ ...s, format: 12, group, png: await patina(s.data) });
  }
  if (preset.length === 1) throw new Error('No fighter sprites');
  return { sff: writeSff(out, [{ ...pals[0], colors }]), preset: preset.join('\n') };
}
