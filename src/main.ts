/** 入口：解析查询参数并启动 MapApp。 */
import { MapApp } from './app/MapApp';

const params = new URLSearchParams(location.search);
const num = (k: string, d: number) => {
  const v = params.get(k);
  if (v === null) return d;
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};

const container = document.getElementById('app')!;

const sizeParam = params.get('size');
const sizeMatch = sizeParam?.match(/^(\d+)x(\d+)$/);
const forceSize = sizeMatch ? { w: Number(sizeMatch[1]), h: Number(sizeMatch[2]) } : undefined;

const app = new MapApp({
  container,
  seed: num('seed', 7),
  phase: params.get('phase') === 'dark' ? 'dark' : 'bright',
  dof: params.get('dof') === '1',
  bloom: params.get('bloom') !== '0',
  hud: params.get('hud') === '1',
  ui: params.get('ui') !== '0',
  panel: params.get('panel') === '1',
  pose: params.get('pose') ?? undefined,
  forceSize,
});

console.info('生息演算 · 微缩沙盘 —— 按 C 唤出/隐藏控制台');

app.init().catch((err) => {
  const fallback = document.getElementById('nogl')!;
  fallback.hidden = false;
  fallback.textContent = `渲染器初始化失败：${err instanceof Error ? err.message : String(err)}`;
  console.error(err);
});

// 测试/回归钩子
declare global {
  interface Window {
    __mapApp?: MapApp;
  }
}
window.__mapApp = app;
