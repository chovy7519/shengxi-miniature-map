/** 白色竖向能源塔：基座 + 锥柱 + 分段机匣 + 双鳍 + 发光顶。次级设施高度 0.8–1.4U。 */
import { BoxGeometry, CylinderGeometry, Group, Mesh } from 'three';
import { createBeveledBox } from '../geometry/createBeveledBox';
import type { Rng } from '../seededRng';
import { materialKit } from './materialKit';

export function createEnergyPylon(rng: Rng): Group {
  const g = new Group();
  g.name = 'EnergyPylon';

  const pad = new Mesh(createBeveledBox(0.3, 0.04, 0.3, 0.012), materialKit.grey);
  pad.name = 'Pad';
  pad.position.y = 0.02;

  const height = 0.85 + rng() * 0.4;
  const column = new Mesh(new CylinderGeometry(0.03, 0.05, height * 0.62, 8), materialKit.white);
  column.name = 'Column';
  column.position.y = 0.04 + height * 0.31;

  const housing = new Mesh(createBeveledBox(0.13, height * 0.3, 0.13, 0.015), materialKit.white);
  housing.name = 'Housing';
  housing.position.y = 0.04 + height * 0.62 + height * 0.15;

  const band = new Mesh(new CylinderGeometry(0.075, 0.075, 0.025, 10), materialKit.midGrey);
  band.name = 'Band';
  band.position.y = 0.04 + height * 0.62;

  const fin = new Mesh(new BoxGeometry(0.008, height * 0.22, 0.1), materialKit.grey);
  fin.name = 'FinL';
  fin.position.set(-0.085, 0.04 + height * 0.5, 0);
  const fin2 = fin.clone();
  fin2.name = 'FinR';
  fin2.position.x = 0.085;

  const tip = new Mesh(new CylinderGeometry(0.022, 0.022, 0.06, 8), materialKit.glowWhite);
  tip.name = 'TipGlow';
  tip.position.y = 0.04 + height * 0.62 + height * 0.3 + 0.03;
  const tipHalo = new Mesh(new CylinderGeometry(0.05, 0.05, 0.1, 8), materialKit.haloWhite);
  tipHalo.name = 'TipGlowHalo';
  tipHalo.position.y = tip.position.y;

  g.add(pad, column, band, housing, fin, fin2, tip, tipHalo);
  return g;
}
