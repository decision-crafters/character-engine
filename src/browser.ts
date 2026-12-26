import * as THREE from 'three';
import { OpenBoneObject3D, prepareTexture } from '@openbone/three';
import { parseDocument } from '@openbone/core';

export async function setup(text: string, scale: number, clip: string | undefined) {
  const doc = parseDocument(new TextEncoder().encode(text));
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    stencil: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(doc.width * scale, doc.height * scale);
  renderer.setClearColor(0, 0);
  const { width, height, originX, originY } = doc;
  const camera = new THREE.OrthographicCamera(
    -originX,
    width - originX,
    originY,
    originY - height,
    0.1,
    1200,
  );
  camera.position.z = 600;
  const scene = new THREE.Scene(),
    textures = new Map<string, THREE.Texture>();
  await Promise.all(
    doc.images.map(async (i) => {
      const pic = new Image();
      pic.src = i.src;
      await pic.decode();
      if (pic.width !== i.width || pic.height !== i.height)
        throw Error('Texture dimensions differ: ' + i.name);
      textures.set(i.id, prepareTexture(new THREE.Texture(pic), true));
    }),
  );
  const model = await OpenBoneObject3D.from(
    { doc, textures, baseUrl: 'about:blank' },
    { depthTest: false },
  );
  scene.add(model);
  if (clip) model.play(clip, false);
  model.update(0);
  let tick = 0;
  return (frame: number) => {
    if (frame < tick) throw Error('Capture frames in increasing order');
    while (tick < frame) {
      model.update(1 / doc.fps);
      tick++;
    }
    if (!model.drawCalls) throw Error('Empty pose at frame ' + frame);
    renderer.render(scene, camera);
    if (renderer.getContext().isContextLost()) throw Error('Lost WebGL context');
    return renderer.domElement.toDataURL('image/png').split(',')[1];
  };
}
