import * as THREE from 'three';
import { models, scenes } from './vendor/cool-particles/models.ts';
import { createBrush, FLOATS } from './vendor/cool-particles/brush.ts';
import { resample } from './vendor/cool-particles/motions.ts';

/** Original kit objects, no historical football geometry or textures. */
export const particleModels = [...models, ...scenes];
export const particleOrder = particleModels.map((_, i) => i);
export const particleCatalog = particleModels.map(model => ({name: model.name}));

export function createParticleObject(index: number): THREE.Group {
  const model = particleModels[index % particleModels.length];
  const brush = createBrush(7);
  model.draw?.(brush.pen);
  model.live?.(brush.pen, model.still ?? .2);
  const data = resample(new Float32Array(brush.data), 6000);
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < data.length; i += FLOATS) for (let a = 0; a < 3; a++) {
    low[a] = Math.min(low[a], data[i + a]); high[a] = Math.max(high[a], data[i + a]);
  }
  const center = low.map((v, a) => (v + high[a]) / 2);
  const scale = 2.04 / Math.max(...low.map((v, a) => high[a] - v), .001);
  // Use the same centred transform for visible dots and invisible occlusion walls.
  const pose = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(
    model.view === 'iso' ? .28 : .10, model.view === 'front' ? -.12 : -.38, 0));
  const point = new THREE.Vector3();
  const positions = new Float32Array(6000 * 3), colors = new Float32Array(6000 * 3);
  const keys = new Float64Array(6000);
  for (let i = 0; i < keys.length; i++) {
    keys[i] = Math.floor((data[i * FLOATS + 1] - center[1]) * scale * 9) * 10
      + Math.atan2(data[i * FLOATS + 2] - center[2], data[i * FLOATS] - center[0]);
  }
  const ranks = Array.from({length: 6000}, (_, i) => i).sort((a, b) => keys[a] - keys[b]);
  const color = new THREE.Color();
  ranks.forEach((j, i) => {
    const n = j * FLOATS, tone = data[n + 4];
    point.set(...([0, 1, 2].map(a => (data[n + a] - center[a]) * scale) as [number, number, number]))
      .applyMatrix4(pose).toArray(positions, i * 3);
    color.setRGB(.16 + tone * .40, .36 + tone * .42, .65 + tone * .30).toArray(colors, i * 3);
  });
  const walls = new Float32Array(brush.occluders.length);
  for (let i = 0; i < walls.length; i += 3) {
    point.set((brush.occluders[i] - center[0]) * scale,
      (brush.occluders[i + 1] - center[1]) * scale,
      (brush.occluders[i + 2] - center[2]) * scale).applyMatrix4(pose).toArray(walls, i);
  }
  const group = new THREE.Group(); group.name = model.name;
  group.userData.particleSurface = {positions, colors};
  group.userData.particleModel = model.name;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(walls, 3));
  const depth = new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: true, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2});
  const shell = new THREE.Mesh(geometry, depth); shell.name = 'kit-occlusion';
  group.add(shell);
  return group;
}
