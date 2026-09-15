/** WebGPU/TSL 后期管线：自研散景 DOF（圆盘采样）→ 选择性 Bloom（阈值+双环采样）→ 调色 → 暗角/颗粒 → FXAA。
 *  说明：r181 核心重构后 examples/tsl 的 BloomNode/DepthOfFieldNode 的 updateBefore 注册不再触发
 *  （内部 RT 停在 1×1），故此处用纯 TSL 表达式实现——无内部 RT、无帧更新，uniform 直接驱动。
 *  赋值型节点（toVar/assign）必须包在 Fn() 栈内，否则 TSL 每次赋值都报 "No stack defined"。 */
import { RenderPipeline, WebGPURenderer } from 'three/webgpu';
import { Fn, pass, screenUV, mx_noise_float, uniform, vec2, vec3, vec4, mix, smoothstep, dot } from 'three/tsl';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import type { PerspectiveCamera, Scene } from 'three';

type PostPipeline = InstanceType<typeof RenderPipeline>;

export interface PostFxToggles {
  dof: boolean;
  bloom: boolean;
}

/** 黄金角圆盘偏移（Vogel 盘），单位为 UV 半径比例 */
const DISC_TAPS: Array<[number, number]> = Array.from({ length: 16 }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / 16);
  const a = i * 2.39996323;
  return [r * Math.cos(a), r * Math.sin(a)];
});

const BLOOM_RING_A = 12;
const BLOOM_RING_B = 8;

/** 有限 Bloom 默认增益：只做柔化，不做大面积过曝 */
export const BLOOM_DEFAULT_GAIN = 1.2;

export class PostFxPipeline {
  readonly post: PostPipeline;
  readonly scenePass: ReturnType<typeof pass>;
  readonly focusDistance = uniform(10);
  readonly focalLength = uniform(2.4);
  readonly bokehScale = uniform(0.02);
  /** 运行时开关/强度 uniform：0 即等效关闭，无需重建管线 */
  readonly dofEnabled = uniform(1);
  readonly bloomGain = uniform(BLOOM_DEFAULT_GAIN);
  readonly grainGain = uniform(0.013);
  readonly vignetteGain = uniform(0.2);

  constructor(renderer: WebGPURenderer, scene: Scene, camera: PerspectiveCamera, toggles: PostFxToggles) {
    this.post = new RenderPipeline(renderer);

    const scenePass = pass(scene, camera);
    this.scenePass = scenePass;
    const color = scenePass.getTextureNode();
    const viewZ = scenePass.getViewZNode();
    const uv = screenUV;

    const gradedOut = Fn(() => {
      const chain = color.toVar();

      // DOF：dofEnabled=0 时采样偏移为零，blurred==color，mix 恒等
      const signedDist = viewZ.negate().sub(this.focusDistance);
      const coc = smoothstep(0, this.focalLength, signedDist.abs());

      const acc = vec3(0).toVar();
      for (const [ox, oy] of DISC_TAPS) {
        const off = vec2(ox, oy).mul(this.bokehScale).mul(coc).mul(this.dofEnabled);
        acc.addAssign(color.sample(uv.add(off)).rgb);
      }
      const blurred = acc.div(DISC_TAPS.length);

      // 对焦平面保持全锐度，随 CoC 渐入散景
      const blend = smoothstep(0.02, 0.55, coc);
      chain.assign(mix(color, vec4(blurred, 1.0), blend));

      // 选择性 Bloom：逐采样点亮部软膝阈值 + 双环盘采样辉光；bloomGain=0 即关闭
      const glow = vec3(0).toVar();
      for (let i = 0; i < BLOOM_RING_A; i++) {
        const a = (i / BLOOM_RING_A) * Math.PI * 2;
        const off = vec2(Math.cos(a), Math.sin(a)).mul(0.012);
        const tap = color.sample(uv.add(off)).rgb;
        glow.addAssign(tap.mul(smoothstep(0.85, 1.3, dot(tap, vec3(0.2126, 0.7152, 0.0722)))));
      }
      for (let i = 0; i < BLOOM_RING_B; i++) {
        const a = (i / BLOOM_RING_B) * Math.PI * 2 + 0.3;
        const off = vec2(Math.cos(a), Math.sin(a)).mul(0.04);
        const tap = color.sample(uv.add(off)).rgb;
        glow.addAssign(tap.mul(smoothstep(0.9, 1.4, dot(tap, vec3(0.2126, 0.7152, 0.0722)))));
      }
      const glowScaled = glow.div(BLOOM_RING_A + BLOOM_RING_B).mul(this.bloomGain);

      chain.addAssign(vec4(glowScaled, 0.0));

      // 轻调色：轻微降饱和再提亮（胶片感）
      const luma = dot(chain.rgb, vec3(0.2126, 0.7152, 0.0722));
      const graded = vec3(mix(luma, chain.rgb, 0.93)).toVar();
      graded.mulAssign(1.03);

      // 暗角（克制）：vignetteGain=0 关闭
      const d = screenUV.sub(0.5).length().mul(1.35);
      const vig = smoothstep(0.5, 1.06, d).oneMinus();
      graded.mulAssign(vig.mul(this.vignetteGain).add(this.vignetteGain.oneMinus()));

      // 颗粒
      const grain = mx_noise_float(screenUV.mul(760)).mul(this.grainGain);
      graded.addAssign(grain);

      return vec4(graded, 1.0);
    })();

    this.post.outputNode = fxaa(gradedOut);

    // 构造期开关只决定初始 uniform 值，运行时统一走 setter
    this.dofEnabled.value = toggles.dof ? 1 : 0;
    this.bloomGain.value = toggles.bloom ? BLOOM_DEFAULT_GAIN : 0;
  }

  get dofOn() {
    return this.dofEnabled.value > 0;
  }

  get bloomOn() {
    return this.bloomGain.value > 0;
  }

  setDof(on: boolean) {
    this.dofEnabled.value = on ? 1 : 0;
  }

  setBloomGain(v: number) {
    this.bloomGain.value = v;
  }

  setGrainGain(v: number) {
    this.grainGain.value = v;
  }

  setVignetteGain(v: number) {
    this.vignetteGain.value = v;
  }

  updateFocus(distance: number, bokehScale: number) {
    this.focusDistance.value = distance;
    this.bokehScale.value = bokehScale;
  }

  render() {
    this.post.render();
  }

  dispose() {
    // RenderPipeline 节点资源由 renderer 统一释放
  }
}
