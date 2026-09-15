/** 全局地表纹理：以世界坐标绘制一张跨越 15×15 地图的"地图印刷品"。
 *  河流、农田、道路、工业地坪、生态斑纹全部在此生成；地块接缝由几何本身提供。 */
import { GRID, MAP_SIZE, PALETTE } from './styleLab';
import {
  creekWidthAt,
  riverWidthAt,
  sampleCreek,
  sampleRiver,
  type MapManifest,
  type Region,
  type RiverSample,
} from './manifest';
import { mulberry32 } from '../modeling/seededRng';

const TEX_SIZE = 2048;
const PX = TEX_SIZE / MAP_SIZE;
const toPx = (world: number) => (world + MAP_SIZE / 2) * PX;

const col = (hex: number, a = 1) => {
  const r = (hex >> 16) & 0xff;
  const g = (hex >> 8) & 0xff;
  const b = hex & 0xff;
  return `rgba(${r},${g},${b},${a})`;
};

function shade(hex: number, k: number): number {
  const r = Math.min(255, Math.max(0, Math.round(((hex >> 16) & 0xff) * k)));
  const g = Math.min(255, Math.max(0, Math.round(((hex >> 8) & 0xff) * k)));
  const b = Math.min(255, Math.max(0, Math.round((hex & 0xff) * k)));
  return (r << 16) | (g << 8) | b;
}

function tileRect(colIdx: number, rowIdx: number) {
  const [x, z] = [(colIdx - 7) * 1, (rowIdx - 7) * 1];
  return { px: toPx(x - 0.5), pz: toPx(z - 0.5), s: PX };
}

/** 变宽 ribbon 填充：左右岸外扩量独立控制，可做不对称岸线 */
function paintRibbon(
  ctx: CanvasRenderingContext2D,
  samples: RiverSample[],
  widthAt: (t: number) => number,
  extLeftAt: (t: number) => number,
  extRightAt: (t: number) => number,
  style: string,
) {
  const left: Array<[number, number]> = [];
  const right: Array<[number, number]> = [];
  for (const s of samples) {
    const w = widthAt(s.t);
    left.push([toPx(s.x + s.nx * (w / 2 + extLeftAt(s.t))), toPx(s.z + s.nz * (w / 2 + extLeftAt(s.t)))]);
    right.push([toPx(s.x - s.nx * (w / 2 + extRightAt(s.t))), toPx(s.z - s.nz * (w / 2 + extRightAt(s.t)))]);
  }
  ctx.fillStyle = style;
  ctx.beginPath();
  ctx.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i < left.length; i++) ctx.lineTo(left[i][0], left[i][1]);
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();
  ctx.fill();
}

function softEllipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  z: number,
  rx: number,
  rz: number,
  rot: number,
  style: string,
) {
  ctx.save();
  ctx.translate(toPx(x), toPx(z));
  ctx.rotate(rot);
  ctx.fillStyle = style;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * PX, rz * PX, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFarmland(ctx: CanvasRenderingContext2D, px: number, pz: number, s: number, rng: () => number, rotate: boolean) {
  const tones = [0xc8905e, 0xb98a4e, 0xd8b078, 0xa8935e, 0xc9a869];
  const n = 4 + Math.floor(rng() * 3);
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, pz, s, s);
  ctx.clip();
  ctx.translate(px + s / 2, pz + s / 2);
  if (rotate) ctx.rotate(Math.PI / 2);
  const stripe = s / n;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = col(tones[Math.floor(rng() * tones.length)]);
    ctx.fillRect(-s / 2, -s / 2 + i * stripe, s, stripe * 0.92);
  }
  ctx.strokeStyle = 'rgba(90,70,40,0.25)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-s / 2 + 2, -s / 2 + 2, s - 4, s - 4);
  ctx.restore();
}

