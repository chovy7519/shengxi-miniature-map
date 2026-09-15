/** 中央主地标：三层白色阶梯基础 + 中央主塔 + 侧平台设备 + 管线 + 橙黄塔吊 + 发光细节。 */
import { Box3, BoxGeometry, CylinderGeometry, Group, Mesh, TorusGeometry, Vector3 } from 'three';
import { createBeveledBox, createPipe, mergeAll } from '../geometry/createBeveledBox';
import { createTowerCrane } from './createTowerCrane';
import type { Rng } from '../seededRng';
import { materialKit } from '../buildings/materialKit';

export const HERO_FOOTPRINT = 2.3;

export function createHeroLandmark(rng: Rng): Group {
  const g = new Group();
  g.name = 'HeroLandmark';

  // ---- Foundation：三层阶梯
  const foundation = new Group();
  foundation.name = 'Foundation';
  const tiers = [
    { s: HERO_FOOTPRINT, h: 0.12, y: 0.06 },
    { s: HERO_FOOTPRINT * 0.8, h: 0.11, y: 0.175 },
    { s: HERO_FOOTPRINT * 0.61, h: 0.1, y: 0.28 },
  ];
  tiers.forEach((t, i) => {
    const tier = new Mesh(createBeveledBox(t.s, t.h, t.s, 0.02), materialKit.white);
    tier.name = `Tier${i + 1}`;
    tier.position.y = t.y;
    foundation.add(tier);
  });
  // 台阶
  for (let i = 0; i < 3; i++) {
    const step = new Mesh(createBeveledBox(0.5, 0.05, 0.16 - i * 0.045, 0.008), materialKit.grey);
    step.name = 'Step';
    step.position.set(-HERO_FOOTPRINT / 2 + 0.28 + i * 0.14, 0.045 + i * 0.052, HERO_FOOTPRINT / 2 - 0.02);
    step.rotation.y = 0;
    foundation.add(step);
  }
  g.add(foundation);

  // ---- MainBuilding：中央主塔（明显收分的锥形塔身，非圆筒冷却塔）
  const main = new Group();
  main.name = 'MainBuilding';
  const baseY = 0.33;
  const plinth = new Mesh(new CylinderGeometry(0.36, 0.42, 0.07, 24), materialKit.grey);
  plinth.name = 'Plinth';
  plinth.position.y = baseY + 0.035;
  const lower = new Mesh(new CylinderGeometry(0.24, 0.42, 0.62, 20), materialKit.white);
  lower.name = 'TowerLower';
  lower.position.y = baseY + 0.07 + 0.31;
  const bandBlue = new Mesh(new CylinderGeometry(0.3, 0.36, 0.05, 20), materialKit.midGrey);
  bandBlue.name = 'BandBlue';
  bandBlue.position.y = baseY + 0.07 + 0.31;
  const ringA = new Mesh(new TorusGeometry(0.26, 0.013, 8, 24), materialKit.grey);
  ringA.name = 'RingA';
  ringA.rotation.x = Math.PI / 2;
  ringA.position.y = baseY + 0.07 + 0.62;
  const upper = new Mesh(new CylinderGeometry(0.16, 0.23, 0.44, 18), materialKit.white);
  upper.name = 'TowerUpper';
  upper.position.y = baseY + 0.07 + 0.62 + 0.02 + 0.22;
  const crown = new Mesh(new CylinderGeometry(0.2, 0.17, 0.06, 18), materialKit.grey);
  crown.name = 'Crown';
  crown.position.y = baseY + 0.07 + 0.62 + 0.04 + 0.44 + 0.03;
  const mast = new Mesh(new CylinderGeometry(0.01, 0.014, 0.3, 8), materialKit.midGrey);
  mast.name = 'Mast';
  mast.position.y = crown.position.y + 0.03 + 0.15;
  main.add(plinth, lower, bandBlue, ringA, upper, crown, mast);
  g.add(main);

  // ---- 塔底工业平台密度：支撑桁架环 + 风扇单元 + 管廊 + 栏杆 + 黑灰工业模块
  const industry = new Group();
  industry.name = 'Industry';
  const legGeom = new BoxGeometry(0.022, 0.3, 0.022);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const leg = new Mesh(legGeom, materialKit.midGrey);
    leg.name = 'TowerLeg';
    leg.position.set(Math.cos(a) * 0.6, baseY - 0.15 + 0.15, Math.sin(a) * 0.6);
    leg.position.y = baseY - 0.15;
    industry.add(leg);
    if (i % 2 === 0) {
      const brace = new Mesh(new BoxGeometry(0.5, 0.014, 0.014), materialKit.midGrey);
      brace.name = 'TowerBrace';
      const a2 = ((i + 0.5) / 8) * Math.PI * 2;
      brace.position.set(Math.cos(a2) * 0.52, baseY - 0.1, Math.sin(a2) * 0.52);
      brace.rotation.y = -a2;
      industry.add(brace);
    }
  }
  const fanGeom = new CylinderGeometry(0.07, 0.07, 0.05, 12);
  const bladeGeom = new BoxGeometry(0.1, 0.008, 0.024);
  for (const [fx, fz] of [
    [-0.78, -0.78],
    [0.78, -0.78],
    [0.78, 0.78],
    [-0.78, 0.78],
  ]) {
    const fan = new Mesh(fanGeom, materialKit.dark);
    fan.name = 'FanUnit';
    fan.position.set(fx, 0.26, fz);
    const blade = new Mesh(bladeGeom, materialKit.grey);
    blade.name = 'FanBlade';
    blade.position.set(fx, 0.288, fz);
    blade.rotation.y = fx * fz;
    industry.add(fan, blade);
  }
  for (const [mx, mz] of [
    [0.5, 0.24],
    [0.5, -0.24],
    [-0.5, 0.24],
    [-0.5, -0.24],
  ]) {
    const module_ = new Mesh(createBeveledBox(0.22, 0.13, 0.2, 0.01), materialKit.dark);
    module_.name = 'IndustrialModule';
    module_.position.set(mx, 0.4, mz);
    industry.add(module_);
  }
  const rack = new Group();
  rack.name = 'PipeRack';
  for (let i = 0; i < 3; i++) {
    const rp = new Mesh(new CylinderGeometry(0.016, 0.016, 1.1, 8), i === 1 ? materialKit.grey : materialKit.midGrey);
    rp.name = 'RackPipe';
    rp.rotation.z = Math.PI / 2;
    rp.position.set(0, 0.46 + i * 0.045, 0.68);
    rack.add(rp);
  }
  for (const sx of [-0.35, 0, 0.35]) {
    const st = new Mesh(new BoxGeometry(0.02, 0.16, 0.02), materialKit.midGrey);
    st.name = 'RackStanchion';
    st.position.set(sx, 0.41, 0.68);
    rack.add(st);
  }
  industry.add(rack);
  const railGeom = new BoxGeometry(1.3, 0.008, 0.008);
  for (const rz of [0.86, -0.86]) {
    const rail = new Mesh(railGeom, materialKit.hazard);
    rail.name = 'Railing';
    rail.position.set(0, 0.315, rz);
    industry.add(rail);
    for (const px of [-0.55, 0, 0.55]) {
      const post = new Mesh(new BoxGeometry(0.012, 0.09, 0.012), materialKit.midGrey);
      post.name = 'RailingPost';
      post.position.set(px, 0.275, rz);
      industry.add(post);
    }
  }
  g.add(industry);

  // ---- Platforms：两侧检修平台（桁架边）
  const platforms = new Group();
  platforms.name = 'Platforms';
  const deckSpecs = [
    { x: 0.62, z: 0.55, w: 0.72, d: 0.42, r: 0.5 },
    { x: -0.66, z: -0.5, w: 0.56, d: 0.4, r: -0.9 },
  ];
  for (const ds of deckSpecs) {
    const deck = new Group();
    deck.name = 'ServiceDeck';
    const slab = new Mesh(createBeveledBox(ds.w, 0.045, ds.d, 0.01), materialKit.white);
    slab.name = 'Slab';
    slab.position.y = 0.165;
    deck.add(slab);
    const legs = new BoxGeometry(0.02, 0.16, 0.02);
    for (const [lx, lz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const leg = new Mesh(legs, materialKit.midGrey);
      leg.name = 'DeckLeg';
      leg.position.set((lx * ds.w) / 2.4, 0.08, (lz * ds.d) / 2.4);
      deck.add(leg);
    }
    const n = Math.round(ds.w / 0.09);
    for (let i = 0; i <= n; i++) {
      const truss = new Mesh(new BoxGeometry(0.008, 0.05, 0.008), materialKit.midGrey);
      truss.name = 'Truss';
      truss.position.set(-ds.w / 2 + (i / n) * ds.w, 0.2, ds.d / 2);
      deck.add(truss);
      if (i < n) {
        const tb = new Mesh(new BoxGeometry(0.09, 0.006, 0.006), materialKit.midGrey);
        tb.name = 'TrussBar';
        tb.position.set(-ds.w / 2 + ((i + 0.5) / n) * ds.w, 0.222, ds.d / 2);
        tb.rotation.z = (i % 2 ? 1 : -1) * 0.5;
        deck.add(tb);
      }
    }
    deck.position.set(ds.x, 0, ds.z);
    deck.rotation.y = ds.r;
    platforms.add(deck);
  }
  g.add(platforms);

  // ---- Equipment：设备箱与罐体
  const equipment = new Group();
  equipment.name = 'Equipment';
  const boxA = new Mesh(createBeveledBox(0.34, 0.16, 0.24, 0.012), materialKit.white);
  boxA.name = 'EquipmentBoxA';
  boxA.position.set(-0.55, 0.415, 0.6);
  const boxB = new Mesh(createBeveledBox(0.22, 0.12, 0.2, 0.01), materialKit.grey);
  boxB.name = 'EquipmentBoxB';
  boxB.position.set(-0.2, 0.395, 0.72);
  const tank = new Mesh(new CylinderGeometry(0.09, 0.09, 0.24, 12), materialKit.white);
  tank.name = 'Tank';
  tank.rotation.z = Math.PI / 2;
  tank.position.set(0.62, 0.415, -0.58);
  const pump = new Mesh(new CylinderGeometry(0.06, 0.07, 0.14, 10), materialKit.orange);
  pump.name = 'PumpHousing';
  pump.position.set(0.15, 0.4, -0.66);
  for (let i = 0; i < 4; i++) {
    const bollard = new Mesh(new CylinderGeometry(0.012, 0.012, 0.05, 6), materialKit.hazard);
    bollard.name = 'Bollard';
    const a = (i / 4) * Math.PI * 2 + 0.4;
    bollard.position.set(Math.cos(a) * 0.95, 0.255, Math.sin(a) * 0.95);
    equipment.add(bollard);
  }
  equipment.add(boxA, boxB, tank, pump);
  g.add(equipment);

  // ---- Pipes：管线
  const pipes = new Group();
  pipes.name = 'Pipes';
  const pipe1 = new Mesh(
    createPipe(
      [
        [0.1, baseY + 0.2, -0.3],
        [0.35, baseY + 0.24, -0.45],
        [0.55, baseY + 0.18, -0.58],
        [0.62, baseY + 0.12, -0.58],
      ],
      0.018,
    ),
    materialKit.grey,
  );
  pipe1.name = 'Pipe1';
  const pipe2 = new Mesh(
    createPipe(
      [
        [-0.3, baseY + 0.1, 0.45],
        [-0.45, baseY + 0.16, 0.55],
        [-0.55, baseY + 0.2, 0.6],
      ],
      0.014,
    ),
    materialKit.midGrey,
  );
  pipe2.name = 'Pipe2';
  const riser = new Mesh(new CylinderGeometry(0.02, 0.02, 0.5, 8), materialKit.grey);
  riser.name = 'Riser';
  riser.position.set(0.24, baseY + 0.3, 0.12);
  pipes.add(pipe1, pipe2, riser);
  g.add(pipes);

  // ---- 塔吊（放在台面上层一角）：底座吸附 0.25U 子网格与 90° 朝向，仅吊臂自由转
  const crane = createTowerCrane(rng);
  crane.group.position.set(0.5, 0.33, 0.5);
  crane.group.rotation.y = 0;
  crane.arm.rotation.y = -0.7;
  g.add(crane.group);

  // ---- EmissiveDetails：发光平台缘带 + 塔身辉光环 + 角部信标
  const glow = new Group();
  glow.name = 'EmissiveDetails';
  const rimGeom = mergeAll([
    new BoxGeometry(HERO_FOOTPRINT * 0.61 + 0.02, 0.014, 0.03).translate(0, 0, (HERO_FOOTPRINT * 0.61) / 2),
    new BoxGeometry(HERO_FOOTPRINT * 0.61 + 0.02, 0.014, 0.03).translate(0, 0, -(HERO_FOOTPRINT * 0.61) / 2),
    new BoxGeometry(0.03, 0.014, HERO_FOOTPRINT * 0.61 + 0.02).translate((HERO_FOOTPRINT * 0.61) / 2, 0, 0),
    new BoxGeometry(0.03, 0.014, HERO_FOOTPRINT * 0.61 + 0.02).translate(-(HERO_FOOTPRINT * 0.61) / 2, 0, 0),
  ]);
  const rim = new Mesh(rimGeom, materialKit.glowYellow);
  rim.name = 'PlatformRimGlow';
  rim.position.y = 0.325;
  glow.add(rim);

  const glowRing = new Mesh(new TorusGeometry(0.385, 0.012, 8, 28), materialKit.glowYellow);
  glowRing.name = 'TowerGlowRing';
  glowRing.rotation.x = Math.PI / 2;
  glowRing.position.y = baseY + 0.07 + 0.31 + 0.18;
  const glowRingHalo = new Mesh(new TorusGeometry(0.385, 0.036, 8, 28), materialKit.haloYellow);
  glowRingHalo.name = 'TowerGlowRingHalo';
  glowRingHalo.rotation.x = Math.PI / 2;
  glowRingHalo.position.y = glowRing.position.y;
  glow.add(glowRing, glowRingHalo);

  const coreGlow = new Mesh(new CylinderGeometry(0.12, 0.14, 0.1, 16), materialKit.glowYellow);
  coreGlow.name = 'CoreGlow';
  coreGlow.position.y = baseY + 0.085;
  const coreGlowHalo = new Mesh(new CylinderGeometry(0.17, 0.2, 0.16, 16), materialKit.haloYellow);
  coreGlowHalo.name = 'CoreGlowHalo';
  coreGlowHalo.position.y = baseY + 0.09;
  glow.add(coreGlow, coreGlowHalo);

  for (const [cx, cz] of [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ]) {
    const beacon = new Mesh(new CylinderGeometry(0.014, 0.014, 0.035, 6), materialKit.glowYellow);
    beacon.name = 'CornerBeacon';
    beacon.position.set((cx * HERO_FOOTPRINT * 0.39) / 1, 0.25, (cz * HERO_FOOTPRINT * 0.39) / 1);
    const beaconHalo = new Mesh(new CylinderGeometry(0.032, 0.032, 0.055, 6), materialKit.haloYellow);
    beaconHalo.name = 'CornerBeaconHalo';
    beaconHalo.position.copy(beacon.position);
    glow.add(beacon, beaconHalo);
  }
  g.add(glow);

  return g;
}

/** 契约测试用：主地标整体尺寸信息 */
export function measureHeroLandmark(g: Group): { height: number; footprint: number } {
  g.updateMatrixWorld(true);
  const box = new Box3().setFromObject(g);
  const size = new Vector3();
  box.getSize(size);
  return { height: size.y, footprint: Math.max(size.x, size.z) };
}
