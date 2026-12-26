// Keep the supersampled readback in the browser. Send only cropped palette indices to Node.
import './scene.js';
import { toGrid, inkOutline, cropIdx, parseHex } from './pixels.js';
let options, palette;
window.setup = async (character, model) => {
  const { pixel } = character;
  if (pixel.mode !== 'arcade' || pixel.grid !== 1 || !pixel.palette?.length)
    throw Error('Expected an authored 1x arcade palette');
  options = { alpha: 0.5, ...pixel, ink: parseHex(pixel.ink), palette: pixel.palette.map(parseHex) };
  palette = Array.from(new Set(options.palette.map((c) => c.join()))).map((c) =>
    c.split(',').map(Number),
  );
  const info = await window.loadModel('data:model/gltf-binary;base64,' + model, character);
  return { info, cfg: window.CFG, palette: [[0, 0, 0], ...palette] };
};
window.capture = (pose) => {
  window.applyPose(pose);
  const { W, H } = window.CFG;
  const ss = window.renderRGBA();
  const image = toGrid(ss.data, ss.w, ss.h, W, H, options);
  const { data } = options.outline ? inkOutline(image, options.ink) : image;
  const index = new Map(palette.map(([r, g, b], i) => [(r << 16) | (g << 8) | b, i + 1]));
  const pixels = new Uint8Array(W * H);
  for (let p = 0; p < pixels.length; p++) {
    const o = p * 4;
    if (!data[o + 3]) continue;
    const color = index.get((data[o] << 16) | (data[o + 1] << 8) | data[o + 2]);
    if (!color) throw Error('Ink must be present in the palette');
    pixels[p] = color;
  }
  const { x0, y0, w, h, idx } = cropIdx(pixels, W, H);
  if (!idx.some(Boolean) || x0 === 0 || y0 === 0 || x0 + w === W || y0 + h === H)
    throw Error('Check empty or clipped pose');
  let bytes = '';
  for (let i = 0; i < idx.length; i += 8192) bytes += String.fromCharCode(...idx.subarray(i, i + 8192));
  return { x0, y0, w, h, bytes: btoa(bytes), bones: window.posedBones(), bounds: window.meshBounds() };
};
