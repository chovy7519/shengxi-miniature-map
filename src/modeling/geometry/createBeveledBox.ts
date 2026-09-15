/** 几何工具：倒角盒、杆件、管道、合并等通用建模助手。 */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  ExtrudeGeometry,
  IcosahedronGeometry,
  Shape,
  TubeGeometry,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Rng } from '../seededRng';

export const createBeveledBox = (w: number, h: number, d: number, r = 0.012, seg = 1) =>
  new RoundedBoxGeometry(w, h, d, seg, Math.min(r, h / 2 - 1e-4, w / 2 - 1e-4, d / 2 - 1e-4));

export const createBeam = (w: number, h: number, len: number) => new BoxGeometry(w, h, len);

export function createPipe(points: [number, number, number][], radius = 0.02, seg = 24): TubeGeometry {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
  return new TubeGeometry(curve, seg, radius, 6, false);
}

/** 低多边形岩石：icosahedron + 稳定种子径向形变 + 压扁。 */
export function createDeformedRock(rng: Rng, radius = 0.1, detail = 0): BufferGeometry {
  const geom = new IcosahedronGeometry(radius, detail);
  const pos = geom.attributes.position as BufferAttribute;
  const amp = radius * 0.32;
  const o1 = rng() * 100;
  const o2 = rng() * 100;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * 21.7 + o1) * Math.cos(y * 18.3 + o2) * 0.6 +
      Math.sin(z * 26.1 + o1 * 1.7) * 0.4;
    const s = 1 + (n * amp) / radius;
    pos.setXYZ(i, x * s, y * s * 0.72, z * s);
  }
  geom.computeVertexNormals();
  return geom;
}

/** 有向草叶：底宽顶尖的四边形单叶。 */
export function createBlade(len: number, width: number, lean: number): BufferGeometry {
  const shape = new Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(0, len);
  shape.closePath();
  const geom = new ExtrudeGeometry(shape, { depth: width * 0.18, bevelEnabled: false });
  geom.translate(0, 0, -width * 0.09);
  geom.rotateX(-lean);
  return geom;
}

export { mergeGeometries };

/** 归一化合并：统一为非索引几何，避免 indexed/非 indexed 混合导致 mergeGeometries 返回 null。 */
export function mergeAll(parts: BufferGeometry[]): BufferGeometry {
  const norm = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(norm, false);
  if (!merged) throw new Error(`mergeAll failed: ${norm.length} parts`);
  return merged;
}
