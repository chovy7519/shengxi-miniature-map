/** 设施布点：确定性生成四类普通设施的位置/朝向，并提供占位查询供植被避让。 */
import { creekWidthAt, distToCreek, riverNearest, riverWidthAt, type MapManifest } from './manifest';
import { mulberry32, range } from '../modeling/seededRng';

export type FacilityKind = 'pylon' | 'pod' | 'waterworks' | 'room';

export interface FacilityPlacement {
  kind: FacilityKind;
  x: number;
  z: number;
  rotY: number;
  scale: number;
  zone: 'industrial' | 'eco' | 'warm' | 'central';
}

/** 设施占位半径（植被避让） */
export const FACILITY_RADIUS: Record<FacilityKind, number> = {
  pylon: 0.22,
  pod: 0.42,
  waterworks: 0.4,
  room: 0.34,
};

interface Spot {
  x: number;
  z: number;
  r: number;
}

function makeOccupancy() {
  const spots: Spot[] = [];
  return {
    list: spots,
    tryAdd(x: number, z: number, r: number): boolean {
      for (const s of spots) {
        const rr = s.r + r;
        if ((x - s.x) ** 2 + (z - s.z) ** 2 < rr * rr) return false;
      }
      spots.push({ x, z, r });
      return true;
    },
    blocked(x: number, z: number, r: number): boolean {
      for (const s of spots) {
        const rr = s.r + r;
        if ((x - s.x) ** 2 + (z - s.z) ** 2 < rr * rr) return true;
      }
      return false;
    },
  };
}

const PLAN: Array<{ kind: FacilityKind; zone: FacilityPlacement['zone']; count: number; r: number }> = [
  { kind: 'pod', zone: 'industrial', count: 7, r: 0.4 },
  { kind: 'room', zone: 'industrial', count: 4, r: 0.32 },
  { kind: 'pylon', zone: 'industrial', count: 4, r: 0.2 },
  { kind: 'waterworks', zone: 'eco', count: 3, r: 0.38 },
  { kind: 'room', zone: 'eco', count: 2, r: 0.3 },
  { kind: 'pylon', zone: 'eco', count: 2, r: 0.2 },
  { kind: 'room', zone: 'warm', count: 9, r: 0.32 },
  { kind: 'pylon', zone: 'warm', count: 5, r: 0.2 },
  { kind: 'waterworks', zone: 'warm', count: 2, r: 0.38 },
  { kind: 'pod', zone: 'warm', count: 3, r: 0.4 },
  { kind: 'pylon', zone: 'central', count: 3, r: 0.2 },
  { kind: 'room', zone: 'central', count: 2, r: 0.3 },
];

export interface SiteLayout {
  facilities: FacilityPlacement[];
  occupied: (x: number, z: number, r: number) => boolean;
}

export function buildSiteLayout(manifest: MapManifest, seed: number): SiteLayout {
  const rng = mulberry32(seed * 31337 + 101);
  const occ = makeOccupancy();
  const facilities: FacilityPlacement[] = [];

  // 主地标占位（最大优先），次级地标独立占位
  occ.tryAdd(manifest.hero.x, manifest.hero.z, 1.45);
  occ.tryAdd(manifest.secondary.x, manifest.secondary.z, 0.85);

  const tileZone = new Map<string, FacilityPlacement['zone']>();
  for (const t of manifest.tiles) {
    if (t.missing || t.faded || t.region === 'hero') continue;
    if (t.region === 'industrial' || t.region === 'eco' || t.region === 'warm' || t.region === 'central') {
      tileZone.set(`${t.col},${t.row}`, t.region);
    }
  }

  for (const item of PLAN) {
    let placed = 0;
    let guard = 0;
    while (placed < item.count && guard++ < 600) {
      const t = manifest.tiles[Math.floor(rng() * manifest.tiles.length)];
      if (!t || t.missing || t.faded) continue;
      if (tileZone.get(`${t.col},${t.row}`) !== item.zone) continue;
      const x = t.x + Math.round(range(rng, -0.22, 0.22) / 0.25) * 0.25;
      const z = t.z + Math.round(range(rng, -0.22, 0.22) / 0.25) * 0.25;
      const rn = riverNearest(x, z);
      if (rn.dist < riverWidthAt(rn.t) * 0.5 + 0.3) continue;
      if (distToCreek(x, z) < 0.3 + creekWidthAt(0.5)) continue;
      if (Math.hypot(x - manifest.pond.x, z - manifest.pond.z) < manifest.pond.r + 0.4) continue;
      if (!occ.tryAdd(x, z, item.r)) continue;
      facilities.push({
        kind: item.kind,
        x,
        z,
        rotY: Math.floor(rng() * 4) * (Math.PI / 2),
        scale: range(rng, 0.9, 1.18),
        zone: item.zone,
      });
      placed++;
    }
  }

  return {
    facilities,
    occupied: (x, z, r) => occ.blocked(x, z, r),
  };
}
