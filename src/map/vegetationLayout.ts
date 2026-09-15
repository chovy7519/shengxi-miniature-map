/** 植被布局：稳定种子的策展式散布——河岸带、生态密林、暖区聚落团、工业稀树、主地标环。 */
import { creekWidthAt, distToCreek, riverNearest, riverWidthAt, sampleRiver, type MapManifest } from './manifest';
import type { SiteLayout } from './siteLayout';
import { mulberry32, pick, range, type Rng } from '../modeling/seededRng';

export type VegKind = 'treeA' | 'treeB' | 'treeC' | 'shrub' | 'grass' | 'reed' | 'rock';

export interface VegItem {
  kind: VegKind;
  x: number;
  z: number;
  y: number;
  scale: number;
  rotY: number;
  /** instanceColor（线性 RGB 0–1） */
  color: [number, number, number];
}

export interface VegetationLayout {
  items: VegItem[];
  stats: Record<string, number>;
}

const hexToLin = (hex: number): [number, number, number] => {
  const srgb = [((hex >> 16) & 0xff) / 255, ((hex >> 8) & 0xff) / 255, (hex & 0xff) / 255];
  return srgb.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
};

const PALETTES = {
  eco: [0x4e7d34, 0x6f9c3e, 0x93b44a, 0xb7c455, 0x86a848],
  warm: [0x7f9a52, 0x9cb84e, 0x86a848, 0xa8813e, 0x8fa054],
  central: [0x5f8c42, 0x8fb054, 0xb7c455, 0x6f8f4a],
  industrial: [0x55654a, 0x6d7d55, 0x7a8757],
  hero: [0x6f9c3e, 0x93b44a, 0xb7c455, 0x8fb054],
  rockLight: 0xd9dad0,
} as const;

function zoneOf(manifest: MapManifest, x: number, z: number): string {
  const col = Math.round(x + 7);
  const row = Math.round(z + 7);
  const t = manifest.tiles[row * manifest.size + col];
  return t ? t.region : 'central';
}

function ringFade(x: number, z: number): number {
  const col = Math.round(x + 7);
  const row = Math.round(z + 7);
  const edge = col === 0 || col === 14 || row === 0 || row === 14;
  const ring2 = col === 1 || col === 13 || row === 1 || row === 13;
  return edge ? 0.18 : ring2 ? 0.55 : 1;
}

class Scatter {
  readonly cell = 0.14;
  readonly grid = new Map<number, { x: number; z: number; r: number }[]>();
  constructor(readonly bound = 7.3) {}
  key(cx: number, cz: number) {
    return cx * 4096 + cz;
  }
  canPlace(x: number, z: number, r: number): boolean {
    if (Math.abs(x) > this.bound || Math.abs(z) > this.bound) return false;
    const cx = Math.floor(x / this.cell);
    const cz = Math.floor(z / this.cell);
    for (let ix = cx - 3; ix <= cx + 3; ix++) {
      for (let iz = cz - 3; iz <= cz + 3; iz++) {
        for (const p of this.grid.get(this.key(ix, iz)) ?? []) {
          const rr = p.r + r;
          if ((x - p.x) ** 2 + (z - p.z) ** 2 < rr * rr) return false;
        }
      }
    }
    return true;
  }
  add(x: number, z: number, r: number) {
    const cx = Math.floor(x / this.cell);
    const cz = Math.floor(z / this.cell);
    const k = this.key(cx, cz);
    if (!this.grid.has(k)) this.grid.set(k, []);
    this.grid.get(k)!.push({ x, z, r });
  }
}

