/** 场景组装器：布局数据 → 程序化资产 → 渲染器 → 相机 → 后期 → 循环。 */
import { FogExp2, PerspectiveCamera, PCFSoftShadowMap, RenderTarget, Scene, Vector2 } from 'three';
import { WebGPURenderer, AgXToneMapping } from 'three/webgpu';
import { buildManifest, type MapManifest } from '../map/manifest';
import { buildTiles, type TileField } from '../render/TileRenderer';
import { buildVegetation, type VegetationField } from '../render/VegetationRenderer';
import { buildVegetationLayout } from '../map/vegetationLayout';
import { buildFacilities, type BuildingField } from '../render/BuildingRenderer';
import { buildLandmark, type LandmarkField } from '../render/LandmarkRenderer';
import { buildEnvironment, type Environment, type ScenePhase } from '../render/EnvironmentRenderer';
import { CameraController } from '../input/CameraController';
import { PostFxPipeline } from '../postfx/PostFxPipeline';
import { FocusController } from '../postfx/FocusController';
import { PerformanceHud } from '../diagnostics/PerformanceHud';
import { ControlPanel } from '../ui/ControlPanel';
import { disposeMaterialKit } from '../modeling/buildings/materialKit';

export interface MapAppOptions {
  container: HTMLElement;
  seed: number;
  phase: ScenePhase;
  dof: boolean;
  bloom: boolean;
  hud: boolean;
  /** 运行时控制面板 + 快捷键（默认开；?ui=0 关闭） */
  ui?: boolean;
  /** 控制面板初始是否可见（默认隐藏，按 C 唤出；?panel=1 展开） */
  panel?: boolean;
  pose?: string;
  /** 固定虚拟视口（截图/回归用），覆盖容器尺寸 */
  forceSize?: { w: number; h: number };
}

export class MapApp {
  readonly manifest: MapManifest;
  private renderer!: WebGPURenderer;
  private scene = new Scene();
  private camera!: PerspectiveCamera;
  private controls!: CameraController;
  private postfx!: PostFxPipeline;
  private focus!: FocusController;
  private hud!: PerformanceHud;
  private panel: ControlPanel | null = null;
  private env: Environment | null = null;
  private currentPhase: ScenePhase;
  private bokehBoost = 1;
  private fields: Array<TileField | VegetationField | BuildingField | LandmarkField | Environment> = [];
  private disposed = false;

  constructor(private options: MapAppOptions) {
    this.manifest = buildManifest(options.seed);
    this.currentPhase = options.phase;
  }

  private viewSize(): { w: number; h: number } {
    if (this.options.forceSize) return this.options.forceSize;
    return { w: this.options.container.clientWidth, h: this.options.container.clientHeight };
  }

  async init() {
    const { seed, phase, dof, bloom, hud } = this.options;
    const { w, h } = this.viewSize();

    this.renderer = new WebGPURenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = AgXToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    await this.renderer.init();
    this.options.container.appendChild(this.renderer.domElement);

    this.camera = new PerspectiveCamera(28, w / h, 0.1, 200);
    this.camera.position.set(-13.2, 5.1, 19.4);

    this.controls = new CameraController(this.camera, this.renderer.domElement);
    if (this.options.pose) this.controls.applyPresetById(this.options.pose);
    else this.controls.applyPresetById('C1');

    const manifest = this.manifest;
    const env = buildEnvironment();
    env.setPhase(phase);
    this.env = env;
    this.fields.push(env);
    this.scene.add(env.group);

    const tiles = buildTiles(manifest, seed);
    this.fields.push(tiles);
    this.scene.add(tiles.group);

    const sites = buildFacilities(manifest, seed);
    this.fields.push(sites);
    this.scene.add(sites.group);

    const vegLayout = buildVegetationLayout(manifest, sites.layout, seed);
    const veg = buildVegetation(vegLayout, seed);
    this.fields.push(veg);
    this.scene.add(veg.group);

    const landmark = buildLandmark(manifest, seed);
    this.fields.push(landmark);
    this.scene.add(landmark.group);

    this.scene.fog = fogFor(phase);

    this.postfx = new PostFxPipeline(this.renderer, this.scene, this.camera, { dof, bloom });
    this.focus = new FocusController(
      (d, b) => this.postfx.updateFocus(d, b * this.bokehBoost),
      () => this.controls.focusDistance,
    );
    this.hud = new PerformanceHud(hud, () => ({
      drawCalls: this.renderer.info.render.drawCalls,
      triangles: this.renderer.info.render.triangles,
      backend: (this.renderer.backend as unknown as { isWebGPUBackend: boolean }).isWebGPUBackend
        ? 'WebGPU'
        : 'WebGL2',
    }));

    if (this.options.ui !== false) this.panel = new ControlPanel(this.panelCallbacks(), { startVisible: this.options.panel ?? false });

    window.addEventListener('resize', this.onResize);
    this.renderer.setAnimationLoop(this.tick);
  }

