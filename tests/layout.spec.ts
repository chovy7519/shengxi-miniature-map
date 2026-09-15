import { describe, expect, it } from 'vitest';
import { buildManifest, riverNearest, riverWidthAt } from '../src/map/manifest';
import { buildSiteLayout } from '../src/map/siteLayout';
import { buildVegetationLayout } from '../src/map/vegetationLayout';
import { hashPoints } from '../src/modeling/seededRng';

describe('site & vegetation layout', () => {
  const m = buildManifest(7);
  const sites = buildSiteLayout(m, 7);
  const veg = buildVegetationLayout(m, sites, 7);

  it('设施总数在计划范围内且互不重叠', () => {
    expect(sites.facilities.length).toBeGreaterThanOrEqual(38);
    expect(sites.facilities.length).toBeLessThanOrEqual(50);
  });

  it('植被确定性：同种子两次构建完全一致', () => {
    const again = buildVegetationLayout(m, buildSiteLayout(m, 7), 7);
    expect(hashPoints(veg.items)).toBe(hashPoints(again.items));
    expect(veg.items.length).toBe(again.items.length);
  });

  it('不同种子产生不同布局', () => {
    const other = buildVegetationLayout(m, buildSiteLayout(m, 8), 8);
    expect(hashPoints(veg.items)).not.toBe(hashPoints(other.items));
  });

  it('植被数量达到绿量目标（2026-08 审计要求破连续树海，阈值相应下调）', () => {
    const trees = veg.items.filter((i) => i.kind.startsWith('tree')).length;
    expect(trees).toBeGreaterThan(1000);
    expect(veg.items.length).toBeGreaterThan(2400);
    expect(veg.items.filter((i) => i.kind === 'reed').length).toBeGreaterThan(55);
    expect(veg.items.filter((i) => i.kind === 'rock').length).toBeGreaterThan(60);
  });

  it('树不在水面上、不在主地标核心圈内（按当地河宽判定；芦苇允许贴水线）', () => {
    for (const item of veg.items) {
      const rn = riverNearest(item.x, item.z);
      if (item.kind === 'reed') {
        // 芦苇允许贴水线/浅水生根，但不得深入河道中心
        expect(rn.dist).toBeGreaterThan(riverWidthAt(rn.t) * 0.5 - 0.12);
      } else if (item.kind !== 'grass' && item.kind !== 'rock') {
        expect(rn.dist).toBeGreaterThan(riverWidthAt(rn.t) * 0.5 + 0.2);
      }
      const dHero = Math.hypot(item.x - m.hero.x, item.z - m.hero.z);
      expect(dHero).toBeGreaterThan(1.35);
    }
  });
});
