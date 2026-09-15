/** 地块渲染：225 个倒角地块（InstancedMesh）+ 世界坐标全局地表纹理 + 水系 ribbon。 */
import {
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  SRGBColorSpace,
} from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { mix, positionWorld, normalWorld, smoothstep, texture, uniform, vec3 } from 'three/tsl';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  creekWidthAt,
  riverWidthAt,
  sampleCreek,
  sampleRiver,
  type MapManifest,
  type RiverSample,
  type TileSpec,
} from '../map/manifest';
import { paintSurface } from '../map/surfaceTexture';
import { MAP_SIZE, PALETTE, TILE_BEVEL, TILE_GAP, TILE_THICKNESS } from '../map/styleLab';

export interface TileField {
  group: Group;
  tiles: InstancedMesh;
  fadedTiles: InstancedMesh;
  water: Mesh[];
  dispose(): void;
}

const m = new Matrix4();

/** 沿采样中心线构建水平 ribbon（顶面朝上），宽度随 t 变化 */
function ribbonGeometry(samples: RiverSample[], widthAt: (t: number) => number, y: number): BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const hw = widthAt(s.t) / 2;
    pos.push(s.x + s.nx * hw, y, s.z + s.nz * hw);
    pos.push(s.x - s.nx * hw, y, s.z - s.nz * hw);
  }
  for (let i = 0; i < samples.length - 1; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = (i + 1) * 2;
    const d = (i + 1) * 2 + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function setInstance(inst: InstancedMesh, i: number, t: TileSpec) {
  const y = TILE_THICKNESS / 2 + t.lift;
  m.makeTranslation(t.x, y, t.z);
  inst.setMatrixAt(i, m);
  const c = new Color(1, 1, 1).multiplyScalar(t.tint);
  inst.setColorAt(i, c);
}

export function buildTiles(manifest: MapManifest, seed: number): TileField {
  const canvas = paintSurface(manifest, seed);
  const mapTex = new CanvasTexture(canvas);
  mapTex.colorSpace = SRGBColorSpace;
  mapTex.anisotropy = 8;
  // 画布 y 向下与 toPx() 一致；flipY 默认 true 会把整张地表纹理相对 worldUv 上下镜像
  mapTex.flipY = false;

  const sideTint = uniform(0.55);

  const tileMat = new MeshStandardNodeMaterial({ roughness: 0.62, metalness: 0.0 });
  const worldUv = positionWorld.xz.mul(1 / MAP_SIZE).add(0.5);
  const texColor = texture(mapTex, worldUv);
  const topness = smoothstep(0.45, 0.8, normalWorld.y);
  tileMat.colorNode = mix(vec3(sideTint, sideTint, sideTint), vec3(1.0), topness).mul(texColor.rgb);

  const fadedMat = new MeshStandardNodeMaterial({
    roughness: 0.4,
    metalness: 0.0,
    transparent: true,
    opacity: 0.42,
    depthWrite: true,
  });
  fadedMat.colorNode = mix(vec3(sideTint, sideTint, sideTint), vec3(1.0), topness).mul(texColor.rgb);
  fadedMat.emissiveNode = texture(mapTex, worldUv).rgb.mul(0.18);

  const geom = new RoundedBoxGeometry(1 - TILE_GAP, TILE_THICKNESS, 1 - TILE_GAP, 1, TILE_BEVEL);

  const solid = manifest.tiles.filter((t) => !t.missing && !t.faded);
  const faded = manifest.tiles.filter((t) => !t.missing && t.faded);

  const tiles = new InstancedMesh(geom, tileMat, solid.length);
  tiles.name = 'Tiles';
  tiles.castShadow = true;
  tiles.receiveShadow = true;
  solid.forEach((t, i) => setInstance(tiles, i, t));

  const fadedTiles = new InstancedMesh(geom, fadedMat, faded.length);
  fadedTiles.name = 'TilesFaded';
  fadedTiles.receiveShadow = true;
  faded.forEach((t, i) => setInstance(fadedTiles, i, t));

  // ---- water ribbon along river + pond
  const waterMat = new MeshStandardNodeMaterial({
    color: PALETTE.water,
    roughness: 0.16,
    metalness: 0.0,
    side: DoubleSide,
  });
  waterMat.colorNode = mix(
    texture(mapTex, worldUv).rgb,
    vec3(0.024, 0.39, 0.42),
    0.8,
  );

  const water: Mesh[] = [];
  const riverGeom = ribbonGeometry(sampleRiver(24), (t) => riverWidthAt(t) * 0.94, TILE_THICKNESS + 0.035);
  const river = new Mesh(riverGeom, waterMat);
  river.name = 'River';
  river.receiveShadow = false;
  water.push(river);

  const creekGeom = ribbonGeometry(sampleCreek(14), (t) => creekWidthAt(t) * 0.92, TILE_THICKNESS + 0.03);
  const creek = new Mesh(creekGeom, waterMat);
  creek.name = 'Creek';
  creek.receiveShadow = false;
  water.push(creek);

  const pondGeom = new CircleGeometry(manifest.pond.r * 0.94, 40);
  const pond = new Mesh(pondGeom, waterMat);
  pond.name = 'Pond';
  pond.rotation.x = -Math.PI / 2;
  pond.rotation.z = 0.4;
  pond.scale.set(1, 0.82, 1);
  pond.position.set(manifest.pond.x, TILE_THICKNESS + 0.035, manifest.pond.z);
  water.push(pond);

  const group = new Group();
  group.name = 'TileField';
  group.add(tiles, fadedTiles, ...water);

  return {
    group,
    tiles,
    fadedTiles,
    water,
    dispose() {
      geom.dispose();
      riverGeom.dispose();
      creekGeom.dispose();
      pondGeom.dispose();
      mapTex.dispose();
      tileMat.dispose();
      fadedMat.dispose();
      waterMat.dispose();
    },
  };
}
