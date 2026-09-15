/** 岩石：3 个低模变体，稳定种子形变，互不相同。 */
import { BufferGeometry, Mesh, MeshStandardMaterial } from 'three';
import { createDeformedRock } from '../geometry/createBeveledBox';
import { mulberry32 } from '../seededRng';

export function createRockVariants(): BufferGeometry[] {
  const geoms: BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const rng = mulberry32(9000 + i * 131);
    geoms.push(createDeformedRock(rng, 0.07 + i * 0.02, i === 2 ? 1 : 0));
  }
  return geoms;
}

export function createRockSampleMesh(geom: BufferGeometry): Mesh {
  return new Mesh(geom, new MeshStandardMaterial({ color: 0xdcdcd4, roughness: 0.9 }));
}
