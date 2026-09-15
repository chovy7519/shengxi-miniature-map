/** 次级地标：黄色模块组 + 小型吊塔。独立焦点，体量与亮度受控，整体低于主塔。 */
import { BoxGeometry, CylinderGeometry, Group, Mesh } from 'three';
import { createBeveledBox } from '../geometry/createBeveledBox';
import { createTowerCrane } from './createTowerCrane';
import type { Rng } from '../seededRng';
import { materialKit } from '../buildings/materialKit';

export const SECONDARY_FOOTPRINT = 1.5;

export function createSecondaryLandmark(rng: Rng): Group {
  const g = new Group();
  g.name = 'SecondaryLandmark';

  // 混凝土 pad：吸附 0.25U 网格
  const pad = new Mesh(createBeveledBox(1.5, 0.05, 1.25, 0.01), materialKit.grey);
  pad.name = 'Pad';
  pad.position.y = 0.025;
  g.add(pad);

  // 黄色模块 A（主模块）：叠两层
  const moduleA = new Mesh(createBeveledBox(0.56, 0.3, 0.42, 0.014), materialKit.hazard);
  moduleA.name = 'YellowModuleA';
  moduleA.position.set(-0.32, 0.2, 0.1);
  const moduleATop = new Mesh(createBeveledBox(0.34, 0.12, 0.3, 0.01), materialKit.midGrey);
  moduleATop.name = 'ModuleATop';
  moduleATop.position.set(-0.38, 0.41, 0.06);
  g.add(moduleA, moduleATop);

  // 发光带：模块 A 顶缘细条（半透明发光层）
  const band = new Mesh(new BoxGeometry(0.58, 0.014, 0.02), materialKit.glowYellow);
  band.name = 'ModuleGlowBand';
  band.position.set(-0.32, 0.362, 0.32);
  g.add(band);

  // 黄色模块 B：矮罐列
  for (let i = 0; i < 3; i++) {
    const tank = new Mesh(new CylinderGeometry(0.09, 0.09, 0.22, 12), materialKit.hazard);
    tank.name = 'YellowTank';
    tank.position.set(0.28 + i * 0.2, 0.16, -0.22);
    g.add(tank);
  }

  // 连接管线 + 小设备箱
  const link = new Mesh(new CylinderGeometry(0.014, 0.014, 0.5, 8), materialKit.midGrey);
  link.name = 'LinkPipe';
  link.rotation.z = Math.PI / 2;
  link.position.set(-0.05, 0.12, 0.12);
  const box = new Mesh(createBeveledBox(0.18, 0.1, 0.16, 0.008), materialKit.dark);
  box.name = 'UtilityBox';
  box.position.set(0.1, 0.1, 0.38);
  g.add(link, box);

  // 小型吊塔：整体缩放，底座吸附，仅吊臂自由转
  const crane = createTowerCrane(rng);
  crane.group.scale.setScalar(0.55);
  crane.group.position.set(0.5, 0.05, 0.25);
  crane.group.rotation.y = Math.PI / 2;
  crane.arm.rotation.y = -0.5;
  g.add(crane.group);

  return g;
}
