/** 橙黄色格构塔吊：基座/塔身/横臂/配重/吊钩/发光标记。局部原点在地面中心。 */
import { BoxGeometry, CylinderGeometry, Group, Mesh } from 'three';
import { createBeveledBox } from '../geometry/createBeveledBox';
import type { Rng } from '../seededRng';
import { materialKit } from '../buildings/materialKit';

function latticeColumn(height: number, width: number, postSize: number): Group {
  const g = new Group();
  const postGeom = new BoxGeometry(postSize, height, postSize);
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const post = new Mesh(postGeom, materialKit.orange);
    post.name = 'Post';
    post.position.set((sx * width) / 2, height / 2, (sz * width) / 2);
    g.add(post);
  }
  const rings = Math.max(2, Math.round(height / 0.14));
  const braceGeomH = new BoxGeometry(width * 0.96, postSize * 0.7, postSize * 0.7);
  const braceGeomD = new BoxGeometry(width * 1.3, postSize * 0.6, postSize * 0.6);
  for (let i = 0; i <= rings; i++) {
    const y = (i / rings) * height;
    const ring1 = new Mesh(braceGeomH, materialKit.orange);
    ring1.name = 'Brace';
    ring1.position.set(0, y, 0);
    g.add(ring1);
    const ring2 = new Mesh(braceGeomH, materialKit.orange);
    ring2.name = 'Brace';
    ring2.rotation.y = Math.PI / 2;
    ring2.position.set(0, y, 0);
    g.add(ring2);
    if (i < rings) {
      const y2 = ((i + 0.5) / rings) * height;
      for (const side of [0, 1]) {
        const diag = new Mesh(braceGeomD, materialKit.orange);
        diag.name = 'Diag';
        diag.rotation.z = Math.PI / 4 + side * Math.PI / 2;
        diag.rotation.y = side ? Math.PI / 2 : 0;
        diag.position.set(0, y2, side ? 0 : 0);
        g.add(diag);
      }
    }
  }
  return g;
}

function latticeJib(length: number): Group {
  const g = new Group();
  const railGeom = new BoxGeometry(0.014, 0.014, length);
  for (const sz of [-1, 1]) {
    const rail = new Mesh(railGeom, materialKit.orange);
    rail.name = 'JibRail';
    rail.position.set(0, 0.02, (sz * 0.032));
    rail.position.z = sz * 0.032;
    g.add(rail);
  }
  const n = Math.round(length / 0.11);
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * length;
    const vert = new Mesh(new BoxGeometry(0.01, 0.05, 0.075), materialKit.orange);
    vert.name = 'JibVert';
    vert.position.set(x, 0.02, 0);
    g.add(vert);
    if (i < n) {
      const xm = ((i + 0.5) / n) * length;
      const diag = new Mesh(new BoxGeometry(0.13, 0.008, 0.008), materialKit.orange);
      diag.name = 'JibDiag';
      diag.position.set(xm, 0.045, 0.016);
      diag.rotation.z = (i % 2 ? 1 : -1) * 0.42;
      g.add(diag);
      const diag2 = diag.clone();
      diag2.name = 'JibDiag';
      diag2.position.z = -0.016;
      g.add(diag2);
    }
  }
  return g;
}

export interface TowerCrane {
  group: Group;
  /** 回转臂（吊臂+配重+吊钩）：底座吸附后仅此部分自由转动 */
  arm: Group;
  topY: number;
}

