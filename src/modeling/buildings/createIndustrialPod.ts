/** 带平台与支撑的工业设备：四腿平台 + 罐体/机匣 + 栏杆 + 管线。普通建筑高度 0.35–0.75U。工业区用深色+危险黄点缀。 */
import { BoxGeometry, CylinderGeometry, Group, Mesh } from 'three';
import { createBeveledBox, createPipe } from '../geometry/createBeveledBox';
import type { Rng } from '../seededRng';
import { materialKit } from './materialKit';

export function createIndustrialPod(rng: Rng, industrial = false): Group {
  const g = new Group();
  g.name = 'IndustrialPod';

  const deckMat = industrial ? materialKit.dark : materialKit.white;
  const bodyMat = industrial ? materialKit.midGrey : materialKit.white;

  const w = 0.5 + rng() * 0.18;
  const d = 0.4 + rng() * 0.14;
  const deckH = 0.14 + rng() * 0.08;

  const deck = new Mesh(createBeveledBox(w, 0.05, d, 0.012), deckMat);
  deck.name = 'Deck';
  deck.position.y = deckH;

  const legs = new Group();
  legs.name = 'Legs';
  const legGeom = new BoxGeometry(0.03, deckH - 0.05, 0.03);
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const leg = new Mesh(legGeom, materialKit.midGrey);
    leg.name = 'Leg';
    leg.position.set((sx * w) / 2 - sx * 0.04, (deckH - 0.05) / 2, (sz * d) / 2 - sz * 0.04);
    legs.add(leg);
  }

  const top = new Group();
  top.name = 'Equipment';
  const tank = new Mesh(new CylinderGeometry(0.07, 0.07, w * 0.55, 10), bodyMat);
  tank.name = 'Tank';
  tank.rotation.z = Math.PI / 2;
  tank.position.set(-w * 0.08, deckH + 0.03 + 0.07, -d * 0.12);
  const box = new Mesh(createBeveledBox(w * 0.3, 0.12 + rng() * 0.1, d * 0.5, 0.01), industrial ? materialKit.dark : materialKit.grey);
  box.name = 'Box';
  box.position.set(w * 0.22, deckH + 0.03 + 0.07, d * 0.1);
  const stack = new Mesh(new CylinderGeometry(0.028, 0.038, 0.16 + rng() * 0.14, 8), materialKit.midGrey);
  stack.name = 'Stack';
  stack.position.set(w * 0.24, deckH + 0.03 + 0.16, -d * 0.2);
  top.add(tank, box, stack);

  if (industrial) {
    const warn = new Mesh(createBeveledBox(0.05, 0.03, 0.05, 0.008), materialKit.hazard);
    warn.name = 'WarnMark';
    warn.position.set(w * 0.22, deckH + 0.03 + 0.14 + 0.02, d * 0.1);
    top.add(warn);
  }

  const rail = new Group();
  rail.name = 'Railing';
  const railMat = materialKit.midGrey;
  const rw = w * 0.94;
  const rd = d * 0.94;
  const railY = deckH + 0.028 + 0.05;
  for (const [rx, rz, len, rot] of [
    [0, -rd / 2, rw, 0],
    [0, rd / 2, rw, 0],
    [-rw / 2, 0, rd, Math.PI / 2],
    [rw / 2, 0, rd, Math.PI / 2],
  ] as const) {
    const bar = new Mesh(new BoxGeometry(len, 0.008, 0.008), railMat);
    bar.name = 'RailBar';
    bar.position.set(rx, railY, rz);
    bar.rotation.y = rot;
    rail.add(bar);
  }

  const pipe = new Mesh(
    createPipe(
      [
        [-w * 0.35, deckH + 0.1, d * 0.3],
        [-w * 0.1, deckH + 0.13, d * 0.38],
        [w * 0.15, deckH + 0.1, d * 0.3],
      ],
      0.012,
    ),
    materialKit.grey,
  );
  pipe.name = 'Pipe';

  g.add(deck, legs, top, rail, pipe);
  return g;
}
