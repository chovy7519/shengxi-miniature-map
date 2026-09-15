/** 水处理/冷却设施：圆形水槽 + 双冷却塔 + 连接管线。 */
import { CylinderGeometry, Group, Mesh, TorusGeometry } from 'three';
import { createBeveledBox, createPipe } from '../geometry/createBeveledBox';
import type { Rng } from '../seededRng';
import { materialKit } from './materialKit';

export function createWaterFacility(rng: Rng): Group {
  const g = new Group();
  g.name = 'WaterFacility';

  const basinR = 0.26 + rng() * 0.06;
  const basin = new Mesh(new CylinderGeometry(basinR, basinR * 1.06, 0.07, 20), materialKit.white);
  basin.name = 'Basin';
  basin.position.y = 0.035;

  const water = new Mesh(new CylinderGeometry(basinR * 0.88, basinR * 0.88, 0.02, 20), materialKit.teal);
  water.name = 'BasinWater';
  water.position.y = 0.062;

  const towers = new Group();
  towers.name = 'CoolingTowers';
  const n = 2;
  for (let i = 0; i < n; i++) {
    const h = 0.3 + rng() * 0.18;
    const tower = new Mesh(new CylinderGeometry(0.055, 0.085, h, 12), materialKit.white);
    tower.name = `Tower${i}`;
    const a = (i / n) * Math.PI * 2 + rng();
    tower.position.set(Math.cos(a) * basinR * 0.42, 0.07 + h / 2, Math.sin(a) * basinR * 0.42);
    towers.add(tower);
    const rim = new Mesh(new TorusGeometry(0.052, 0.008, 6, 12), materialKit.grey);
    rim.name = `TowerRim${i}`;
    rim.rotation.x = Math.PI / 2;
    rim.position.set(tower.position.x, 0.07 + h, tower.position.z);
    towers.add(rim);
  }

  const pump = new Mesh(createBeveledBox(0.16, 0.1, 0.12, 0.01), materialKit.grey);
  pump.name = 'PumpBox';
  pump.position.set(-basinR * 1.05, 0.05, basinR * 0.4);

  const pipe = new Mesh(
    createPipe(
      [
        [-basinR * 1.05, 0.1, basinR * 0.4],
        [-basinR * 0.4, 0.12, basinR * 0.6],
        [basinR * 0.3, 0.1, basinR * 0.72],
      ],
      0.014,
    ),
    materialKit.midGrey,
  );
  pipe.name = 'Pipe';

  g.add(basin, water, towers, pump, pipe);
  return g;
}
