/** 主地标 + 次级地标渲染：生成器产出 → 按材质合并为少数静态 mesh，主塔挂暖黄局部光。 */
import { BufferGeometry, Group, Mesh, MeshStandardMaterial, PointLight } from 'three';
import { createHeroLandmark } from '../modeling/landmark/createHeroLandmark';
import { createSecondaryLandmark } from '../modeling/landmark/createSecondaryLandmark';
import { mergeAll } from '../modeling/geometry/createBeveledBox';
import { materialKit } from '../modeling/buildings/materialKit';
import type { MapManifest } from '../map/manifest';
import { mulberry32 } from '../modeling/seededRng';

const MAT_NAMES = new Map<MeshStandardMaterial, string>(
  Object.entries(materialKit).map(([k, v]) => [v, k]),
);

/** 把组内所有 mesh 按材质合并为少量静态 mesh */
function mergeToMeshes(source: Group, prefix: string): Group {
  source.updateMatrixWorld(true);
  const merged = new Group();
  merged.name = prefix;
  merged.position.copy(source.position);
  const buckets = new Map<string, { mat: MeshStandardMaterial; geoms: BufferGeometry[] }>();
  source.traverse((obj) => {
    const mesh = obj as Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as MeshStandardMaterial;
    const key = MAT_NAMES.get(mat) ?? 'white';
    const bucket = buckets.get(key) ?? { mat, geoms: [] as BufferGeometry[] };
    const clone = mesh.geometry.clone();
    clone.applyMatrix4(mesh.matrixWorld);
    bucket.geoms.push(clone);
    buckets.set(key, bucket);
  });
  for (const [key, b] of buckets) {
    const m = new Mesh(mergeAll(b.geoms), b.mat);
    m.name = `${prefix}_${key}`;
    const isGlow = key.startsWith('glow') || key.startsWith('halo');
    m.castShadow = !isGlow;
    m.receiveShadow = !isGlow;
    merged.add(m);
  }
  return merged;
}

export interface LandmarkField {
  group: Group;
  dispose(): void;
}

export function buildLandmark(manifest: MapManifest, seed: number): LandmarkField {
  const rng = mulberry32(seed * 6089 + 3);
  const hero = createHeroLandmark(rng);
  const heroMerged = mergeToMeshes(hero, 'HeroLandmark');
  heroMerged.position.set(manifest.hero.x, tileLiftOf(manifest), manifest.hero.z);
  // 主地标整体吸附 90° 网格：方形基座与地表印刷图形（ Apron 标线）对齐，斜放会显得压在方格之上
  heroMerged.rotation.y = 0;

  const secRng = mulberry32(seed * 8191 + 41);
  const secondary = createSecondaryLandmark(secRng);
  const secMerged = mergeToMeshes(secondary, 'SecondaryLandmark');
  secMerged.position.set(manifest.secondary.x, tileLiftAt(manifest, manifest.secondary.x, manifest.secondary.z), manifest.secondary.z);
  secMerged.rotation.y = 0;

  const light = new PointLight(0xffd76a, 14, 6.5, 2);
  light.name = 'HeroWarmLight';
  light.position.set(manifest.hero.x, 1.15, manifest.hero.z);

  const group = new Group();
  group.name = 'LandmarkField';
  group.add(heroMerged, secMerged, light);

  return {
    group,
    dispose() {
      group.traverse((obj) => {
        const mesh = obj as Mesh;
        mesh.geometry?.dispose?.();
      });
      light.dispose();
    },
  };
}

function tileLiftOf(manifest: MapManifest): number {
  const t = manifest.tiles[manifest.hero.row * manifest.size + manifest.hero.col];
  return t ? t.lift : 0;
}

function tileLiftAt(manifest: MapManifest, x: number, z: number): number {
  const col = Math.round(x + 7);
  const row = Math.round(z + 7);
  const t = manifest.tiles[row * manifest.size + col];
  return t ? t.lift : 0;
}
