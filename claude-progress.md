# FS26 项目进度

更新时间：2026-12-03

## 当前状态

- 仓库：`D:/firefighting-simulator-2026`，分支 `main`。
- 游戏技术：原生 HTML/CSS/JavaScript + ES modules；主世界 Three.js/WebGL 2，旧 Canvas 层保留输入兼容和小地图；无 npm 依赖，Three.js 本地随仓库提供。
- 本地启动：`node serve.js`，浏览器打开 `http://localhost:8000`。
- 必需验证：`node harness/run.mjs`；统一入口：`./init.sh`（Windows PowerShell 请用 Git Bash 执行）。
- 最近验证：2026-12-03，Git Bash `./init.sh`、`git diff --check`、feature JSON 解析和完整 Edge harness 全通过：1440x900 WebGL 2，51,326 三角面/582 draw calls，HLF 20 有286个 Mesh，尺寸2.6×8×3.3m/12.8吨/320马力/1600L，住宅/厂房≥15处；鼠标步行/车内只转视角、车身不移动/不转向，A/D 转向且前轮可见转角，W/S 驾驶、车轮滚动、出动灭火结算全通过；无运行时异常。
- 截图：`.harness-artifacts/fs26-playability.png`（被 `.gitignore` 忽略，每次测试重建）。

## 本轮变更

- 修复旧存档导致的 NaN 出动计时：存档现在完整写入 `incident` 和 `callTime`；读取时验证警情字段，旧记录若只保留 `activeCall` 会清除残缺出动并回到待命。时间/火势字段也增加有限值校验。
- 增加 3D 故障恢复：Three.js 模块错误或 WebGL context lost 时切换到可见的 Canvas 场景，避免 3D 层失效后只露出绿色背景。
- harness 增加损坏旧存档恢复、活动警情保存/读取、模拟 3D 模块异常后的 Canvas 后备场景检查。
- 修复消防车行驶坐标：W 向车头方向前进，S 倒车；A/D 让前轮转向并按车轴距与车速形成转弯轨迹，不再原地急转。车内鼠标只转镜头。步行/车辆移动均进行轴向滑动碰撞，覆盖 3D 住宅、工业仓库、消防站、路边树木和世界边界。
- 修复滚轮缩放因缺失 `clamp` 函数而报错的问题；将滚轮监听改为 document 捕获，缩放状态会驱动 Three.js 追车相机距离。
- 增强 `harness/run.mjs`：检查滚轮输入与相机缩放、玩家/消防车建筑碰撞、W 前进方向、S 倒车方向及原有接警/驾驶/灭火/奖励/车库流程。
- 新增 `.github/workflows/pages.yml`，静态打包游戏入口和本地 Three.js 并部署 GitHub Pages；README 记录仓库配置步骤。`firefightingsimulator` 账户当前没有仓库，因此尚无线上发布目标。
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
- 修复玩家无法看见/感觉不能移动的问题：步行角色与停放车辆使用独立坐标，初始站在 HLF 20 旁，步行时车辆不再跟随或遮挡；按 E 上车接管车辆位置、下车出现在车侧；开始值勤后焦点转给游戏区域。
- 最新 Edge CDP 回归通过：W 后角色可见且改变位置、消防车维持停放位置；接着上车、驾驶、下车、灭火和结算全部通过。已在 `http://localhost:8000` 启动项目服务，并确认 HTML、`scene3d.js`、`vendor/three.core.js` 均返回 200。
- 将视角角度与车辆航向拆分：鼠标仅改变视角，车辆方向/位置不会受鼠标输入；A/D 才改变车辆航向并转动前轮。WASD、车内视角和转向已纳入 harness。
- 参考用户上传的 Lizard HLF20 包读取其可读规格/配置文字，按2.6×8×3.3m、12.8t、320hp、1600L规格完善原创车模：驾驶室仪表/座椅、雨刷、绞盘、侧标灯、雾灯、折叠灯杆和真实尺寸轮胎。包内没有独立许可/README，本项目未导入包内 i3d/shapes/DDS。

## 下一步

继续 `feature_list.json` 中唯一的 `terrain-hlf20-3d-fidelity`：先修复尺寸比例/地形与道路材质层次，再逐步增加 HLF 20 外观、贴图和可动部件；每次只做可回归的一片，运行 `./init.sh` 并检查截图与性能。目标参考 Farming Simulator Emergency Pack，但不复制其版权素材；目前仅是原创程序几何纵切片，远未达到同等资产保真度。

## 阻塞和风险

- Three.js 场景已是真正 WebGL 3D，但地表/建筑/车辆仍为程序几何，材质、照明、模型比例和环境丰富度远低于 Farming Simulator Emergency Pack；当前约 51k 三角面、582 draw calls，后续需继续评估低端设备帧率。
- HLF 20 已增加基础内饰、绞盘、侧标灯、雾灯和折叠灯杆；仍缺专业 UV/PBR 材质、可动门/卷帘/灯杆、精细车身表面、悬挂与碰撞。
- 当前为轻量追车相机，没有完成基于鼠标指针锁定的独立视角、道路碰撞/导航、完整昼夜材质响应等生产级系统。
- 当前执行环境无 npm；统一验证不依赖 npm。
- GitHub Pages workflow 已在项目内就绪，但 `firefightingsimulator` 用户页/API 均显示该账户没有仓库，`origin` 仍指向 `giengenbw/firefighting-simulator-2026`；没有擅自向该不同账户推送或改写现有 remote。需要在目标账户创建项目仓库并配置 Pages 的 Actions source 后，首次工作流才能发布。
- 本轮修复尚未提交或推送。截图产物被 `.gitignore` 忽略。
