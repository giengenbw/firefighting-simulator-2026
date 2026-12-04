# Firefighting Simulator 2026

零依赖、浏览器即玩的消防救援模拟游戏原型。当前实现了一个德国巴伐利亚虚构城镇的可探索场景和从接警到出动、灭火、结算、扩充车队的核心循环。

## 运行

- 直接打开 `index.html` 即可游玩。
- 推荐运行 `node serve.js`，然后打开 `http://localhost:8000`。Windows 可双击 `start-game.bat`。
- 每轮改动后的统一验证入口为 `./init.sh`（Windows PowerShell 从 Git Bash 执行）；也可直接运行 `node harness/run.mjs`。仓库长会话规则见 [AGENTS.md](AGENTS.md)、[CLAUDE.md](CLAUDE.md)、[claude-progress.md](claude-progress.md) 和 [feature_list.json](feature_list.json)。
- WASD/方向键可以直接从标题画面开始并移动；空格也可进入值勤。鼠标只控制观察视角，不会转向或移动消防车；消防车用 W 前进、S 倒车、A/D 转向。游戏状态保存在浏览器 `localStorage`；使用菜单中的「保存进度」手动保存。
- 当前场景使用本地打包的 Three.js 与 WebGL 2，含起伏网格地形、程序生成的巴伐利亚街区/工业建筑、林地、农田、道路和原创程序化 HLF 20 网格。HLF 20 参考上传包的车辆规格，加入驾驶室仪表/座椅、雨刷、绞盘、侧标灯、雾灯和折叠灯杆；模型与材质为本项目原创。可滚轮缩放并用鼠标转动视角。Canvas 旧层只保留地图/输入兼容，不负责主世界绘制。
- 这是第一段可运行的 3D 纵切片，不是 Farming Simulator 25 Emergency Pack 的成品画面质量：车辆与建筑仍为程序几何，缺少专业 UV/PBR 贴图、精雕细节、动画悬挂、完整物理碰撞和区域内容。目标参考 [Farming Simulator 25 Emergency Pack](https://www.farming-simulator.com/dlc-detail.php?dlc_id=fs25emergency)，后续按可验证的垂直切片持续打磨；不使用其版权模型或素材。

## Playability Harness（每次改动后运行）

- 运行 `node harness/run.mjs`。它用本机 Microsoft Edge 启动独立游戏副本，不需要 npm 包或联网。
- 测试会验证真实 WebGL 2 已渲染地形及模型、HLF 20 网格细节可见、没有浏览器运行时异常，并用真实键盘/鼠标事件走过步行、鼠标视角和滚轮缩放、碰撞、W 前进/S 倒车/A-D 转向、接警、登车下车、灭火结算、存档、购车和自由车队选择。
- 每轮成功后生成 `.harness-artifacts/fs26-playability.png`。运行代码改动前后都要跑 harness，并查看截图确认场景没有退化成空白或 UI 遮挡的平面。
- Edge 不在默认位置时设置环境变量 `FS26_BROWSER` 指向浏览器可执行文件。
- `?harness=1` 才会启用自动化用状态检查钩子，正常游戏不暴露此接口。

## 当前玩法

- 步行时 WASD 按当前观察方向移动；驾驶时 W 前进、S 倒车、A/D 按转向半径改变行驶路线。鼠标只转动观察视角，不会控制消防车；滚轮缩放 3D 追车镜头；行人和车辆会被房屋、仓库、消防站、路边树木及地图边界挡住；E 登车、下车及连接水带。
- J 或接警按钮派发随机火警。靠近 HLF 20 按 E 登车，WASD 驾驶，R 开启警灯/Martinshorn，空格制动；抵达警情附近再按 E 下车。
- 靠近火点使用 F 操作当前装备。水带持续压制火势；灭火器快速削弱小型火点；热像仪显示估算温度。未受控制的火势随时间发展并可能超时。
- 完成出动获得资金及声誉。指挥中心可查看生涯报告、切换装备、保存进度；保存时会一并记录当前警情和倒计时，旧的不完整出动存档会安全恢复到待命。车库可购买 LF 10、TLF 3000、DLK 23-12、RW 和 KdoW，也可开启自由车队模式免费选择所有车辆。
- 支持移动设备触屏方向键和装备按键。

## Deploy to GitHub Pages

Repository Actions workflow `.github/workflows/pages.yml` publishes the static game on each push to `main`. It stages only the game HTML/CSS/JavaScript and the bundled local Three.js runtime, so the app works from a project-site URL without a build step or root-relative asset paths.

To publish under the `firefightingsimulator` account, create a repository named `firefighting-simulator-2026` there, push this project to its `main` branch, then set **Settings → Pages → Build and deployment → Source: GitHub Actions**. The first successful workflow run provides the live Pages URL. The account currently has no repositories, so the project workflow is ready but there is not yet a destination repository to publish to.

## 项目结构

- `index.html`：HUD、任务面板、菜单和交互控件
- `style.css`：响应式深色消防指挥 UI
- `game.js`：游戏状态、角色与车辆控制、任务、火情模拟、经济及存档
- `scene3d.js`、`vendor/`：Three.js WebGL 2 世界、程序化地形/建筑/车辆与本地运行库

这是阶段性可玩核心版本：场景用程序化绘制表达，火情采用轻量级游戏状态模拟，尚未实现完整 3D 物理、多人员 AI、连续道路导航或真实流体/热传播模型。
