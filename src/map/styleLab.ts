/** Fixed palette and scale constants (单位：1U = 单个地块边长). */

export const U = 1;
export const GRID = 15;
export const MAP_SIZE = GRID * U;
/** 世界坐标：地图中心为原点，col/row → x/z */
export const gridToWorld = (col: number, row: number): [number, number] => [
  (col - (GRID - 1) / 2) * U,
  (row - (GRID - 1) / 2) * U,
];

export const TILE_THICKNESS = 0.08;
export const TILE_GAP = 0.024;
export const TILE_BEVEL = 0.02;
export const TILE_MAX_LIFT = 0.06;

export const TREE_HEIGHT: [number, number] = [0.2, 0.45];
export const BUILDING_HEIGHT: [number, number] = [0.35, 0.75];
export const FACILITY_HEIGHT: [number, number] = [0.8, 1.4];
export const LANDMARK_HEIGHT: [number, number] = [1.8, 2.6];
export const LANDMARK_FOOTPRINT = 2.5;

export const SEED = 7;

export const PALETTE = {
  warmWhite: 0xf2f4ea,
  paleGreen: 0xdce6c8,
  ecoYellowGreen: 0x96ba4e,
  ecoDeepGreen: 0x5b7c39,
  water: 0x35aeb4,
  waterDeep: 0x177c89,
  industrialGrey: 0x5a646a,
  industrialDark: 0x23282a,
  hazardYellow: 0xc9a02e,
  warmBrown: 0xc8905e,
  heroOrange: 0xefa21c,
  heroGlow: 0xefe13c,
  studioBg: 0xadadad,
  studioBgDark: 0x10181a,
  groundShadow: 0x26302b,
} as const;

export const TREE_LEAF_COLORS = [0x3e6b34, 0x6f8f4a, 0x9cb84e, 0xc9c05a, 0xb98a3a, 0x8f4a3a] as const;
