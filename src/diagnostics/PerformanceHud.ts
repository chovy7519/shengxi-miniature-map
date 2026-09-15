/** 诊断 HUD：fps / draw calls / 三角面 / 后端。?hud=1 打开；支持运行时显隐。 */
export class PerformanceHud {
  private el: HTMLDivElement | null = null;
  private visible: boolean;
  private frames = 0;
  private last = performance.now();
  private fps = 0;

  constructor(
    enabled: boolean,
    private readonly read: () => { drawCalls: number; triangles: number; backend: string },
  ) {
    this.visible = enabled;
    if (enabled) this.ensureEl();
  }

  get isVisible() {
    return this.visible;
  }

  setVisible(v: boolean) {
    this.visible = v;
    if (v) this.ensureEl();
    else {
      this.el?.remove();
      this.el = null;
    }
  }

  private ensureEl() {
    if (this.el) return;
    this.el = document.createElement('div');
    this.el.style.cssText =
      'position:fixed;left:12px;top:12px;z-index:10;font:12px/1.5 ui-monospace,Menlo,monospace;' +
      'color:#e8ead8;background:rgba(20,26,24,0.72);padding:8px 12px;border-radius:8px;pointer-events:none;white-space:pre;';
    document.body.appendChild(this.el);
  }

  tick() {
    if (!this.visible) return;
    this.ensureEl();
    this.frames++;
    const now = performance.now();
    if (now - this.last >= 500) {
      this.fps = (this.frames * 1000) / (now - this.last);
      this.frames = 0;
      this.last = now;
      const { drawCalls, triangles, backend } = this.read();
      this.el!.textContent = `${backend}  ${this.fps.toFixed(0)} fps\ndraws ${drawCalls}   tris ${triangles.toLocaleString()}`;
    }
  }

  dispose() {
    this.el?.remove();
    this.el = null;
  }
}
