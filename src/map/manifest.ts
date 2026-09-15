/** 15×15 地图布局清单：区域、河流、池塘、主地标位置。纯数据、确定性。 */
import { GRID, TILE_MAX_LIFT, U, gridToWorld } from './styleLab';
import { mulberry32, range } from '../modeling/seededRng';

export type Region = 'hero' | 'industrial' | 'eco' | 'central' | 'warm' | 'edge';

export interface TileSpec {
  col: number;
  row: number;
  x: number;
  z: number;
  region: Region;
  /** 地表抬升 0–0.06U */
  lift: number;
  /** 亮度/色相微调乘数 */
  tint: number;
  /** 外圈半透明退化 */
  faded: boolean;
  /** 少量缺块（只允许外圈） */
  missing: boolean;
}

export interface MapManifest {
  size: number;
  tiles: TileSpec[];
  /** 河流中心线（世界坐标），CatmullRom */
  riverPath: [number, number][];
  riverWidth: number;
  pond: { x: number; z: number; r: number };
  hero: { col: number; row: number; x: number; z: number };
  /** 次级地标（黄色模块+小吊塔）落位：工业区边缘、独立于主地标 */
  secondary: { x: number; z: number };
}

export const RIVER_PATH: [number, number][] = [
  [-1.9, -8.5],
  [-1.35, -5.6],
  [-0.55, -3.5],
  [-0.05, -1.6],
  [-0.05, 0.4],
  [0.55, 2.3],
  [1.9, 3.9],
  [3.2, 5.6],
  [3.9, 8.5],
];

export const RIVER_WIDTH = 0.62;

/** 沿河弧长参数 t∈[0,1] 的宽度节奏（绝对宽度，单位 U）：转弯/汇水处扩张，过渡段收窄 */
const RIVER_WIDTH_PROFILE: Array<[number, number]> = [
  [0.0, 0.44],
  [0.16, 0.72],
  [0.3, 0.48],
  [0.46, 0.62],
  [0.62, 0.86],
  [0.78, 0.54],
  [1.0, 0.7],
];

export function riverWidthAt(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  for (let i = 0; i < RIVER_WIDTH_PROFILE.length - 1; i++) {
    const [t0, w0] = RIVER_WIDTH_PROFILE[i];
    const [t1, w1] = RIVER_WIDTH_PROFILE[i + 1];
    if (c <= t1) {
      const u = (c - t0) / (t1 - t0);
      const s = 0.5 - 0.5 * Math.cos(u * Math.PI);
      return w0 + (w1 - w0) * s;
    }
  }
  return RIVER_WIDTH_PROFILE[RIVER_WIDTH_PROFILE.length - 1][1];
}

/** 连接河道转弯处与生态池塘的小溪 */
export const CREEK_PATH: [number, number][] = [
  [2.62, 4.8],
  [3.35, 4.85],
  [3.95, 4.98],
];

/** 小溪宽度：靠河端细，入池塘处扩张 */
export const creekWidthAt = (t: number) => 0.16 + 0.26 * t * t;

function nearestOnPolyline(x: number, z: number, path: [number, number][]): { dist: number; t: number } {
  let best = Infinity;
  let bestT = 0;
  let totalLen = 0;
  const segLens: number[] = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i];
    const [bx, bz] = path[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    segLens.push(len);
    totalLen += len;
  }
  let acc = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i];
    const [bx, bz] = path[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz;
    const u = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
    const px = ax + dx * u;
    const pz = az + dz * u;
    const d = Math.hypot(x - px, z - pz);
    if (d < best) {
      best = d;
      bestT = (acc + segLens[i] * u) / totalLen;
    }
    acc += segLens[i];
  }
  return { dist: best, t: bestT };
}

export const distToRiver = (x: number, z: number) => nearestOnPolyline(x, z, RIVER_PATH).dist;
export const riverNearest = (x: number, z: number) => nearestOnPolyline(x, z, RIVER_PATH);
export const distToCreek = (x: number, z: number) => nearestOnPolyline(x, z, CREEK_PATH).dist;

export interface RiverSample {
  x: number;
  z: number;
  /** 全局弧长参数 0–1 */
  t: number;
  /** 单位切线 */
  tx: number;
  tz: number;
  /** 单位法线（切线逆时针 90°） */
  nx: number;
  nz: number;
}

