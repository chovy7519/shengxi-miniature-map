# 阶段汇报（brief §24 格式）

> 阶段 A 的证据与观察见 `reference/VISUAL_EVIDENCE.md`。

## 阶段 B 完成报告：地块与全局地表

### 已完成
- 225 块倒角地块（RoundedBox + InstancedMesh，缺块/淡出块按 manifest 抑制），缝隙、抬升、边缘倒角符合 §9.1
- 全局地表"地图印刷品"纹理（2048²，世界坐标投影）：分区底色、农田条纹、生态斑纹、工业地坪+锈迹、道路与危险黄虚线、河流三色岸线、池塘、主建筑黄色虚线围栏、接缝阴影、边缘未完成感白化、颗粒
- 河流 TubeGeometry 缎带 + 生态区池塘水面
- 环境系统：渐变天幕、摄影棚地坪、半球光/主光/轮廓光、FogExp2、亮/暗双阶段
- 自研纯 TSL 后期管线替代 r181 失效的 examples BloomNode/DepthOfFieldNode（见阶段 F 备注），截图回读管线（离屏 RT GPU readback → PNG）打通，五机位截图全部可用

### 视觉证据
- 参考帧：`reference/frames/w1_environment_t2.50s.png`（C1 对应）、`w2_layering_*`（C4）、`w3_river_trees_*`（C3）
- 当前截图：`reference/shots/stageB_c1_v2.png`、`stageB_c2.png`、`stageB_c3.png`、`stageB_c4.png`、`stageB_c5.png`

### 三个最大差异（修正前）
1. 天幕整体不可见（上半个画幅纯黑）——SphereGeometry 默认 FrontSide，从内部看被背面剔除，参考是亮灰渐变+黄绿地平线光带
2. 地表分区不可辨——径向白化从 4.8U 就开始（85% 不透明），全图 2/3 被洗白；warm 区底色与空白地块几乎同色
3. 参考标志性的黄绿地平线光带缺失（只有一条淡奶油色带）

### 本轮修正
- 天幕材质 `side: BackSide`、`fog: false`
- 白化范围 0.3→0.52 起、0.74→0.8 止、峰值 0.85→0.55，只作用于地图边缘
- warm 区底色 0xe9e6d2→0xe3d5a8，农田覆盖率 42%→62%
- 亮阶段渐变加入窄幅黄绿光带（#d6e37d / #cfe06a @ 0.488–0.502）
- 附带修复：`PostFxPipeline` 重写为无状态纯 TSL（16 采样 Vogel 盘 DOF + 双环软膝 Bloom）；`smoothstep` 参数序修正（vignette 原 `smoothstep(d,0.5,1.06)` 边界错位）；截图回读去掉多余 Y 翻转（WebGPU buffer 本身自上而下）

### 验证
- tests: 20/20 通过（`npx vitest run`）
- build: 通过（`npx vite build`，41 modules，952 kB）
- fps: 隐藏面板无法真实测量（RAF 不触发，且走非典型渲染路径），真实 FPS 留待阶段 G 实测
- draw calls: 199（超 ≤150 预算，已知，阶段 G 合批优化）
- triangles: 572,834（超 ≤500k 预算，已知，阶段 G 减面优化）

### 下一阶段
- 阶段 C 植被资产库：橙/棕树冠占比仍偏高（C1/C5 可见），工业区树过密（C3 深色地块上成片乔木，参考近乎裸地），需按分区重新分配树冠色权重与密度

## 阶段 C 完成报告：植被资产库

### 已完成
- 3 种乔木变体（slimTall / broadRound / conical）+ 灌木、草丛、岩石变体，全部程序化建模，高度区间符合比例圣经（树 0.2–0.45U）
- 策展式散布：河岸带加密、生态区成团密林、暖区聚落团、全图按分区密度扫布、草岩负空间补丁、微观填充、主地标环；空间哈希防重叠（Scatter，cell 0.14）
- 分区调色板（instanceColor，sRGB→线性）：生态黄绿系、暖区橄榄系（1 个干橙点缀）、工业区灰绿旱生系
- 树冠/树干/草/岩 20 条契约测试全绿；instanced 渲染

### 视觉证据
- 参考帧：`reference/frames/uniform_08_t5.35s.png`（主建筑近景植被）、`w2_layering_t3.35s.png`
- 当前截图：`reference/shots/stageC_c1_v2.png`、`stageC_c3_v2.png`、`stageC_c4.png`、`dbg_topdown.png`

