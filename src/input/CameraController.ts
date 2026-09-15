/** 受约束的桌面相机控制：左键旋转、右键平移、滚轮缩放；阻尼 + 俯仰/距离/target 限制。 */
import { MOUSE, PerspectiveCamera } from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { CAMERA_PRESETS, type CameraPreset } from '../cameraPresets';

export class CameraController {
  readonly controls: MapControls;
  private readonly targetClamp = 7.4;

  constructor(readonly camera: PerspectiveCamera, dom: HTMLElement) {
    this.controls = new MapControls(camera, dom);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 2.0;
    this.controls.maxDistance = 36;
    this.controls.maxPolarAngle = 1.45;
    this.controls.minPolarAngle = 0.1;
    this.controls.screenSpacePanning = false;
    this.controls.mouseButtons = {
      LEFT: MOUSE.ROTATE,
      MIDDLE: MOUSE.DOLLY,
      RIGHT: MOUSE.PAN,
    };
  }

  applyPreset(preset: CameraPreset) {
    this.camera.position.set(...preset.pos);
    this.camera.fov = preset.fov;
    this.camera.updateProjectionMatrix();
    this.controls.target.set(...preset.target);
    this.controls.update();
  }

  applyPresetById(id: string) {
    const preset = CAMERA_PRESETS[id];
    if (preset) this.applyPreset(preset);
  }

  /** 每帧：阻尼 + 越界收紧 */
  update() {
    this.controls.update();
    const t = this.controls.target;
    t.x = Math.max(-this.targetClamp, Math.min(this.targetClamp, t.x));
    t.z = Math.max(-this.targetClamp, Math.min(this.targetClamp, t.z));
    t.y = Math.max(0, Math.min(2.5, t.y));
    if (this.camera.position.y < 0.25) this.camera.position.y = 0.25;
  }

  get focusDistance(): number {
    return this.camera.position.distanceTo(this.controls.target);
  }

  dispose() {
    this.controls.dispose();
  }
}
