/** 共享材质包：全场景设施/地标复用，控制材质实例数量与合并可行性。 */
import { AdditiveBlending, MeshStandardMaterial } from 'three';
import { PALETTE } from '../../map/styleLab';

const std = (color: number, roughness: number, metalness = 0) =>
  new MeshStandardMaterial({ color, roughness, metalness });

/** 发光层：半透明加法叠加而非实心几何；depthWrite 关闭避免透明排序伪影 */
const glowLayer = (color: number, emissive: number, intensity: number, opacity: number) =>
  new MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: intensity,
    transparent: true,
    opacity,
    blending: AdditiveBlending,
    depthWrite: false,
    roughness: 0.4,
  });

export const materialKit = {
  white: std(PALETTE.warmWhite, 0.52),
  cream: std(0xe6d9b8, 0.58),
  grey: std(0x9aa2a6, 0.5),
  midGrey: std(0x6d767c, 0.55),
  dark: std(0x2e3436, 0.62),
  hazard: std(PALETTE.hazardYellow, 0.6),
  teal: std(PALETTE.water, 0.25),
  orange: std(PALETTE.heroOrange, 0.5),
  // 核心发光带 + 外圈晕（halo）：透明度由内向外递减，形成柔和光晕
  glowWhite: glowLayer(0xf5f7ee, 0xfff8e0, 1.2, 0.55),
  haloWhite: glowLayer(0xf5f7ee, 0xfff8e0, 0.7, 0.16),
  glowYellow: glowLayer(PALETTE.heroGlow, PALETTE.heroGlow, 2.6, 0.6),
  haloYellow: glowLayer(PALETTE.heroGlow, PALETTE.heroGlow, 1.5, 0.18),
  glowOrange: glowLayer(PALETTE.heroOrange, 0xff9a1e, 1.6, 0.65),
  haloOrange: glowLayer(PALETTE.heroOrange, 0xff9a1e, 1.0, 0.2),
};

export type MaterialKit = typeof materialKit;

export function disposeMaterialKit() {
  Object.values(materialKit).forEach((m) => m.dispose());
}