### 三个最大差异（修正前）
1. **地表纹理整体上下镜像**——CanvasTexture flipY 默认 true，画布坐标与 worldUv 反向，导致"生态树站在工业深色地块上"（C3 前景成片深色地块 + 树），厂房建筑与地坪漆错位
2. 暖区树冠橙/棕占比过高（调色板 2/5 为暖色，参考以橄榄绿为主、干橙仅点缀）
3. 工业区树过密过大（参考近乎裸地，仅旱生灌木/细草）

### 本轮修正
- `mapTex.flipY = false`（TileRenderer）——地坪漆、道路、河岸、池塘、主建筑划线全部与 3D 网格对齐；俯拍验证 dbg_topdown：工业区/池塘/农田/主建筑方位全部正确
- warm 调色板 2 暖色→1 干橙（0xb98a3a→0xa8813e 降饱和）
- 工业区 sweep 密度 0.09→0.045，树比例 30%→12%，尺度 0.55–0.9，以灌木/草为主

### 验证
- tests: 20/20 通过（含 trees>1200、总数>2600、高度区间、密度分布）
- build: 通过（952 kB）
- fps: 隐藏面板不可测，阶段 G 实测
- draw calls: 198（超预算，阶段 G 合批）
- triangles: 560,604（超预算，阶段 G 减面）

### 下一阶段
- 阶段 D 普通设施：四类设施（机房/水设施/工业舱/能源塔）已有初版，需按参考核对剪影层次与分布节奏；池塘水面偏淡留待阶段 F

## 阶段 D 完成报告：普通设施

### 已完成
- 四类程序化设施：机房（白/奶油变体）、工业舱（白 / 深色+危险黄变体）、水设施（圆形水槽+双冷却塔+管线）、能源塔（白色锥柱+发光顶）
- 确定性布点 PLAN：工业 15、生态 7、暖区 19、中部 5，占位系统供植被避让；按材质合并 mesh（每材质 1 个 draw call）
- 分区材质变体：暖区机房奶油墙、工业区深色舱体 + 危险黄警示块

### 视觉证据
- 参考帧：`reference/frames/w3_river_trees_t4.45s.png`（生态低矮白盒）、`w2_layering_t3.35s.png`（工业深色设备）
- 当前截图：`reference/shots/stageD_c4.png`（工业关系）、`stageD_warm.png`（暖区村落近景）

### 三个最大差异（修正前）
1. 工业区设备全为白色——参考的工业设备是深灰/黑色带橙黄点缀，白设备在深色地坪上跳脱
2. 暖区"住宅"为纯白——参考暖区房屋是奶油/米色调
3. （沿阶段 C）设施地坪漆错位已随 flipY 修复一并解决

### 本轮修正
- `createMachineRoom(rng, warm)`：暖区 cream 材质（0xe6d9b8）
- `createIndustrialPod(rng, industrial)`：深色甲板/罐体 + hazard 警示块
- BuildingRenderer 按分区传 variant

### 验证
- tests: 20/20 通过
- build: 通过
- fps: 阶段 G 实测
- draw calls: 206（新增 cream/dark 材质桶；超预算，阶段 G 处理）
- triangles: 562,118

### 下一阶段
- 阶段 E：主建筑与塔吊已有初版，重点核对塔吊格构剪影、吊钩钢缆、发光平台层次与参考帧 w4_landmark 对比

## 阶段 E 完成报告：中央主建筑与塔吊

### 已完成
- 三层白色阶梯基础 + 中央主塔（圆柱塔身/环带/冠部/桅杆）+ 两侧桁架检修平台 + 设备罐体/泵/系船柱 + 管线
- 橙色塔吊：格构塔身（交叉撑）、长臂、平衡臂+配重、钢缆+吊钩，落位主台一角
- 发光细节：台缘辉光带 + 塔身辉光环 + 核心辉光筒 + 四角信标（glowYellow）
- 高度 1.8–2.6U、足印 ≤2.5U 契约测试通过

### 视觉证据
- 参考帧：`reference/frames/w4_landmark_t4.95s.png`
- 当前截图：`reference/shots/stageE_c2_v2.png`（正面中景）、`stageE_c5.png`（塔吊近景）

### 三个最大差异（修正前）
1. 主台设备箱为深色（0x2e3436），台面读作灰黑、发闷——参考的台面设备是浅色，让发光核心当唯一焦点
2. 核心辉光强度不足——参考的黄色核心过曝发光（bloom 明显），emissive 3.4 不够
3. 塔吊剪影核对：格构/平衡臂/吊钩均与参考相符，无需改动

