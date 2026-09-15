/** 植被渲染：布局 → 7 组 InstancedMesh（3 树种/灌木/草/芦苇/岩石变体）。 */
import { BufferGeometry, Color, Group, InstancedMesh, MeshStandardMaterial, Object3D } from 'three';
import { createRoundSquatTree, createSlimTallTree, createClusterTree } from '../modeling/vegetation/createTreeVariants';
import { createGrassTuft, createShrubVariant, createReedClump } from '../modeling/vegetation/createGrassVariants';
import { createRockVariants } from '../modeling/vegetation/createRockVariants';
import { mulberry32 } from '../modeling/seededRng';
import type { VegetationLayout, VegItem, VegKind } from '../map/vegetationLayout';

export interface VegetationField {
  group: Group;
  counts: Record<string, number>;
  dispose(): void;
}

const dummy = new Object3D();
const tmpColor = new Color();

const KIND_GROUP: Record<Exclude<VegKind, 'rock'>, number> = {
  treeA: 0,
  treeB: 1,
  treeC: 2,
  shrub: 3,
  grass: 4,
  reed: 5, // 6/7/8 → rock variants
};

export function buildVegetation(layout: VegetationLayout, seed: number): VegetationField {
  const rng = mulberry32(seed * 977 + 55);

  const treeA = createRoundSquatTree(rng);
  const treeB = createSlimTallTree(rng);
  const treeC = createClusterTree(rng);
  const shrub = createShrubVariant(rng);
  const grass = createGrassTuft(rng);
  const reed = createReedClump(rng);
  const rocks = createRockVariants();

  const geoms: BufferGeometry[] = [treeA.geometry, treeB.geometry, treeC.geometry, shrub, grass, reed, ...rocks];
  const mats = geoms.map(
    (_, i) =>
      new MeshStandardMaterial({
        vertexColors: true,
        roughness: i >= 6 ? 0.92 : 0.85,
        metalness: 0,
      }),
  );

  const buckets: VegItem[][] = geoms.map(() => []);
  for (const item of layout.items) {
    if (item.kind === 'rock') {
      buckets[6 + (Math.abs(Math.round(item.x * 37 + item.z * 91)) % 3)].push(item);
    } else {
      buckets[KIND_GROUP[item.kind]].push(item);
    }
  }

  const group = new Group();
  group.name = 'Vegetation';
  const counts: Record<string, number> = {};
  const meshes: InstancedMesh[] = [];

  geoms.forEach((geom, gi) => {
    const list = buckets[gi];
    if (list.length === 0) return;
    const mesh = new InstancedMesh(geom, mats[gi], list.length);
    mesh.name = `Veg_${gi}`;
    mesh.castShadow = gi <= 5;
    mesh.receiveShadow = true;
    list.forEach((item, i) => {
      dummy.position.set(item.x, item.y, item.z);
      dummy.rotation.set(0, item.rotY, 0);
      dummy.scale.setScalar(item.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      tmpColor.setRGB(item.color[0], item.color[1], item.color[2]);
      mesh.setColorAt(i, tmpColor);
    });
    counts[mesh.name] = list.length;
    meshes.push(mesh);
    group.add(mesh);
  });

  return {
    group,
    counts,
    dispose() {
      geoms.forEach((g) => g.dispose());
      mats.forEach((mm) => mm.dispose());
      meshes.length = 0;
    },
  };
}
