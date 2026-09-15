/** 普通设施渲染：生成器产出 → 按材质合并为少量静态 Mesh（控制 draw calls）。 */
import { BufferGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { mergeAll } from '../modeling/geometry/createBeveledBox';
import { createEnergyPylon } from '../modeling/buildings/createEnergyPylon';
import { createIndustrialPod } from '../modeling/buildings/createIndustrialPod';
import { createWaterFacility } from '../modeling/buildings/createWaterFacility';
import { createMachineRoom } from '../modeling/buildings/createMachineRoom';
import { materialKit } from '../modeling/buildings/materialKit';
import { buildSiteLayout, type FacilityKind, type SiteLayout } from '../map/siteLayout';
import { mulberry32, type Rng } from '../modeling/seededRng';
import type { MapManifest } from '../map/manifest';

const GENERATORS: Record<FacilityKind, (rng: Rng, variant: boolean) => Group> = {
  pylon: (rng) => createEnergyPylon(rng),
  pod: (rng, variant) => createIndustrialPod(rng, variant),
  waterworks: (rng) => createWaterFacility(rng),
  room: (rng, variant) => createMachineRoom(rng, variant),
};

const MAT_NAMES = new Map<MeshStandardMaterial, string>(
  Object.entries(materialKit).map(([k, v]) => [v, k]),
);

export interface BuildingField {
  group: Group;
  layout: SiteLayout;
  dispose(): void;
}

export function buildFacilities(manifest: MapManifest, seed: number): BuildingField {
  const layout = buildSiteLayout(manifest, seed);
  const group = new Group();
  group.name = 'Facilities';

  const byMaterial = new Map<string, { mat: MeshStandardMaterial; geoms: BufferGeometry[] }>();

  layout.facilities.forEach((f, i) => {
    const rng = mulberry32(seed * 7919 + i * 104729 + 17);
    const variant =
      f.kind === 'room' ? f.zone === 'warm' : f.kind === 'pod' ? f.zone === 'industrial' : false;
    const g = GENERATORS[f.kind](rng, variant);
    g.position.set(f.x, tileLift(manifest, f.x, f.z), f.z);
    g.rotation.y = f.rotY;
    g.scale.setScalar(f.scale);
    g.updateMatrixWorld(true);

    g.traverse((obj) => {
      if (!(obj as Mesh).isMesh) return;
      const mesh = obj as Mesh;
      const mat = mesh.material as MeshStandardMaterial;
      const matName = MAT_NAMES.get(mat) ?? 'white';
      const bucket = byMaterial.get(matName) ?? { mat, geoms: [] as BufferGeometry[] };
      bucket.geoms.push((() => {
        const clone = mesh.geometry.clone();
        clone.applyMatrix4(mesh.matrixWorld);
        return clone;
      })());
      byMaterial.set(matName, bucket);
    });
  });

  for (const [matName, bucket] of byMaterial) {
    const merged = mergeAll(bucket.geoms);
    if (!merged) continue;
    const mesh = new Mesh(merged, bucket.mat);
    mesh.name = `Facilities_${matName}`;
    const isGlow = matName.startsWith('glow') || matName.startsWith('halo');
    mesh.castShadow = !isGlow;
    mesh.receiveShadow = !isGlow;
    group.add(mesh);
    bucket.geoms.forEach((gg) => gg.dispose());
  }

  return {
    group,
    layout,
    dispose() {
      group.children.forEach((c) => (c as Mesh).geometry?.dispose());
    },
  };
}

export function tileLift(manifest: MapManifest, x: number, z: number): number {
  const col = Math.round(x + 7);
  const row = Math.round(z + 7);
  const t = manifest.tiles[row * manifest.size + col];
  return t ? t.lift : 0;
}

export { materialKit };