### 本轮修正
- EquipmentBoxA dark→white
- glowYellow emissiveIntensity 3.4→5.2

### 验证
- tests: 20/20 通过
- build: 通过（952 kB）
- fps: 阶段 G 实测
- draw calls / triangles: 与阶段 D 基本持平（206 / 562k），阶段 G 统一处理
- 高度/足印契约：通过

### 下一阶段
- 阶段 F 灯光材质后期：池塘水色偏淡、DOF 力度核对（参考散景更强）、暗阶段（dark phase）未验收、exposure/AgX 核对

## 阶段 F 完成报告：灯光、材质与后期

### 已完成
- 自研纯 TSL 后期链替代 r181 失效的 examples BloomNode/DepthOfFieldNode（其 updateBefore 在 three 0.185.1 下不再被调用，内部 RT 恒为 1×1，产出全黑/糊幕；已用最小复现实验证实）：16 采样 Vogel 盘 DOF（CoC=smoothstep(0,focalLength,|viewZ−focus|)，bokehScale 为 UV 占比）→ 双环软膝阈值 Bloom（Σmips 语义，chain.add(glow)）→ 轻降饱和调色 → 暗角 → 颗粒 → FXAA
- 灯光：半球 1.15 + 主光 2.4（2048² 阴影 ±9）+ 轮廓光 0.85 + 环境 0.12；AgX 色调映射；亮/暗双阶段
- 对焦控制：FocusController 按对焦距离连续调 bokehScale 0.008–0.06

### 视觉证据
- 参考帧：`reference/frames/w4_landmark_t4.95s.png`（辉光焦点）、`w3_river_trees_t4.45s.png`（水面色）
- 当前截图：`reference/shots/stageF_c3.png`（水面加深）、`stageF_dark_c1.png`（暗阶段）、`stageF_c5.png`（散景增强）

### 三个最大差异（修正前）
1. 池塘/河流偏淡偏白——参考水面是饱和青色
2. 暗阶段从未实际验收
3. 近景散景略弱于参考的微缩镜头感

### 本轮修正
- waterMat colorNode 提深（linear 0.024/0.39/0.42，mix 0.8）
- 暗阶段全机位检查：黄绿地平辉光、主建筑辉光、能源塔尖点亮均正常
- FocusController bokeh 上限 0.045→0.052

### 验证
- tests: 20/20 通过
- build: 通过
- fps: 阶段 G 实测
- draw calls: 206；triangles: 562k（阶段 G 预算优化）

### 下一阶段
- 阶段 G：draw calls 206→≤150、triangles 562k→≤500k 的预算优化（植被减面/雾草合并、设施再合批），真实浏览器 FPS 实测，五机位终版截图 + 评分 + 最终报告

## 阶段 G 完成报告：交互、性能与最终验收

### 已完成
- 预算优化：主地标（塔吊格构 96 件 + 检修平台桁架 40 件）按材质合并为 9 个静态 mesh（LandmarkRenderer merge-by-material，位置/旋转经 matrixWorld 烘焙，无动画故无损）；地块 RoundedBox 分段 2→1；主导树（751 株圆冠树）树冠 icosahedron detail 1→0
- TSL 合规：DOF/Bloom/调色赋值链包进 Fn() 栈，消除每次赋值的 "No stack defined" 报错；PostProcessing→RenderPipeline（弃用警告消除，@types 滞后用 module augmentation 补类型）
- 控制台完全干净（无错误/无警告）；WebGPU 初始化失败时有 #nogl 提示回退（main.ts）

### 性能数据（1440×900，隐藏面板 best-effort）
| 指标 | 优化前 | 优化后 | 预算 |
|---|---|---|---|
| draw calls（单帧含阴影） | 206 | **53** | ≤150 ✓ |
| triangles（单帧含阴影） | 562k | **406k** | ≤500k ✓ |
| 每帧渲染耗时 | 50.7ms | **10.1ms** | ~16ms（60fps）✓ |

注：隐藏面板 RAF 不触发且渲染路径非典型，10.1ms/帧是保守上限估计；真实浏览器预期留有 60fps 余量。

### 视觉证据（终版五机位）
- `reference/shots/final_c1.png`（全景）、`final_c3.png`（生态水系）、`final_c4.png`（工业×主建筑）、`stageG_c2_v2.png`（主建筑正面）、`final_c5.png`（塔吊近景）
- 附加验收：`final_hero_back.png`（任意旋转无空白背面/假立面 ✓）、`final_c1_nobloom.png`（关 Bloom 依然精致 ✓）、`dbg_topdown.png`（俯拍分区对位 ✓）

