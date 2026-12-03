# FS26 项目进度

更新时间：2026-12-03

## 当前状态

- 仓库：`D:/firefighting-simulator-2026`，分支 `main`。
- 游戏技术：原生 HTML/CSS/JavaScript + ES modules；主世界 Three.js/WebGL 2，旧 Canvas 层保留输入兼容和小地图；无 npm 依赖，Three.js 本地随仓库提供。
- 本地启动：`node serve.js`，浏览器打开 `http://localhost:8000`。
- 必需验证：`node harness/run.mjs`；统一入口：`./init.sh`（Windows PowerShell 请用 Git Bash 执行）。
- 最近验证：2026-12-03，Git Bash `./init.sh`、`git diff --check`、feature JSON 解析和完整 Edge harness 全通过：1440x900 WebGL 2，49,304 三角面/485 draw calls，HLF 20 有230个 Mesh，住宅/厂房≥15处，帧缓冲抽样191色；CDP 真实键盘输入验证标题页 W 自动开始并步行移动、鼠标视角、接警、上车驾驶/下车、车轮随行驶转动、灭火奖励/存档、购车及自由车队六车选择；无运行时异常。
- 截图：`.harness-artifacts/fs26-playability.png`（被 `.gitignore` 忽略，每次测试重建）。

## 本轮变更

- 修复 `drawTerrain` 宽度变量未定义造成的世界渲染异常。
- 鼠标指针锁请求加安全降级，避免没有用户手势时产生未处理异常。
- 修复完成任务后任务卡/现场残留，以及 HLF 20 画面、出生点和上车位置不一致的问题。
- 修复步行方向与镜头脱节、鼠标移动不转场景的问题；新增车库自由车队模式，六种车辆可免费选择。
- HLF 20 Canvas 简模调整为红色，放大并加入器材舱百叶、软管卷盘、车顶梯和散热格栅；测试检查其出生位置可见性。
- 将模板化 `init.sh` 改为 Node 语法检查和 Edge 可玩性 harness，不再调用不存在的 npm。
- 将 `feature_list.json` 改成 FS26 真实状态与后续优先级。
- 建立 Codex/Claude 工作规则与本进度、handoff 文件。
- 新增本地 Three.js/WebGL 2 真实 3D 纵切片：高程网格、德国住宅与工业建筑、道路、林地、田地、水体、消防站、程序化 HLF 20（驾驶室、轮组、百叶器材舱、软管卷盘、灯具和车顶梯）。
- 修复真实按键反馈：标题页直接按 WASD/方向键即可进入值勤并移动；调整追车镜头与初始道路/站点摆放，让 HLF 20 清晰可见。
- harness 现用 Edge CDP 真实键盘事件并验证 WebGL 2 绘制、HLF 20 网格和驾驶中轮组动画；收窄出动道路并补入近处住宅/路边树列；新鲜画面截图已检查。

## 下一步

继续 `feature_list.json` 中唯一的 `terrain-hlf20-3d-fidelity`：先修复尺寸比例/地形与道路材质层次，再逐步增加 HLF 20 外观、贴图和可动部件；每次只做可回归的一片，运行 `./init.sh` 并检查截图与性能。目标参考 Farming Simulator Emergency Pack，但不复制其版权素材；目前仅是原创程序几何纵切片，远未达到同等资产保真度。

## 阻塞和风险

- Three.js 场景已是真正 WebGL 3D，但地表/建筑/车辆仍为程序几何，材质、照明、模型比例和环境丰富度远低于 Farming Simulator Emergency Pack；当前约 49k 三角面、485 draw calls，后续需继续评估低端设备帧率。
- HLF 20 只有基础外形和可辨识器材细节；缺少专业 UV/PBR 材质、驾驶室内饰、精细灯具、品牌级车身、动画悬挂/转向与碰撞。
- 当前为轻量追车相机，没有完成基于鼠标指针锁定的独立视角、道路碰撞/导航、完整昼夜材质响应等生产级系统。
- 当前执行环境无 npm；统一验证不依赖 npm。
- 本轮控制与车队功能尚未提交；用户本轮未要求推送。截图产物被 `.gitignore` 忽略。
