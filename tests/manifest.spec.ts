import { describe, expect, it } from 'vitest';
import { buildManifest, riverTiles, distToRiver } from '../src/map/manifest';
import { GRID } from '../src/map/styleLab';

describe('map manifest', () => {
  const m = buildManifest(7);

  it('包含正好 225 个地块，坐标唯一', () => {
    expect(m.tiles.length).toBe(GRID * GRID);
    const keys = new Set(m.tiles.map((t) => `${t.col},${t.row}`));
    expect(keys.size).toBe(GRID * GRID);
  });

  it('主地标位于 (8,6) 且在网格内', () => {
    expect(m.hero.col).toBe(8);
    expect(m.hero.row).toBe(6);
  });

  it('河流覆盖至少 10 个地块且连续贯穿', () => {
    const rt = riverTiles(m);
    expect(rt.length).toBeGreaterThanOrEqual(10);
    const rows = rt.map((t) => t.row);
    expect(Math.max(...rows) - Math.min(...rows)).toBeGreaterThanOrEqual(10);
  });

  it('区域组织：工业在右上、生态在右下、暖区在左', () => {
    const at = (c: number, r: number) => m.tiles[r * GRID + c].region;
    expect(at(12, 2)).toBe('industrial');
    expect(at(12, 12)).toBe('eco');
    expect(['warm', 'central']).toContain(at(2, 8));
  });

  it('外围一圈全部 faded 且部分缺块，内部不缺块', () => {
    for (const t of m.tiles) {
      const edge = t.col === 0 || t.col === GRID - 1 || t.row === 0 || t.row === GRID - 1;
      if (edge) expect(t.faded).toBe(true);
      else expect(t.missing).toBe(false);
    }
    const missingCount = m.tiles.filter((t) => t.missing).length;
    expect(missingCount).toBeGreaterThan(0);
    expect(missingCount).toBeLessThan(14);
  });

  it('河流距离函数稳定', () => {
    expect(distToRiver(0, 0)).toBeLessThan(0.5);
    expect(distToRiver(7, 0)).toBeGreaterThan(2);
  });
});