export function buildVegetationLayout(
  manifest: MapManifest,
  sites: SiteLayout,
  seed: number,
): VegetationLayout {
  const rng: Rng = mulberry32(seed * 6151 + 29);
  const items: VegItem[] = [];
  const stats: Record<string, number> = {};
  const stage = (name: string) => (stats[name] = items.length);
  const scatter = new Scatter();

  const free = (x: number, z: number, r: number) => {
    const rn = riverNearest(x, z);
    return (
      rn.dist > riverWidthAt(rn.t) * 0.5 + 0.22 &&
      distToCreek(x, z) > 0.2 + creekWidthAt(0.5) &&
      Math.hypot(x - manifest.pond.x, z - manifest.pond.z) > manifest.pond.r + 0.22 &&
      !sites.occupied(x, z, r)
    );
  };

  const push = (kind: VegKind, x: number, z: number, scale: number, pal: readonly number[]) => {
    const y = (() => {
      const col = Math.round(x + 7);
      const row = Math.round(z + 7);
      const t = manifest.tiles[row * manifest.size + col];
      return t ? t.lift : 0;
    })();
    const c = hexToLin(pick(rng, pal));
    // 每实例亮度抖动：破除同质感
    const j = 0.82 + rng() * 0.36;
    items.push({
      kind,
      x,
      z,
      y,
      scale,
      rotY: rng() * Math.PI * 2,
      color: [Math.min(1, c[0] * j), Math.min(1, c[1] * j), Math.min(1, c[2] * j)],
    });
    scatter.add(x, z, kind === 'grass' || kind === 'reed' ? 0.045 : kind === 'shrub' ? 0.07 : 0.085);
  };

  const zonePalette = (zone: string): readonly number[] =>
    zone === 'eco' ? PALETTES.eco : zone === 'warm' ? PALETTES.warm : zone === 'industrial' ? PALETTES.industrial : PALETTES.central;

  // 0) 河岸与池塘边芦苇带：先于岸树占位，贴水线甚至浅水生根
  const reedPal = [0xb9c76a, 0xcfd88a, 0xa8b060, 0xc2b06a] as const;
  for (const s of sampleRiver(5)) {
    for (const side of [1, -1] as const) {
      if (rng() > 0.5) continue;
      const off = riverWidthAt(s.t) * 0.5 + range(rng, -0.06, 0.16);
      const x = s.x + s.nx * off * side;
      const z = s.z + s.nz * off * side;
      const zone = zoneOf(manifest, x, z);
      if (zone === 'industrial') continue;
      if (ringFade(x, z) < rng()) continue;
      if (!scatter.canPlace(x, z, 0.04) || sites.occupied(x, z, 0.05)) continue;
      push('reed', x, z, range(rng, 0.8, 1.4), reedPal);
    }
  }
  for (let i = 0; i < 52; i++) {
    const a = rng() * Math.PI * 2;
    const x = manifest.pond.x + Math.cos(a) * (manifest.pond.r + range(rng, -0.04, 0.14));
    const z = manifest.pond.z + Math.sin(a) * (manifest.pond.r + range(rng, -0.04, 0.14));
    if (ringFade(x, z) < rng()) continue;
    if (!scatter.canPlace(x, z, 0.04) || sites.occupied(x, z, 0.05)) continue;
    push('reed', x, z, range(rng, 0.8, 1.4), reedPal);
  }
  stage('reeds');

  // 1) 河岸带：沿平滑中心线加密树群 + 草（离岸距离随当地河宽变化）
  for (const s of sampleRiver(6)) {
    const side = rng() < 0.5 ? 1 : -1;
    const off = riverWidthAt(s.t) * 0.5 + range(rng, 0.18, 0.72);
    const x = s.x + s.nx * off * side + range(rng, -0.1, 0.1);
    const z = s.z + s.nz * off * side + range(rng, -0.1, 0.1);
    const zone = zoneOf(manifest, x, z);
    if (zone === 'industrial') continue;
    if (rng() < 0.18) continue;
    if (!free(x, z, 0.085) || !scatter.canPlace(x, z, 0.085)) continue;
    if (ringFade(x, z) < rng()) continue;
    const kindRoll = rng();
    const kind: VegKind = kindRoll < 0.62 ? 'treeA' : kindRoll < 0.82 ? 'treeC' : kindRoll < 0.92 ? 'treeB' : 'shrub';
    push(kind, x, z, range(rng, 0.85, 1.35), zonePalette(zone));
  }
  stage('bank');

  // 2) 生态区树群：成团但留出林间空地，避免连片树海
  for (let c = 0; c < 14; c++) {
    const cx = range(rng, 2.6, 7.0);
    const cz = range(rng, 2.6, 7.0);
    const n = 14 + Math.floor(rng() * 14);
    const clearingA = rng() * Math.PI * 2;
    const clearingR = 0.18 + rng() * 0.22;
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * range(rng, 0.35, 0.95);
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r;
      if (Math.hypot(x - (cx + Math.cos(clearingA) * r * 0.5), z - (cz + Math.sin(clearingA) * r * 0.5)) < clearingR) continue;
      if (zoneOf(manifest, x, z) !== 'eco') continue;
      if (!free(x, z, 0.085) || !scatter.canPlace(x, z, 0.085)) continue;
      if (ringFade(x, z) < rng()) continue;
      const roll = rng();
      const kind: VegKind = roll < 0.5 ? 'treeA' : roll < 0.78 ? 'treeC' : roll < 0.9 ? 'treeB' : 'shrub';
      push(kind, x, z, range(rng, 0.75, 1.5), PALETTES.eco);
    }
  }
  stage('eco');

  // 2c) 孤石：全图少量独立大石（策展负空间）
  for (let i = 0; i < 24; i++) {
    const x = range(rng, -6.8, 6.8);
    const z = range(rng, -6.8, 6.8);
    const zone = zoneOf(manifest, x, z);
    if (zone === 'industrial' && rng() < 0.7) continue;
    if (!free(x, z, 0.14) || !scatter.canPlace(x, z, 0.14)) continue;
    if (ringFade(x, z) < rng()) continue;
    push('rock', x, z, range(rng, 1.3, 2.1), isRockPalette(zone));
  }
  stage('solitaryRocks');

  // 3) 暖区聚落团
  for (let c = 0; c < 20; c++) {
    const cx = range(rng, -6.6, -0.6);
    const cz = range(rng, -6.4, 6.4);
    const n = 18 + Math.floor(rng() * 18);
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * range(rng, 0.3, 0.85);
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r;
      if (zoneOf(manifest, x, z) !== 'warm') continue;
      if (!free(x, z, 0.085) || !scatter.canPlace(x, z, 0.085)) continue;
      if (ringFade(x, z) < rng()) continue;
      const roll = rng();
      const kind: VegKind = roll < 0.55 ? 'treeA' : roll < 0.75 ? 'treeB' : roll < 0.9 ? 'treeC' : 'shrub';
      push(kind, x, z, range(rng, 0.75, 1.3), PALETTES.warm);
    }
  }
  stage('warm');

  // 4) 全图稀疏散布（中部绿色带为主；工业区近乎裸地，只留少量旱生矮树）
  for (let i = 0; i < 20000; i++) {
    const x = range(rng, -7.1, 7.1);
    const z = range(rng, -7.1, 7.1);
    const zone = zoneOf(manifest, x, z);
    const density = zone === 'central' ? 0.45 : zone === 'eco' ? 0.5 : zone === 'warm' ? 0.4 : zone === 'industrial' ? 0.045 : 0.1;
    if (rng() > density) continue;
    if (!free(x, z, 0.09) || !scatter.canPlace(x, z, 0.09)) continue;
    if (ringFade(x, z) < rng()) continue;
    const roll = rng();
    if (zone === 'industrial') {
      const k: VegKind = roll < 0.12 ? 'treeC' : roll < 0.62 ? 'shrub' : 'grass';
      push(k, x, z, range(rng, 0.55, 0.9), zonePalette(zone));
      continue;
    }
    const kind: VegKind =
      roll < 0.4 ? 'treeA' : roll < 0.58 ? 'treeB' : roll < 0.72 ? 'treeC' : roll < 0.84 ? 'shrub' : roll < 0.95 ? 'grass' : 'rock';
    push(kind, x, z, range(rng, 0.65, 1.5), zonePalette(zone));
  }
  stage('sweep');

  // 5) 草丛与岩石补丁（负空间填充）
  for (let c = 0; c < 320; c++) {
    const cx = range(rng, -7.0, 7.0);
    const cz = range(rng, -7.0, 7.0);
    const zone = zoneOf(manifest, cx, cz);
    if (zone === 'industrial') continue;
    const isRockPatch = rng() < 0.3;
    const n = isRockPatch ? 3 + Math.floor(rng() * 3) : 6 + Math.floor(rng() * 8);
    for (let i = 0; i < n; i++) {
      const x = cx + range(rng, -0.28, 0.28);
      const z = cz + range(rng, -0.28, 0.28);
      if (!free(x, z, 0.045) || !scatter.canPlace(x, z, 0.04)) continue;
      if (ringFade(x, z) < rng()) continue;
      push(isRockPatch ? 'rock' : 'grass', x, z, range(rng, 0.7, 1.5), isRockPalette(zone));
    }
  }
  stage('patches');

  // 5b) 微观填充：细草与矮灌木补缝隙
  for (let i = 0; i < 4000; i++) {
    const x = range(rng, -7.2, 7.2);
    const z = range(rng, -7.2, 7.2);
    const zone = zoneOf(manifest, x, z);
    if (zone === 'industrial' && rng() < 0.75) continue;
    if (ringFade(x, z) < rng()) continue;
    const isGrass = rng() < 0.72;
    const r = isGrass ? 0.04 : 0.065;
    if (!free(x, z, r + 0.005) || !scatter.canPlace(x, z, r)) continue;
    if (isGrass) push('grass', x, z, range(rng, 0.6, 1.4), zonePalette(zone));
    else push('shrub', x, z, range(rng, 0.6, 1.2), zonePalette(zone));
  }
  stage('micro');

  // 6) 主地标环：白台地周围的策展灌木+草+岩
  const hx = manifest.hero.x;
  const hz = manifest.hero.z;
  for (let i = 0; i < 56; i++) {
    const a = rng() * Math.PI * 2;
    const r = range(rng, 1.5, 2.15);
    const x = hx + Math.cos(a) * r;
    const z = hz + Math.sin(a) * r;
    if (!free(x, z, 0.08) || !scatter.canPlace(x, z, 0.08)) continue;
    const roll = rng();
    const kind: VegKind = roll < 0.4 ? 'shrub' : roll < 0.7 ? 'treeC' : roll < 0.88 ? 'grass' : 'rock';
    push(kind, x, z, range(rng, 0.8, 1.25), PALETTES.hero);
  }
  stage('hero');

  return { items, stats };
}

function isRockPalette(zone: string): readonly number[] {
  return zone === 'eco' ? [0xc9cbb8, 0xb7b9a8] : [0xd9dad0, 0xc2c4b6];
}
