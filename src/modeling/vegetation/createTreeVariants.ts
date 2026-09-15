/** 三类主轮廓树：圆冠矮树 / 瘦高树 / 多簇灌木状树。顶点色：树冠白（吃 instanceColor）、树干深灰棕。 */
import { BufferAttribute, BufferGeometry, CylinderGeometry, Group, IcosahedronGeometry, Mesh, MeshStandardMaterial } from 'three';
import { mergeAll } from '../geometry/createBeveledBox';
import type { Rng } from '../seededRng';

function paintTrunk(geom: BufferGeometry, color = 0x6a5a48) {
  const n = geom.attributes.position.count;
  const arr = new Float32Array(n * 3);
  const r = ((color >> 16) & 0xff) / 255;
  const g = ((color >> 8) & 0xff) / 255;
  const b = (color & 0xff) / 255;
  for (let i = 0; i < n; i++) {
    arr[i * 3] = r;
    arr[i * 3 + 1] = g;
    arr[i * 3 + 2] = b;
  }
  geom.setAttribute('color', new BufferAttribute(arr, 3));
}

function paintCrown(geom: BufferGeometry) {
  const n = geom.attributes.position.count;
  const arr = new Float32Array(n * 3).fill(1);
  geom.setAttribute('color', new BufferAttribute(arr, 3));
}

function jitterVertices(geom: BufferGeometry, rng: Rng, amp: number) {
  const pos = geom.attributes.position as BufferAttribute;
  const o = rng() * 50;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (Math.abs(y) < 1e-6 && Math.abs(x) + Math.abs(z) < 1e-6) continue;
    const n = Math.sin(x * 31 + o) * Math.cos(y * 27 + o * 1.3) + Math.sin(z * 35 + o * 0.7) * 0.6;
    const s = 1 + n * amp;
    pos.setXYZ(i, x * s, y * s, z * s);
  }
  geom.computeVertexNormals();
}

function blob(rng: Rng, r: number, detail: number, amp = 0.16) {
  const g = new IcosahedronGeometry(r, detail);
  jitterVertices(g, rng, amp);
  paintCrown(g);
  return g;
}

export interface TreeVariant {
  /** 局部原点在地面，y 向上 */
  geometry: BufferGeometry;
  heightRange: [number, number];
}

export function createRoundSquatTree(rng: Rng): TreeVariant {
  const crown = blob(rng, 0.16, 0, 0.12);
  crown.scale(1.15, 0.82, 1.05);
  crown.translate(0, 0.24, 0);
  const trunk = new CylinderGeometry(0.018, 0.026, 0.12, 6);
  trunk.translate(0, 0.06, 0);
  paintTrunk(trunk);
  const geometry = mergeAll([crown, trunk]);
  return { geometry, heightRange: [0.2, 0.3] };
}

export function createSlimTallTree(rng: Rng): TreeVariant {
  const crown = blob(rng, 0.1, 1);
  crown.scale(0.72, 1.5, 0.72);
  crown.translate(0, 0.26, 0);
  const crownTop = blob(rng, 0.055, 0);
  crownTop.translate(0.02, 0.37, 0);
  const trunk = new CylinderGeometry(0.013, 0.02, 0.18, 6);
  trunk.translate(0, 0.09, 0);
  paintTrunk(trunk);
  const geometry = mergeAll([crown, crownTop, trunk]);
  return { geometry, heightRange: [0.3, 0.45] };
}

export function createClusterTree(rng: Rng): TreeVariant {
  const parts: BufferGeometry[] = [];
  const n = 3 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    const b = blob(rng, 0.05 + rng() * 0.05, 0, 0.22);
    b.translate((rng() - 0.5) * 0.2, 0.14 + rng() * 0.16, (rng() - 0.5) * 0.2);
    parts.push(b);
  }
  const trunk = new CylinderGeometry(0.014, 0.02, 0.12, 6);
  trunk.translate(0, 0.06, 0);
  paintTrunk(trunk);
  parts.push(trunk);
  const geometry = mergeAll(parts);
  return { geometry, heightRange: [0.22, 0.4] };
}

/** 供契约测试：三类树的命名样机组（非渲染路径）。 */
export function createTreeSampleGroup(variant: TreeVariant, name: string): Group {
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const mesh = new Mesh(variant.geometry, mat);
  mesh.name = name;
  const g = new Group();
  g.name = name;
  g.add(mesh);
  return g;
}