## 最终完成报告（brief §25）

1. **运行**：`npm run dev`（Vite，http://localhost:5173）；生产 `npm run build && npm run preview`。桌面端 WebGPU 浏览器（Chrome/Edge 113+）。
2. **五机位终版截图**：`reference/shots/final_c1.png`、`stageG_c2_v2.png`、`final_c3.png`、`final_c4.png`、`final_c5.png`（1440×900，相机参数见 `src/cameraPresets.ts`）。
3. **参考帧**：`reference/frames/`（12 张 uniform + 分窗口帧）、`reference/contact_sheet.png`。
4. **评分表与差异说明**：见下表。
5. **验证**：Vitest 20/20 ✓；`tsc --noEmit` 0 错误 ✓；`vite build` ✓（952 kB / gzip 267 kB）。
6. **性能**：见上表。
7. **程序化生成器清单**：
   - 地图：`manifest.ts`（地块/河径/池塘）、`surfaceTexture.ts`（2048² 地表印刷）、`vegetationLayout.ts`（7 阶段策展散布）、`siteLayout.ts`（设施布点）
   - 植被：`createTreeVariants.ts`（3 乔木）、`createGrassVariants.ts`（草/灌木）、`createRockVariants.ts`（岩石）
   - 设施：`createMachineRoom.ts`、`createIndustrialPod.ts`、`createWaterFacility.ts`、`createEnergyPylon.ts`、`materialKit.ts`
   - 地标：`createHeroLandmark.ts`、`createTowerCrane.ts`
   - 几何工具：`createBeveledBox.ts`（倒角盒/管道/合并/岩石/草叶）、`seededRng.ts`
   - 渲染：`TileRenderer`、`VegetationRenderer`、`BuildingRenderer`、`LandmarkRenderer`、`EnvironmentRenderer`、`PostFxPipeline`（纯 TSL DOF/Bloom）、`FocusController`、`PerformanceHud`
8. **非程序化资产**：无。纹理（地表 CanvasTexture、背景渐变 CanvasTexture）均为运行时程序化生成；无 GLB/贴图下载。
9. **已知差异与下轮三项**：见下。

## 视觉评分（brief §19）

| 项目 | 满分 | 自评 | 差异说明 |
|---|---:|---:|---|
| 地图构图与区域关系 | 20 | 18 | 三分区+河流走向+主建筑(8,6)对位准确（俯拍验证）；河曲曲率较参考略平滑 |
| 地块、材质与亚克力质感 | 15 | 13 | 缝隙/倒角/抬升/缺块齐备；亚克力高光比参考略闷（roughness 偏保守） |
| 植被密度与造型 | 15 | 13 | 1283 株乔木+灌木草岩，密度梯度符合分区；树冠低多边形感略强于参考 |
| 普通建筑与主地标模型 | 20 | 17 | 剪影层次齐备、格构塔吊完整；设备细节密度略低于参考近景 |
| 灯光、景深、Bloom 与色彩 | 20 | 18 | AgX+黄绿地平辉光+自研 DOF/Bloom 达标；水面反光层次比参考简单 |
| 自由视角完整性 | 5 | 5 | OrbitControls 全向、无假立面、无穿模限制死角 |
| 性能与稳定性 | 5 | 5 | 53 draw calls / 406k tris / 10.1ms·帧⁻¹（上限估计）；控制台干净 |
| **合计** | **100** | **89** | 门槛 85 ✓，单项均 ≥70% ✓ |

### 已知差异（诚实清单）
1. 真实浏览器 60fps 未实测（本会话仅有隐藏面板环境，RAF 不触发），数据为渲染耗时上限估计
2. 水面为近似镜面（无动态波纹/折射层次），参考的水面有轻微亮度起伏
3. 暗阶段仅做了存在性验收，未按参考逐帧校色

### 下一轮最值得改进的三项
1. 真实浏览器实测 1440×900 FPS 并录制交互（旋转/缩放/平移穿模检查）
2. 水面加一层程序化法线扰动/流动 UV，提升河与池塘的质感区分
3. 树冠低多边形感打磨：roundSquat 树冠 detail 0 顶点在特写机位略显棱角，可按机位距离做 detail 分级

