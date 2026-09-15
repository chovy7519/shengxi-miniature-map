/** 环境：无缝摄影棚背景、地面、灯光、雾；支持亮/暗两个阶段（对应参考视频开场与主体）。 */
import {
  AmbientLight,
  CircleGeometry,
  DirectionalLight,
  FogExp2,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  CanvasTexture,
  SRGBColorSpace,
  SphereGeometry,
  BackSide,
} from 'three';

export type ScenePhase = 'bright' | 'dark';

export interface Environment {
  group: Group;
  setPhase(phase: ScenePhase): void;
  dispose(): void;
}

function gradientCanvas(stops: Array<[number, string]>): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 512, 0, 0);
  for (const [p, color] of stops) grad.addColorStop(p, color);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 8, 512);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

export function buildEnvironment(): Environment {
  const group = new Group();
  group.name = 'Environment';

  const brightBg = gradientCanvas([
    [0.0, '#9a9d98'],
    [0.42, '#a8aba5'],
    [0.468, '#e9f0cf'],
    [0.488, '#d6e37d'],
    [0.502, '#cfe06a'],
    [0.518, '#dfe8b8'],
    [0.565, '#a9ada9'],
    [1.0, '#93989a'],
  ]);
  const darkBg = gradientCanvas([
    [0.0, '#05080a'],
    [0.42, '#0c1416'],
    [0.485, '#1d4a44'],
    [0.515, '#3f6a3c'],
    [0.56, '#0e1614'],
    [1.0, '#070b0c'],
  ]);

  const backdropMat = new MeshBasicMaterial({ map: brightBg, side: BackSide, fog: false });
  const backdrop = new Mesh(new SphereGeometry(72, 40, 24), backdropMat);
  backdrop.name = 'Backdrop';
  group.add(backdrop);

  const floorMat = new MeshStandardMaterial({ color: 0xb0b2ae, roughness: 0.96, metalness: 0 });
  const floor = new Mesh(new CircleGeometry(70, 48), floorMat);
  floor.name = 'StudioFloor';
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.55;
  group.add(floor);

  const hemi = new HemisphereLight(0xe9efec, 0xb3aa98, 1.15);
  hemi.name = 'HemiFill';
  const ambient = new AmbientLight(0xffffff, 0.12);

  const key = new DirectionalLight(0xfff2dd, 2.4);
  key.name = 'KeyLight';
  key.position.set(7.5, 10.5, 5.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -9;
  key.shadow.camera.right = 9;
  key.shadow.camera.top = 9;
  key.shadow.camera.bottom = -9;
  key.shadow.camera.near = 2;
  key.shadow.camera.far = 32;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;

  const rim = new DirectionalLight(0xbfe8d4, 0.85);
  rim.name = 'RimLight';
  rim.position.set(-8, 6, -7);

  group.add(hemi, ambient, key, rim);

  const fog = new FogExp2(0xa8aaa6, 0.011);

  function setPhase(phase: ScenePhase) {
    const bright = phase === 'bright';
    backdropMat.map = bright ? brightBg : darkBg;
    backdropMat.needsUpdate = true;
    floorMat.color.set(bright ? 0xb0b2ae : 0x0d1211);
    hemi.intensity = bright ? 1.15 : 0.35;
    hemi.color.set(bright ? 0xe9efec : 0x9fb8b4);
    hemi.groundColor.set(bright ? 0xb3aa98 : 0x1a201d);
    key.intensity = bright ? 2.4 : 1.1;
    rim.intensity = bright ? 0.85 : 0.55;
    fog.color.set(bright ? 0xa8aaa6 : 0x0a100f);
    fog.density = bright ? 0.011 : 0.016;
  }

  return {
    group,
    setPhase,
    dispose() {
      brightBg.dispose();
      darkBg.dispose();
      backdropMat.dispose();
      floorMat.dispose();
      backdrop.geometry.dispose();
      floor.geometry.dispose();
    },
  };
}
