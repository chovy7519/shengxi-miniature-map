/** 运行时控制面板：后期开关/强度、曝光、FOV、阶段、机位；配套键盘快捷键。仅桌面端。 */
import { CAMERA_PRESETS, PRESET_IDS } from '../cameraPresets';
import { BLOOM_DEFAULT_GAIN } from '../postfx/PostFxPipeline';

export interface ControlPanelCallbacks {
  getPostState(): { dof: boolean; bloomGain: number; grainGain: number; vignetteGain: number };
  setDof(on: boolean): void;
  setBloomGain(v: number): void;
  setGrainGain(v: number): void;
  setVignetteGain(v: number): void;
  setExposure(v: number): void;
  getExposure(): number;
  setBokehBoost(v: number): void;
  setFov(v: number): void;
  getFov(): number;
  setPhase(p: 'bright' | 'dark'): void;
  getPhase(): 'bright' | 'dark';
  applyPose(id: string): void;
  setHudVisible(v: boolean): void;
  getHudVisible(): boolean;
}

interface SliderRef {
  input: HTMLInputElement;
  val: HTMLElement;
  fmt: (v: number) => string;
}

const STYLE_BASE =
  'position:fixed;right:12px;top:12px;z-index:11;font:12px/1.6 ui-monospace,Menlo,monospace;color:#e8ead8;' +
  'background:rgba(20,26,24,0.78);border-radius:10px;user-select:none;';

export class ControlPanel {
  private root: HTMLDivElement;
  private body: HTMLDivElement;
  private collapsed = false;
  /** 交付态默认隐藏整个面板，按 C 或 ?panel=1 唤出 */
  private visible: boolean;
  /** 记忆非零强度，供开关在 0/记忆值之间切换 */
  private bloomMemo = BLOOM_DEFAULT_GAIN;
  private grainMemo = 0.013;
  private vignetteMemo = 0.2;
  private sliders: Record<string, SliderRef> = {};
  private phaseButtons: HTMLButtonElement[] = [];
  private disposers: Array<() => void> = [];

  constructor(private readonly cb: ControlPanelCallbacks, options?: { startVisible?: boolean }) {
    this.visible = options?.startVisible ?? false;
    this.root = document.createElement('div');
    this.root.style.cssText = STYLE_BASE;
    if (!this.visible) this.root.style.display = 'none';
    document.body.appendChild(this.root);

    const header = document.createElement('div');
    header.textContent = '控制台 ▾';
    header.style.cssText = 'padding:6px 12px;cursor:pointer;font-weight:700;letter-spacing:1px;';
    header.addEventListener('click', () => this.toggleCollapse());
    this.root.appendChild(header);

    this.body = document.createElement('div');
    this.body.style.cssText = 'padding:2px 12px 10px;display:flex;flex-direction:column;gap:4px;';
    this.root.appendChild(this.body);

    this.buildControls();
    this.bindKeys();
  }

  private toggleCollapse() {
    this.collapsed = !this.collapsed;
    this.body.style.display = this.collapsed ? 'none' : 'flex';
  }

  /** 整面板显隐（交付态默认隐藏） */
  setVisible(v: boolean) {
    this.visible = v;
    this.root.style.display = v ? 'block' : 'none';
  }

  get isVisible() {
    return this.visible;
  }

  private checkbox(label: string, checked: boolean, onChange: (v: boolean) => void): HTMLInputElement {
    const wrap = document.createElement('label');
    wrap.style.cssText = 'display:flex;align-items:center;gap:6px;cursor:pointer;';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = checked;
    input.style.accentColor = '#cfe06a';
    input.addEventListener('change', () => onChange(input.checked));
    wrap.append(input, document.createTextNode(label));
    this.body.appendChild(wrap);
    return input;
  }

