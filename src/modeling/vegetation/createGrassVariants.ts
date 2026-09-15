/** 灌木（低矮圆丘）、草丛（3–7 片有向草叶）与芦苇簇（细高秆 + 顶穗）。 */
import { BufferAttribute, BufferGeometry, CylinderGeometry, IcosahedronGeometry } from 'three';
import { createBlade, mergeAll } from '../geometry/createBeveledBox';
import type { Rng } from '../seededRng';

export function createShrubVariant(rng: Rng): BufferGeometry {
  const geom = new IcosahedronGeometry(0.07 + rng() * 0.05, 1);
  const pos = geom.attributes.position as BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < 0) pos.setY(i, y * 0.35);
    else pos.setY(i, y * (0.8 + rng() * 0.4));
  }
  const n = pos.count;
  const colors = new Float32Array(n * 3).fill(1);
  geom.setAttribute('color', new BufferAttribute(colors, 3));
  geom.translate(0, 0.035, 0);
  geom.computeVertexNormals();
  return geom;
}

export function createGrassTuft(rng: Rng): BufferGeometry {
  const blades = 3 + Math.floor(rng() * 5);
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < blades; i++) {
    const blade = createBlade(0.05 + rng() * 0.07, 0.012 + rng() * 0.008, 0.15 + rng() * 0.5);
    blade.rotateY((i / blades) * Math.PI * 2 + rng() * 0.6);
    parts.push(blade);
  }
  const geom = mergeAll(parts);
  const n = geom.attributes.position.count;
  const colors = new Float32Array(n * 3).fill(1);
  geom.setAttribute('color', new BufferAttribute(colors, 3));
  return geom;
}

/** 芦苇簇：6–10 根细高秆，顶部略收细，水岸带专用 */
export function createReedClump(rng: Rng): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const stalks = 6 + Math.floor(rng() * 5);
  for (let i = 0; i < stalks; i++) {
    const h = 0.16 + rng() * 0.12;
    const rx = (rng() - 0.5) * 0.3;
    const rz = (rng() - 0.5) * 0.3;
    const ox = (rng() - 0.5) * 0.07;
    const oz = (rng() - 0.5) * 0.07;
    const stalk = new CylinderGeometry(0.0035, 0.006, h, 4);
    stalk.translate(0, h / 2, 0);
    stalk.rotateX(rx);
    stalk.rotateZ(rz);
    stalk.translate(ox, 0, oz);
    const tip = new CylinderGeometry(0.001, 0.008, 0.03 + rng() * 0.02, 4);
    tip.translate(0, 0.016, 0);
    tip.rotateX(rx);
    tip.rotateZ(rz);
    tip.translate(ox, h, oz);
    parts.push(stalk, tip);
  }
  const geom = mergeAll(parts);
  const n = geom.attributes.position.count;
  const colors = new Float32Array(n * 3).fill(1);
  geom.setAttribute('color', new BufferAttribute(colors, 3));
  return geom;
}
