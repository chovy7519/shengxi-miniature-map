/** 像素统计：亮度分布、过曝占比、高饱和发光占比。用法：node tools/imgstats.mjs <png> [more.png ...] */
import { PNG } from 'pngjs';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';

function loadPng(file) {
  try {
    return PNG.sync.read(readFileSync(file));
  } catch {
    const tmp = path.join(tmpdir(), `imgstats-${path.basename(file)}`);
    execSync(`sips -s format png '${file}' --out '${tmp}'`, { stdio: 'ignore' });
    return PNG.sync.read(readFileSync(tmp));
  }
}

const pct = (n, total) => ((n / total) * 100).toFixed(3) + '%';

for (const file of process.argv.slice(2)) {
  const png = loadPng(file);
  const { width, height, data } = png;
  const total = width * height;
  let sumL = 0;
  let blown = 0;
  let nearBlown = 0;
  let dark = 0;
  let glowPix = 0;
  for (let i = 0; i < total; i++) {
    const r = data[i * 4] / 255;
    const g = data[i * 4 + 1] / 255;
    const b = data[i * 4 + 2] / 255;
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    sumL += l;
    if (l > 0.98) blown++;
    if (l > 0.92) nearBlown++;
    if (l < 0.05) dark++;
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const sat = mx === 0 ? 0 : (mx - mn) / mx;
    if (l > 0.55 && sat > 0.45) glowPix++;
  }
  console.log(
    file.split('/').pop(),
    `meanLuma=${(sumL / total).toFixed(3)}`,
    `blown(>0.98)=${pct(blown, total)}`,
    `hot(>0.92)=${pct(nearBlown, total)}`,
    `dark(<0.05)=${pct(dark, total)}`,
    `glowPx=${pct(glowPix, total)}`,
  );
}