  private slider(
    key: string,
    label: string,
    min: number,
    max: number,
    step: number,
    value: number,
    fmt: (v: number) => string,
    onChange: (v: number) => void,
  ) {
    const row = document.createElement('label');
    row.style.cssText = 'display:flex;align-items:center;gap:6px;';
    const name = document.createElement('span');
    name.textContent = label;
    name.style.cssText = 'width:34px;flex:none;';
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(value);
    input.style.cssText = 'flex:1;accent-color:#cfe06a;height:14px;';
    const val = document.createElement('span');
    val.textContent = fmt(value);
    val.style.cssText = 'width:38px;flex:none;text-align:right;opacity:0.85;';
    input.addEventListener('input', () => {
      const v = Number(input.value);
      val.textContent = fmt(v);
      onChange(v);
    });
    row.append(name, input, val);
    this.body.appendChild(row);
    this.sliders[key] = { input, val, fmt };
  }

  private setSlider(key: string, v: number) {
    const s = this.sliders[key];
    if (!s) return;
    s.input.value = String(v);
    s.val.textContent = s.fmt(v);
  }

  private buttonRow(label: string, items: Array<[string, string]>, active: string, onPick: (id: string) => void) {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:4px;flex-wrap:wrap;';
    const name = document.createElement('span');
    name.textContent = label;
    name.style.cssText = 'width:34px;flex:none;';
    row.appendChild(name);
    for (const [id, text] of items) {
      const b = document.createElement('button');
      b.textContent = text;
      b.dataset.id = id;
      b.style.cssText =
        'font:inherit;color:#e8ead8;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.15);' +
        'border-radius:6px;padding:1px 8px;cursor:pointer;';
      b.addEventListener('click', () => {
        onPick(id);
        this.markActive(b.dataset.phase !== undefined ? 'phase' : 'poseId', id);
      });
      if (id === active) b.style.background = 'rgba(207,224,106,0.35)';
      row.appendChild(b);
    }
    this.body.appendChild(row);
    return Array.from(row.querySelectorAll('button'));
  }

  private markActive(key: 'phase' | 'poseId', id: string) {
    for (const b of this.phaseButtons) {
      if (b.dataset[key] !== undefined) {
        b.style.background = b.dataset[key] === id ? 'rgba(207,224,106,0.35)' : 'rgba(255,255,255,0.08)';
      }
    }
  }

  private buildControls() {
    const st = this.cb.getPostState();
    this.bloomMemo = st.bloomGain > 0 ? st.bloomGain : BLOOM_DEFAULT_GAIN;
    this.grainMemo = st.grainGain > 0 ? st.grainGain : 0.013;
    this.vignetteMemo = st.vignetteGain > 0 ? st.vignetteGain : 0.2;

    this.checkbox('景深 (D)', st.dof, (v) => this.cb.setDof(v));
    this.checkbox('辉光 (B)', st.bloomGain > 0, (v) => {
      const gain = v ? this.bloomMemo : 0;
      this.cb.setBloomGain(gain);
      this.setSlider('bloom', gain);
    });
    this.checkbox('颗粒 (G)', st.grainGain > 0, (v) => {
      const gain = v ? this.grainMemo : 0;
      this.cb.setGrainGain(gain);
      this.setSlider('grain', gain);
    });
    this.checkbox('暗角 (V)', st.vignetteGain > 0, (v) => {
      const gain = v ? this.vignetteMemo : 0;
      this.cb.setVignetteGain(gain);
      this.setSlider('vignette', gain);
    });
    this.checkbox('HUD (H)', this.cb.getHudVisible(), (v) => this.cb.setHudVisible(v));

    this.slider('bokeh', '散景', 0, 2, 0.05, 1, (v) => v.toFixed(2), (v) => this.cb.setBokehBoost(v));
    this.slider('bloom', '辉光', 0, 4, 0.1, st.bloomGain, (v) => v.toFixed(1), (v) => {
      this.cb.setBloomGain(v);
      if (v > 0) this.bloomMemo = v;
    });
    this.slider('grain', '颗粒', 0, 0.04, 0.001, st.grainGain, (v) => v.toFixed(3), (v) => {
      this.cb.setGrainGain(v);
      if (v > 0) this.grainMemo = v;
    });
    this.slider('vignette', '暗角', 0, 0.6, 0.02, st.vignetteGain, (v) => v.toFixed(2), (v) => {
      this.cb.setVignetteGain(v);
      if (v > 0) this.vignetteMemo = v;
    });
    this.slider('exposure', '曝光', 0.5, 1.6, 0.02, this.cb.getExposure(), (v) => v.toFixed(2), (v) => this.cb.setExposure(v));
    this.slider('fov', '视场', 20, 50, 1, this.cb.getFov(), (v) => `${v}°`, (v) => this.cb.setFov(v));

    const phaseRow = this.buttonRow(
      '阶段',
      [
        ['bright', '亮'],
        ['dark', '暗'],
      ],
      this.cb.getPhase(),
      (id) => this.cb.setPhase(id as 'bright' | 'dark'),
    );
    phaseRow.forEach((b) => (b.dataset.phase = b.dataset.id));

    const poseRow = this.buttonRow(
      '机位',
      PRESET_IDS.map((id) => [id, id.replace('C', '')] as [string, string]),
      '',
      (id) => {
        this.cb.applyPose(id);
        this.setSlider('fov', this.cb.getFov());
      },
    );
    poseRow.forEach((b) => (b.dataset.poseId = b.dataset.id));
    this.phaseButtons = [...phaseRow, ...poseRow];

    const tips = document.createElement('div');
    tips.textContent = 'C控制台 D景深 B辉光 G颗粒 V暗角 H测试 P阶段 1-5机位';
    tips.style.cssText = 'opacity:0.6;margin-top:2px;';
    this.body.appendChild(tips);
  }