function drawRoad(
  ctx: CanvasRenderingContext2D,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  widthWorld: number,
  base: string,
  hazard: boolean,
) {
  const draw = () => {
    ctx.strokeStyle = base;
    ctx.lineWidth = widthWorld * PX;
    ctx.beginPath();
    ctx.moveTo(toPx(x0), toPx(z0));
    ctx.lineTo(toPx(x1), toPx(z1));
    ctx.stroke();
  };
  draw();
  if (hazard) {
    ctx.save();
    const len = Math.hypot(x1 - x0, z1 - z0) * PX;
    ctx.translate(toPx(x0), toPx(z0));
    ctx.rotate(Math.atan2(z1 - z0, x1 - x0));
    const step = 8;
    ctx.fillStyle = col(PALETTE.hazardYellow, 0.85);
    for (let d = 0; d < len; d += step * 2) {
      ctx.fillRect(d, -widthWorld * PX * 0.5, step, widthWorld * PX * 0.14);
      ctx.fillRect(d, widthWorld * PX * 0.5 - widthWorld * PX * 0.14, step, widthWorld * PX * 0.14);
    }
    ctx.restore();
  }
}

export function paintSurface(manifest: MapManifest, seed: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = TEX_SIZE;
  canvas.height = TEX_SIZE;
  const ctx = canvas.getContext('2d')!;
  const rng = mulberry32(seed * 104729 + 7);

  ctx.fillStyle = col(PALETTE.warmWhite);
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // ---- per-tile ground
  for (const t of manifest.tiles) {
    if (t.missing) continue;
    const { px, pz, s } = tileRect(t.col, t.row);
    const base: Record<Region, number> = {
      hero: 0xf4f5ee,
      industrial: PALETTE.industrialDark,
      eco: PALETTE.ecoYellowGreen,
      central: PALETTE.paleGreen,
      warm: 0xe3d5a8,
      edge: 0xf0f0ea,
    };
    const k = t.tint * (t.faded ? 1.08 : 1);
    ctx.fillStyle = col(shade(base[t.region], k));
    ctx.fillRect(px, pz, s, s);

    if (t.region === 'central' && rng() < 0.5) {
      ctx.fillStyle = col(shade(0xc4d8a8, t.tint), 0.7);
      ctx.beginPath();
      ctx.arc(px + rng() * s, pz + rng() * s, s * (0.14 + rng() * 0.2), 0, Math.PI * 2);
      ctx.fill();
    }
    if (t.region === 'eco') {
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = col(shade(rng() < 0.5 ? PALETTE.ecoDeepGreen : 0xb9cf6a, t.tint), 0.5);
        ctx.beginPath();
        ctx.arc(px + rng() * s, pz + rng() * s, s * (0.03 + rng() * 0.09), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (t.region === 'industrial') {
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.02 + rng() * 0.04})`;
        ctx.fillRect(px + rng() * s, pz + rng() * s, s * 0.2, s * 0.03);
      }
      if (rng() < 0.28) {
        ctx.fillStyle = 'rgba(160,58,42,0.55)';
        ctx.fillRect(px + s * (0.15 + rng() * 0.4), pz + s * (0.15 + rng() * 0.4), s * 0.16, s * 0.1);
      }
    }
    if (t.region === 'warm') {
      const kind = rng();
      if (kind < 0.5) drawFarmland(ctx, px, pz, s, rng, rng() < 0.5);
      else if (kind < 0.72) {
        // 果园：规则点阵
        ctx.fillStyle = col(shade(0xd8d3b8, t.tint), 0.85);
        ctx.fillRect(px + s * 0.1, pz + s * 0.1, s * 0.8, s * 0.8);
        ctx.fillStyle = col(shade(0x7f9a52, t.tint), 0.9);
        for (let gx = 0; gx < 4; gx++) {
          for (let gz = 0; gz < 4; gz++) {
            ctx.beginPath();
            ctx.arc(px + s * (0.2 + gx * 0.2), pz + s * (0.2 + gz * 0.2), s * 0.045, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (kind < 0.85) {
        ctx.fillStyle = col(shade(0xd8d3b8, t.tint), 0.85);
        ctx.fillRect(px + s * 0.1, pz + s * 0.1, s * 0.8, s * 0.8);
      }
    }
    if (t.region === 'hero') {
      ctx.strokeStyle = 'rgba(140,150,150,0.35)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(px + 4, pz + 4, s - 8, s - 8);
    }
  }

  // ---- 透明叠层：跨区大色斑（印刷品油墨层质感）
  const washes: Array<[number, number, number, number, string]> = [
    [-3.2, -2.4, 2.6, 1.9, 'rgba(214,224,180,0.10)'],
    [-4.8, 2.6, 2.2, 1.6, 'rgba(226,210,160,0.10)'],
    [5.2, -3.4, 2.4, 2.0, 'rgba(70,78,80,0.10)'],
    [5.0, 5.2, 2.2, 1.8, 'rgba(150,186,78,0.10)'],
    [0.2, 0.6, 1.8, 2.4, 'rgba(220,230,200,0.08)'],
  ];
  for (const [wx, wz, wrx, wrz, style] of washes) {
    softEllipse(ctx, wx, wz, wrx, wrz, 0.3, style);
  }

  // ---- roads (warm zone, light)
  drawRoad(ctx, -7, -3.5, -0.4, -3.5, 0.16, 'rgba(222,222,214,0.9)', false);
  drawRoad(ctx, -7, 3, -0.2, 3, 0.14, 'rgba(222,222,214,0.85)', false);
  drawRoad(ctx, -4, -7, -4, 3.2, 0.14, 'rgba(226,226,218,0.85)', false);
  // ---- industrial roads with hazard edging
  drawRoad(ctx, 2.2, -5, 7.5, -5, 0.2, 'rgba(58,63,62,0.95)', true);
  drawRoad(ctx, 4.5, -7, 4.5, -1.2, 0.18, 'rgba(58,63,62,0.95)', true);
  drawRoad(ctx, 2.2, -5, 2.2, -1.6, 0.14, 'rgba(58,63,62,0.85)', false);
  drawRoad(ctx, 4.5, -1.2, 4.5, 0.9, 0.14, 'rgba(58,63,62,0.85)', false);
  // ---- 主地标 ↔ 次级地标连接路（L 形，轴对齐）
  drawRoad(ctx, 2.15, -1, 3, -1, 0.15, 'rgba(230,230,222,0.9)', false);
  drawRoad(ctx, 3, -1, 3, -2.4, 0.15, 'rgba(230,230,222,0.9)', false);
  // ---- 生态区小径：与溪流平行
  drawRoad(ctx, 2.7, 5.3, 3.5, 5.45, 0.09, 'rgba(236,238,226,0.75)', false);
  drawRoad(ctx, 3.5, 5.45, 4.3, 5.2, 0.09, 'rgba(236,238,226,0.75)', false);

  // ---- 印刷图形：分区虚线界框 + 中心区环形图元
  const dashRect = (x0: number, z0: number, x1: number, z1: number, style: string) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 9]);
    ctx.strokeRect(toPx(x0), toPx(z0), (x1 - x0) * PX, (z1 - z0) * PX);
    ctx.setLineDash([]);
  };
  dashRect(2.02, -7.48, 7.48, -0.02, 'rgba(201,160,46,0.4)');
  dashRect(2.02, 2.02, 7.48, 7.48, 'rgba(255,255,255,0.45)');
  for (const [cx, cz, r] of [
    [-1.5, 0.5, 0.32],
    [-2.5, -4.5, 0.22],
    [0.5, 3.5, 0.26],
  ] as const) {
    ctx.strokeStyle = 'rgba(150,160,140,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(toPx(cx), toPx(cz), r * PX, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(toPx(cx), toPx(cz), r * PX * 0.45, 0, Math.PI * 2);
    ctx.stroke();
  }

  // ---- river: 变宽 + 不对称岸线的多层 ribbon（沙岸 → 深水 → 主水色 → 高光）
  const river = sampleRiver(16);
  const ph1 = rng() * Math.PI * 2;
  const ph2 = rng() * Math.PI * 2;
  const wobA = (t: number) => 0.5 + 0.5 * Math.sin(t * 21.4 + ph1);
  const wobB = (t: number) => 0.5 + 0.5 * Math.sin(t * 16.8 + ph2 + 2.1);
  const w = (t: number) => riverWidthAt(t);
  paintRibbon(
    ctx,
    river,
    (t) => w(t) + 0.26,
    (t) => 0.02 + wobA(t) * 0.1,
    (t) => 0.02 + wobB(t) * 0.1,
    col(0xe4dfbf, 0.95),
  );
  paintRibbon(ctx, river, (t) => w(t) + 0.05, (t) => wobA(t) * 0.05, (t) => wobB(t) * 0.05, col(PALETTE.waterDeep, 1));
  paintRibbon(ctx, river, (t) => w(t) * 0.62, (t) => wobA(t) * 0.03, (t) => wobB(t) * 0.03, col(PALETTE.water, 1));
  paintRibbon(ctx, river, (t) => w(t) * 0.2, () => 0, () => 0, col(0x7fd4d4, 0.8));

  // 亮度起伏：深潭（宽段） + 顺流浅色条纹
  for (const tPool of [0.16, 0.62]) {
    const s = river[Math.floor(tPool * (river.length - 1))];
    softEllipse(ctx, s.x, s.z, w(s.t) * 0.44, w(s.t) * 0.3, Math.atan2(s.tz, s.tx), 'rgba(16,96,110,0.32)');
  }
  for (let i = 3; i < river.length - 3; i += 5) {
    const s = river[i];
    const a = 0.05 + 0.06 * Math.sin(s.t * 36 + ph2 * 2);
    softEllipse(ctx, s.x, s.z, w(s.t) * 0.3, w(s.t) * 0.12, Math.atan2(s.tz, s.tx), `rgba(219,246,246,${a.toFixed(3)})`);
  }

  // ---- 连塘小溪（靠河端细，入池塘处扩张）
  const creek = sampleCreek(12);
  const cw = (t: number) => creekWidthAt(t);
  paintRibbon(ctx, creek, (t) => cw(t) + 0.13, (t) => wobB(t) * 0.05, (t) => wobA(t) * 0.05, col(0xe4dfbf, 0.95));
  paintRibbon(ctx, creek, (t) => cw(t) + 0.02, () => 0, () => 0, col(PALETTE.waterDeep, 1));
  paintRibbon(ctx, creek, (t) => cw(t) * 0.6, () => 0, () => 0, col(PALETTE.water, 1));

  // ---- pond in eco zone
  const pond = manifest.pond;
  ctx.fillStyle = col(0xe4dfbf, 1);
  ctx.beginPath();
  ctx.ellipse(toPx(pond.x), toPx(pond.z), (pond.r + 0.22) * PX, (pond.r + 0.16) * PX, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = col(PALETTE.waterDeep, 1);
  ctx.beginPath();
  ctx.ellipse(toPx(pond.x), toPx(pond.z), (pond.r + 0.08) * PX, (pond.r + 0.04) * PX, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = col(PALETTE.water, 1);
  ctx.beginPath();
  ctx.ellipse(toPx(pond.x), toPx(pond.z), pond.r * PX, (pond.r - 0.06) * PX, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(toPx(pond.x), toPx(pond.z), (pond.r + 0.14) * PX, (pond.r + 0.1) * PX, 0.4, 0, Math.PI * 2);
  ctx.stroke();

  // ---- hero apron markings
  const hero = manifest.hero;
  ctx.strokeStyle = col(PALETTE.hazardYellow, 0.5);
  ctx.lineWidth = 2.5;
  ctx.setLineDash([10, 8]);
  ctx.strokeRect(toPx(hero.x - 1.5), toPx(hero.z - 1.5), 3 * PX, 3 * PX);
  ctx.setLineDash([]);

  // ---- tile seam inner shadow
  ctx.strokeStyle = 'rgba(40,50,45,0.10)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= GRID; i++) {
    const p = i * PX;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, TEX_SIZE);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(TEX_SIZE, p);
    ctx.stroke();
  }

  // ---- outer fade wash (未完成感，只作用于地图边缘)
  const grad = ctx.createRadialGradient(TEX_SIZE / 2, TEX_SIZE / 2, TEX_SIZE * 0.52, TEX_SIZE / 2, TEX_SIZE / 2, TEX_SIZE * 0.8);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(255,255,255,0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // ---- grain
  const noise = document.createElement('canvas');
  noise.width = noise.height = 128;
  const nctx = noise.getContext('2d')!;
  const img = nctx.createImageData(128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 118 + Math.floor(rng() * 20);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  nctx.putImageData(img, 0, 0);
  ctx.globalAlpha = 0.06;
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = ctx.createPattern(noise, 'repeat')!;
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  return canvas;
}
