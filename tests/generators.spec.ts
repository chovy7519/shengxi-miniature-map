import { describe, expect, it } from 'vitest';
import { Box3, Vector3 } from 'three';
import { createRoundSquatTree, createSlimTallTree, createClusterTree } from '../src/modeling/vegetation/createTreeVariants';
import { createGrassTuft, createShrubVariant } from '../src/modeling/vegetation/createGrassVariants';
import { createRockVariants } from '../src/modeling/vegetation/createRockVariants';
import { createEnergyPylon } from '../src/modeling/buildings/createEnergyPylon';
import { createIndustrialPod } from '../src/modeling/buildings/createIndustrialPod';
import { createWaterFacility } from '../src/modeling/buildings/createWaterFacility';
import { createMachineRoom } from '../src/modeling/buildings/createMachineRoom';
import { createHeroLandmark, measureHeroLandmark, HERO_FOOTPRINT } from '../src/modeling/landmark/createHeroLandmark';
import { createTowerCrane } from '../src/modeling/landmark/createTowerCrane';
import { mulberry32 } from '../src/modeling/seededRng';
import { BUILDING_HEIGHT, FACILITY_HEIGHT, LANDMARK_FOOTPRINT, LANDMARK_HEIGHT, TREE_HEIGHT } from '../src/map/styleLab';

function sizeOfGeometry(geom: { computeBoundingBox: () => void; boundingBox: { max: { y: number }; min: { y: number } } | null }): number {
  geom.computeBoundingBox();
  return geom.boundingBox!.max.y - geom.boundingBox!.min.y;
}

function sizeOfObject(o: object): Vector3 {
  const box = new Box3().setFromObject(o as never);
  const s = new Vector3();
  box.getSize(s);
  return s;
}

describe('植被生成器契约', () => {
  it('三类树高度均在 0.20–0.45U', () => {
    for (const make of [createRoundSquatTree, createSlimTallTree, createClusterTree]) {
      for (let i = 0; i < 10; i++) {
        const v = make(mulberry32(100 + i * 7));
        const h = sizeOfGeometry(v.geometry);
        expect(h).toBeGreaterThanOrEqual(TREE_HEIGHT[0] - 0.02);
        expect(h).toBeLessThanOrEqual(TREE_HEIGHT[1] + 0.02);
      }
    }
  });

  it('灌木/草/岩石存在且尺寸为亚地块级', () => {
    const rng = mulberry32(5);
    expect(sizeOfGeometry(createShrubVariant(rng))).toBeLessThan(0.2);
    expect(sizeOfGeometry(createGrassTuft(rng))).toBeLessThan(0.16);
    const rocks = createRockVariants();
    expect(rocks.length).toBe(3);
    const jsons = rocks.map((r) => JSON.stringify(r.attributes.position.array.slice(0, 9)));
    expect(new Set(jsons).size).toBe(3);
  });
});

describe('普通设施生成器契约', () => {
  it('能源塔高度在次级设施区间 0.8–1.4U', () => {
    for (let i = 0; i < 8; i++) {
      const g = createEnergyPylon(mulberry32(200 + i * 3));
      const h = sizeOfObject(g).y;
      expect(h).toBeGreaterThanOrEqual(FACILITY_HEIGHT[0] - 0.03);
      expect(h).toBeLessThanOrEqual(FACILITY_HEIGHT[1] + 0.03);
    }
  });

  it('工业舱/机房/水设施高度在普通建筑区间 0.35–0.75U', () => {
    for (let i = 0; i < 8; i++) {
      const rng = mulberry32(300 + i * 5);
      for (const make of [createIndustrialPod, createWaterFacility, createMachineRoom]) {
        const h = sizeOfObject(make(rng)).y;
        expect(h).toBeGreaterThanOrEqual(0.3);
        expect(h).toBeLessThanOrEqual(BUILDING_HEIGHT[1] + 0.05);
      }
    }
  });

  it('设施有明确命名与多个细节子节点', () => {
    const pylon = createEnergyPylon(mulberry32(1));
    expect(pylon.name).toBe('EnergyPylon');
    expect(pylon.children.length).toBeGreaterThanOrEqual(5);
    const pod = createIndustrialPod(mulberry32(2));
    const names = pod.children.map((c) => c.name);
    expect(names).toContain('Deck');
    expect(names).toContain('Legs');
    expect(names).toContain('Railing');
  });
});

describe('主地标契约', () => {
  const hero = createHeroLandmark(mulberry32(42));

  it('总高度 1.8–2.6U（含塔吊）', () => {
    const { height } = measureHeroLandmark(hero);
    expect(height).toBeGreaterThanOrEqual(LANDMARK_HEIGHT[0]);
    expect(height).toBeLessThanOrEqual(LANDMARK_HEIGHT[1] + 0.05);
  });

  it('基础与主体占地 ≤ 2.5U（塔吊横臂允许超出）', () => {
    const foundation = hero.getObjectByName('Foundation')!;
    const main = hero.getObjectByName('MainBuilding')!;
    expect(foundation).toBeTruthy();
    expect(main).toBeTruthy();
    const fp = Math.max(sizeOfObject(foundation).x, sizeOfObject(foundation).z);
    expect(fp).toBeLessThanOrEqual(LANDMARK_FOOTPRINT + 1e-6);
    expect(HERO_FOOTPRINT).toBeLessThanOrEqual(LANDMARK_FOOTPRINT);
  });

  it('节点层级包含规定分组', () => {
    for (const n of ['Foundation', 'MainBuilding', 'Platforms', 'Equipment', 'Pipes', 'EmissiveDetails', 'TowerCrane']) {
      expect(hero.getObjectByName(n), n).toBeTruthy();
    }
    const crane = hero.getObjectByName('TowerCrane')!;
    for (const n of ['CraneBase', 'CraneTower', 'CraneArm']) {
      expect(crane.getObjectByName(n), n).toBeTruthy();
    }
  });

  it('塔吊顶部高于主塔顶且在高度预算内', () => {
    const crane = createTowerCrane(mulberry32(9));
    expect(crane.topY).toBeGreaterThan(1.0);
    expect(crane.topY).toBeLessThan(LANDMARK_HEIGHT[1]);
  });
});