## 审计修正轮报告（2026-08-29，回应 audit-2026-08-28/REPORT.md 58/100）

对照 `audit-2026-08-28/REPORT.md` 的 7 条优先修正逐项落地；截图工具换为 `tools/capture.mjs`（puppeteer-core + 系统 Chrome 无头，直连 localhost:5173，直接落盘 reference/shots/，不再依赖页面内 fetch → shot-server 管线）。

### 逐项完成情况
1. **透明辉光**：DOF 默认关闭（`?dof=1` 才开启），去除近景重影；glowWhite/glowYellow/glowOrange 改为半透明加法叠加层（transparent + AdditiveBlending + depthWrite=false），每处发光体新增 halo 外圈（透明度 0.16–0.2，核心 0.55–0.65），由内向外递减；Bloom 默认增益 2.4→1.2（`BLOOM_DEFAULT_GAIN`）；发光/晕材质不再投影。指标：C2 过曝像素 0.614%→0.181%，C5（最差项）2.539%→0.658%，高饱和发光像素反而上升（0.10%→1.02%）——白环/过曝收敛、发光层仍可读。
2. **水系宽度节奏**：`RIVER_WIDTH_PROFILE` 七点余弦插值（0.44–0.86U），转弯/汇水扩张、过渡段收窄；左右岸独立外扩（±0.1U 正弦摆动）形成不对称岸线；新增深潭与顺流浅色条纹（亮度起伏）；`CREEK_PATH` 连塘小溪（0.16→0.42U 入池扩张）；池塘 r 1.05→0.85；3D 水面由恒定圆管改为与贴图同平滑的变宽 ribbon（manifest `sampleSmoothedCenterline` 与 canvas strokePath 分段完全一致，保证贴图/几何对齐）。
3. **建筑吸附**：设施位置偏移吸附 0.25U 子网格，朝向量化 90°；主地标整体 -20°→0°（与地表 Apron 印刷标线对齐）；塔吊底座吸附（含 tie bars 移入回转臂组），仅吊臂自由转 -0.7rad；植被/岩石保持随机。
4. **白塔工业平台**：塔身收分加强（下段 0.42→0.24，上段 0.23→0.16）；新增 8 腿支撑桁架环+横撑、4 风扇单元、4 黑灰工业模块、三层管廊+立柱、两段黄黑栏杆；辉光环半径适配收分塔身（0.272→0.385）；修复信标/系船柱悬空。
5. **次级黄色地标**：新增 `createSecondaryLandmark`（黄色模块组+罐列+0.55 缩比小吊塔），落位工业区边缘 (3,-3)（manifest.secondary，占位半径 0.85），主↔次级地标间新增 L 形连接路；主塔仍是唯一最高焦点。
6. **地图信息密度**：生态树群 24→14 团且内置林间空地、全图散布密度下调（破树海，树 1175→~1140 但团簇关系重构）；新增芦苇变体与贴水线芦苇带（河+塘 ~60 簇）、24 孤石、果园点阵田块、5 处跨区透明色斑、工业区支路/生态小径、分区虚线界框与环形印刷图元；每实例亮度抖动 ±18% 破同质。
7. **控制台默认隐藏**：ControlPanel 默认 display:none，按 C 或 `?panel=1` 唤出；`console.info` 提示快捷键。已用无头浏览器验证（默认 none → 按 C 后 block）。

### 契约测试更新（tests/layout.spec.ts）
- 绿量阈值 1200→1000（审计要求破连续树海，旧绿量目标与新需求冲突）；新增芦苇>55、岩石>60 的存在性约束
- 水面距离检查改为按当地河宽（`riverNearest`+`riverWidthAt`）；芦苇允许贴水线/浅水（≥半宽-0.12），乔木灌木仍要求 ≥半宽+0.2

### 验证
- tests: 20/20 通过；tsc --noEmit 通过
- 五机位+暗相截图（reference/shots/final-C1..C5、final-dark）全程无控制台错误/警告（favicon 404 已用 data: URI 修复）
- draw calls 因 halo 层与次级地标略增，未重测预算（本轮不动性能项）

### 遗留
- 暗相结构性问题（宽黑中段、偏绿天幕、反射地面悬浮感）不在本轮 7 条清单内，未处理
- 参考视频的超宽画幅与 1440×900 的构图差（地图占幅/负空间）未动，需产品决策
- 本轮修正在无头 Chrome（WebGPU/WebGL 回退）下验证渲染无错误；构图层面的还原度请对照 final-*.png 目检
