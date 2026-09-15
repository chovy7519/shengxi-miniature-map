/** 小型机房/能源舱：主体 + 屋顶机组 + 门板 + 百叶 + 侧管。暖区用奶油色墙面。 */
import { BoxGeometry, CylinderGeometry, Group, Mesh } from 'three';
import { createBeveledBox } from '../geometry/createBeveledBox';
import type { Rng } from '../seededRng';
import { materialKit } from './materialKit';

export function createMachineRoom(rng: Rng, warm = false): Group {
  const g = new Group();
  g.name = 'MachineRoom';

  const w = 0.4 + rng() * 0.2;
  const d = 0.3 + rng() * 0.18;
  const h = 0.28 + rng() * 0.18;

  const body = new Mesh(createBeveledBox(w, h, d, 0.014), warm ? materialKit.cream : materialKit.white);
  body.name = 'Body';
  body.position.y = h / 2;

  const roofUnit = new Group();
  roofUnit.name = 'RoofUnits';
  const unit = new Mesh(createBeveledBox(w * 0.34, 0.06, d * 0.4, 0.008), materialKit.grey);
  unit.name = 'RoofUnit';
  unit.position.set(-w * 0.18, h + 0.03, 0);
  const vent = new Mesh(new CylinderGeometry(0.03, 0.03, 0.05, 10), materialKit.midGrey);
  vent.name = 'Vent';
  vent.position.set(w * 0.2, h + 0.025, -d * 0.14);
  roofUnit.add(unit, vent);

  const door = new Mesh(new BoxGeometry(w * 0.3, h * 0.72, 0.012), materialKit.midGrey);
  door.name = 'Door';
  door.position.set(w * 0.12, h * 0.38, d / 2 + 0.004);

  const louvre = new Mesh(new BoxGeometry(w * 0.72, h * 0.24, 0.01), materialKit.grey);
  louvre.name = 'Louvre';
  louvre.position.set(-w * 0.08, h * 0.42, d / 2 + 0.003);

  const tank = new Mesh(new CylinderGeometry(0.045, 0.045, h * 0.8, 10), materialKit.grey);
  tank.name = 'SideTank';
  tank.position.set(-w / 2 - 0.055, (h * 0.8) / 2, 0);

  const foot = new Mesh(createBeveledBox(w + 0.06, 0.025, d + 0.06, 0.008), materialKit.grey);
  foot.name = 'Foot';
  foot.position.y = 0.0125;

  g.add(foot, body, roofUnit, door, louvre, tank);
  return g;
}