  private panelCallbacks() {
    return {
      getPostState: () => ({
        dof: this.postfx.dofOn,
        bloomGain: this.postfx.bloomGain.value,
        grainGain: this.postfx.grainGain.value,
        vignetteGain: this.postfx.vignetteGain.value,
      }),
      setDof: (on: boolean) => this.postfx.setDof(on),
      setBloomGain: (v: number) => this.postfx.setBloomGain(v),
      setGrainGain: (v: number) => this.postfx.setGrainGain(v),
      setVignetteGain: (v: number) => this.postfx.setVignetteGain(v),
      setExposure: (v: number) => {
        this.renderer.toneMappingExposure = v;
      },
      getExposure: () => this.renderer.toneMappingExposure,
      setBokehBoost: (v: number) => {
        this.bokehBoost = v;
      },
      setFov: (v: number) => {
        this.camera.fov = v;
        this.camera.updateProjectionMatrix();
      },
      getFov: () => this.camera.fov,
      setPhase: (p: ScenePhase) => {
        this.currentPhase = p;
        this.env?.setPhase(p);
        this.scene.fog = fogFor(p);
      },
      getPhase: () => this.currentPhase,
      applyPose: (id: string) => this.controls.applyPresetById(id),
      setHudVisible: (v: boolean) => this.hud.setVisible(v),
      getHudVisible: () => this.hud.isVisible,
    };
  }

  private onResize = () => {
    const { w, h } = this.viewSize();
    if (w === 0 || h === 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private tick = () => {
    if (this.disposed) return;
    this.controls.update();
    this.focus.update();
    this.hud.tick();
    this.postfx.render();
  };

  /** GPU 回读当前帧 → PNG dataURL（离屏 RT 上重现 AgX+sRGB 输出变换） */
  async captureDataUrl(): Promise<string> {
    const size = this.renderer.getDrawingBufferSize(new Vector2());
    const rt = new RenderTarget(size.x, size.y);
    const prev = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(rt);
    this.postfx.render();
    const buf = new Uint8Array((await this.renderer.readRenderTargetPixelsAsync(rt, 0, 0, size.x, size.y)).buffer);
    this.renderer.setRenderTarget(prev);
    rt.dispose();

    const px = new Uint8ClampedArray(size.x * size.y * 4);
    const src = new Uint8Array(buf);
    const row = size.x * 4;
    const stride = Math.ceil(row / 256) * 256;
    // WebGPU copyTextureToBuffer 本身自上而下输出行，只需去掉 256 字节对齐的行尾填充
    for (let y = 0; y < size.y; y++) {
      const s = y * stride;
      const d = y * row;
      for (let i = 0; i < row; i++) px[d + i] = src[s + i];
    }
    const canvas = document.createElement('canvas');
    canvas.width = size.x;
    canvas.height = size.y;
    canvas.getContext('2d')!.putImageData(new ImageData(px, size.x, size.y), 0, 0);
    return canvas.toDataURL('image/png');
  }

  dispose() {
    this.disposed = true;
    this.renderer?.setAnimationLoop(null);
    window.removeEventListener('resize', this.onResize);
    this.controls?.dispose();
    this.panel?.dispose();
    this.fields.forEach((f) => f.dispose());
    this.fields.length = 0;
    this.postfx?.dispose();
    this.hud?.dispose();
    disposeMaterialKit();
    this.renderer?.dispose();
    this.renderer?.domElement?.remove();
  }
}

const fogFor = (phase: ScenePhase) =>
  phase === 'bright' ? new FogExp2(0xa8aaa6, 0.011) : new FogExp2(0x0a100f, 0.016);