/** 中点二次平滑（与地表纹理 strokePath 的平滑方式完全一致）后沿弧长采样中心线 */
export function sampleSmoothedCenterline(path: [number, number][], perSeg = 14): RiverSample[] {
  const raw: Array<[number, number]> = [];
  const n = path.length;
  const mid = (i: number): [number, number] => [
    (path[i][0] + path[i + 1][0]) / 2,
    (path[i][1] + path[i + 1][1]) / 2,
  ];
  // strokePath: P0 →M01 直线；M(i-1,i) —ctrl Pi→ M(i,i+1)；M(n-2,n-1) →P(n-1) 直线
  raw.push([path[0][0], path[0][1]]);
  const m01 = mid(0);
  for (let s = 1; s <= perSeg; s++) {
    const u = s / perSeg;
    raw.push([path[0][0] + (m01[0] - path[0][0]) * u, path[0][1] + (m01[1] - path[0][1]) * u]);
  }
  for (let i = 1; i <= n - 2; i++) {
    const [ax, az] = mid(i - 1);
    const [bx, bz] = path[i];
    const [cx, cz] = mid(i);
    for (let s = 1; s <= perSeg; s++) {
      const u = s / perSeg;
      const a = (1 - u) * (1 - u);
      const b = 2 * (1 - u) * u;
      const c = u * u;
      raw.push([a * ax + b * bx + c * cx, a * az + b * bz + c * cz]);
    }
  }
  const lastM = mid(n - 2);
  const [lx, lz] = path[n - 1];
  for (let s = 1; s <= perSeg; s++) {
    const u = s / perSeg;
    raw.push([lastM[0] + (lx - lastM[0]) * u, lastM[1] + (lz - lastM[1]) * u]);
  }

  // 弧长参数
  const cum: number[] = [0];
  for (let i = 1; i < raw.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  }
  const total = cum[cum.length - 1];
  const samples: RiverSample[] = raw.map(([x, z], i) => {
    const prev = raw[Math.max(0, i - 1)];
    const next = raw[Math.min(raw.length - 1, i + 1)];
    let tx = next[0] - prev[0];
    let tz = next[1] - prev[1];
    const len = Math.hypot(tx, tz) || 1;
    tx /= len;
    tz /= len;
    return { x, z, t: cum[i] / total, tx, tz, nx: -tz, nz: tx };
  });
  return samples;
}

export const sampleRiver = (perSeg = 14) => sampleSmoothedCenterline(RIVER_PATH, perSeg);
export const sampleCreek = (perSeg = 10) => sampleSmoothedCenterline(CREEK_PATH, perSeg);

const HERO_COL = 8;
const HERO_ROW = 6;

function regionFor(col: number, row: number, onWater: boolean): Region {
  const edge = col === 0 || col === GRID - 1 || row === 0 || row === GRID - 1;
  if (col >= HERO_COL - 1 && col <= HERO_COL + 1 && row >= HERO_ROW - 1 && row <= HERO_ROW + 1) return 'hero';
  if ((col >= 9 && row <= 5) || (col >= 8 && row <= 2)) return 'industrial';
  if (col >= 9 && row >= 9) return 'eco';
  if (onWater) return 'central';
  if (edge) return 'edge';
  const d = distToRiver((col - 7) * U, (row - 7) * U);
  if (col <= 6) return d < 1.8 ? 'central' : 'warm';
  return 'central';
}

export function buildManifest(seed = 7): MapManifest {
  const rng = mulberry32(seed * 7919 + 13);
  const tiles: TileSpec[] = [];
  for (let row = 0; row < GRID; row++) {
    for (let col = 0; col < GRID; col++) {
      const [x, z] = gridToWorld(col, row);
      const rn = riverNearest(x, z);
      const onWater = rn.dist < riverWidthAt(rn.t) * 0.5 + 0.42;
      const region = regionFor(col, row, onWater);
      const isEdge = col === 0 || col === GRID - 1 || row === 0 || row === GRID - 1;
      const ring2 = col === 1 || col === GRID - 2 || row === 1 || row === GRID - 2;
      const lift = region === 'hero' ? 0.02 : onWater ? range(rng, 0, 0.018) : range(rng, 0, region === 'central' ? TILE_MAX_LIFT : TILE_MAX_LIFT * 0.8);
      const tint = region === 'hero' ? 1 : range(rng, 0.94, 1.04);
      const missing = isEdge && rng() < 0.16 && !(row === 0 && col < 3);
      tiles.push({
        col,
        row,
        x,
        z,
        region,
        lift,
        tint,
        faded: isEdge || (ring2 && rng() < 0.45),
        missing,
      });
    }
  }
  const [hx, hz] = gridToWorld(HERO_COL, HERO_ROW);
  return {
    size: GRID,
    tiles,
    riverPath: RIVER_PATH,
    riverWidth: RIVER_WIDTH,
    pond: { x: 4.6, z: 4.4, r: 0.85 },
    hero: { col: HERO_COL, row: HERO_ROW, x: hx, z: hz },
    secondary: { x: 3, z: -3 },
  };
}

/** 河流经过的地块（供水面 ribbon 与测试用），按当地实际河宽判定 */
export function riverTiles(manifest: MapManifest): TileSpec[] {
  return manifest.tiles.filter((t) => {
    if (t.missing) return false;
    const rn = riverNearest(t.x, t.z);
    return rn.dist < riverWidthAt(rn.t) * 0.5 + 0.18;
  });
}
