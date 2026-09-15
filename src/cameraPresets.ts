/** 五个固定验收机位（1440×900）。 */
export interface CameraPreset {
  name: string;
  label: string;
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
  /** 对焦距离（0 = 自动取 pos→target 距离） */
  focus: number;
}

export const CAMERA_PRESETS: Record<string, CameraPreset> = {
  C1: {
    name: 'C1',
    label: '全地图低角度远景',
    pos: [-13.2, 5.1, 19.4],
    target: [0, 0.1, 0],
    fov: 28,
    focus: 0,
  },
  C2: {
    name: 'C2',
    label: '中央主建筑正面中景',
    pos: [2.1, 1.9, 3.9],
    target: [1.0, 0.6, -1.0],
    fov: 30,
    focus: 0,
  },
  C3: {
    name: 'C3',
    label: '生态水系斜视图',
    pos: [6.6, 3.6, 7.2],
    target: [3.1, 0.15, 3.0],
    fov: 30,
    focus: 0,
  },
  C4: {
    name: 'C4',
    label: '工业区与主建筑关系图',
    pos: [-5.4, 3.8, 2.4],
    target: [0.6, 0.35, -2.4],
    fov: 30,
    focus: 0,
  },
  C5: {
    name: 'C5',
    label: '橙色塔吊近景',
    pos: [2.75, 2.35, 1.45],
    target: [1.62, 1.45, -0.42],
    fov: 32,
    focus: 0,
  },
};

export const PRESET_IDS = Object.keys(CAMERA_PRESETS);
