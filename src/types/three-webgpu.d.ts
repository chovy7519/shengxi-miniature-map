// @types/three 的 webgpu 入口类型滞后：运行时 three r183+ 已导出 RenderPipeline（PostProcessing 的改名版）。
// 此处补一个同名类型导出，让代码可以使用新 API 而不触发弃用警告。
import type { PostProcessing } from 'three/webgpu';

declare module 'three/webgpu' {
  export const RenderPipeline: typeof PostProcessing;
}