  /** 与外部状态同步（快捷键驱动后刷新 UI） */
  private syncFromState() {
    const st = this.cb.getPostState();
    const boxes = this.body.querySelectorAll('input[type=checkbox]');
    (boxes[0] as HTMLInputElement).checked = st.dof;
    (boxes[1] as HTMLInputElement).checked = st.bloomGain > 0;
    (boxes[2] as HTMLInputElement).checked = st.grainGain > 0;
    (boxes[3] as HTMLInputElement).checked = st.vignetteGain > 0;
    (boxes[4] as HTMLInputElement).checked = this.cb.getHudVisible();
    this.setSlider('bloom', st.bloomGain);
    this.setSlider('grain', st.grainGain);
    this.setSlider('vignette', st.vignetteGain);
  }

  private bindKeys() {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const st = () => this.cb.getPostState();
      const toggle: Record<string, () => void> = {
        KeyC: () => this.setVisible(!this.visible),
        KeyD: () => this.cb.setDof(!st().dof),
        KeyB: () => {
          const on = st().bloomGain <= 0;
          this.cb.setBloomGain(on ? this.bloomMemo : 0);
        },
        KeyG: () => {
          const on = st().grainGain <= 0;
          this.cb.setGrainGain(on ? this.grainMemo : 0);
        },
        KeyV: () => {
          const on = st().vignetteGain <= 0;
          this.cb.setVignetteGain(on ? this.vignetteMemo : 0);
        },
        KeyH: () => this.cb.setHudVisible(!this.cb.getHudVisible()),
        KeyP: () => {
          const next = this.cb.getPhase() === 'bright' ? 'dark' : 'bright';
          this.cb.setPhase(next);
          this.markActive('phase', next);
        },
      };
      if (toggle[e.code]) {
        toggle[e.code]();
        this.syncFromState();
        return;
      }
      const m = e.code.match(/^Digit([1-5])$/);
      if (m) {
        const id = `C${m[1]}`;
        if (CAMERA_PRESETS[id]) {
          this.cb.applyPose(id);
          this.markActive('poseId', id);
          this.setSlider('fov', this.cb.getFov());
        }
      }
    };
    window.addEventListener('keydown', onKey);
    this.disposers.push(() => window.removeEventListener('keydown', onKey));
  }

  dispose() {
    this.disposers.forEach((d) => d());
    this.disposers.length = 0;
    this.root.remove();
  }
}