export function createTowerCrane(rng: Rng): TowerCrane {
  const g = new Group();
  g.name = 'TowerCrane';

  const base = new Mesh(createBeveledBox(0.2, 0.07, 0.2, 0.012), materialKit.grey);
  base.name = 'CraneBase';
  base.position.y = 0.035;
  g.add(base);

  const towerH = 1.15 + rng() * 0.2;
  const tower = latticeColumn(towerH, 0.085, 0.013);
  tower.name = 'CraneTower';
  tower.position.y = 0.07;
  g.add(tower);

  const slew = new Mesh(createBeveledBox(0.12, 0.06, 0.12, 0.01), materialKit.dark);
  slew.name = 'Slew';
  slew.position.y = 0.07 + towerH + 0.03;
  g.add(slew);

  const cab = new Mesh(createBeveledBox(0.09, 0.08, 0.09, 0.012), materialKit.dark);
  cab.name = 'Cab';
  cab.position.set(0.0, slew.position.y + 0.02, 0.06);
  g.add(cab);

  const jibLen = 0.8 + rng() * 0.15;
  const arm = new Group();
  arm.name = 'CraneArm';
  const jib = latticeJib(jibLen);
  jib.name = 'Jib';
  jib.position.x = 0.05;
  arm.add(jib);

  const counterJib = new Mesh(createBeveledBox(0.3, 0.016, 0.09, 0.006), materialKit.orange);
  counterJib.name = 'CounterJib';
  counterJib.position.set(-0.16, 0.02, 0);
  arm.add(counterJib);

  const weight = new Mesh(createBeveledBox(0.07, 0.09, 0.1, 0.008), materialKit.dark);
  weight.name = 'Counterweight';
  weight.position.set(-0.29, -0.03, 0);
  arm.add(weight);

  const trolley = new Mesh(createBeveledBox(0.035, 0.02, 0.05, 0.006), materialKit.dark);
  trolley.name = 'Trolley';
  trolley.position.set(jibLen * 0.72, 0.0, 0);
  arm.add(trolley);

  const cableLen = 0.16 + rng() * 0.14;
  const cable = new Mesh(new CylinderGeometry(0.003, 0.003, cableLen, 5), materialKit.dark);
  cable.name = 'HookCable';
  cable.position.set(jibLen * 0.72, -cableLen / 2, 0);
  arm.add(cable);
  const hook = new Mesh(new BoxGeometry(0.016, 0.02, 0.012), materialKit.orange);
  hook.name = 'Hook';
  hook.position.set(jibLen * 0.72, -cableLen - 0.01, 0);
  arm.add(hook);

  arm.position.y = slew.position.y + 0.05;
  g.add(arm);

  const apexH = 0.14;
  const apex = latticeColumn(apexH, 0.03, 0.008);
  apex.name = 'Apex';
  apex.position.y = arm.position.y + 0.02;
  g.add(apex);

  for (const [tx, ty] of [
    [jibLen * 0.5, 0],
    [jibLen * 0.95, 0],
    [-0.28, 0],
  ] as const) {
    const tie = new Mesh(new CylinderGeometry(0.003, 0.003, 1, 5), materialKit.grey);
    tie.name = 'TieBar';
    const dx = tx;
    const dy = apexH + 0.02 - ty;
    const len = Math.hypot(dx, dy);
    tie.scale.y = len;
    tie.position.set(dx / 2, 0.02 + dy / 2, 0);
    tie.rotation.z = -Math.atan2(dy, dx) + Math.PI / 2;
    arm.add(tie);
  }

  const beacon = new Mesh(new CylinderGeometry(0.008, 0.008, 0.03, 6), materialKit.glowOrange);
  beacon.name = 'ApexBeacon';
  beacon.position.y = arm.position.y + apexH + 0.04;
  const beaconHalo = new Mesh(new CylinderGeometry(0.02, 0.02, 0.05, 6), materialKit.haloOrange);
  beaconHalo.name = 'ApexBeaconHalo';
  beaconHalo.position.y = beacon.position.y;
  g.add(beacon, beaconHalo);

  const tipLight = new Mesh(new BoxGeometry(0.014, 0.014, 0.014), materialKit.glowOrange);
  tipLight.name = 'JibTipLight';
  tipLight.position.set(0.05 + jibLen - 0.01, 0.05, 0);
  const tipLightHalo = new Mesh(new BoxGeometry(0.034, 0.034, 0.034), materialKit.haloOrange);
  tipLightHalo.name = 'JibTipLightHalo';
  tipLightHalo.position.copy(tipLight.position);
  g.add(tipLight, tipLightHalo);

  return { group: g, arm, topY: 0.07 + towerH + 0.05 + apexH + 0.06 };
}
