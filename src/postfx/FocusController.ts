/** 对焦控制：全景景深关闭，越靠近目标景深越强（微缩摄影感）。 */
export class FocusController {
  constructor(
    private readonly setFocus: (distance: number, bokehScale: number) => void,
    private readonly getDistance: () => number,
  ) {}

  update() {
    const d = this.getDistance();
    const t = Math.min(1, Math.max(0, (16 - d) / 11));
    // bokehScale 为 UV 空间散景半径占比（sampleStep = invSize × bokehScale × CoC）
    const bokeh = 0.008 + Math.pow(t, 1.25) * 0.052;
    this.setFocus(d, bokeh);
  }
}
