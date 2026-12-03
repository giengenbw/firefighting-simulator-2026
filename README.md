# Firefighting Simulator 2026

零依赖、浏览器即玩的消防救援模拟游戏原型。当前实现了一个德国巴伐利亚虚构城镇的可探索场景和从接警到出动、灭火、结算、扩充车队的核心循环。

## 运行

- 直接打开 `index.html` 即可游玩。
- 推荐运行 `node serve.js`，然后打开 `http://localhost:8000`。Windows 可双击 `start-game.bat`。
- 每轮改动后的统一验证入口为 `./init.sh`（Windows PowerShell 从 Git Bash 执行）；也可直接运行 `node harness/run.mjs`。仓库长会话规则见 [AGENTS.md](AGENTS.md)、[CLAUDE.md](CLAUDE.md)、[claude-progress.md](claude-progress.md) 和 [feature_list.json](feature_list.json)。
- 第一次启动点击「开始值勤」。游戏状态保存在浏览器 `localStorage`；使用菜单中的「保存进度」手动保存。
- 场景绘制采用原生 Canvas 2D 的程序化伪 3D，包含分层山脊、林地、田地、街区/工业园、带路肩的道路与细化的 HLF 20 车身；滚轮缩放观察。它仍不是 Farming Simulator 级别的真正 3D 地形与网格车辆，后续需要导入 Three.js/WebGL 和专业制作的模型/贴图资源。

## Playability Harness（每次改动后运行）

- 运行 `node harness/run.mjs`。它用本机 Microsoft Edge 启动独立游戏副本，不需要 npm 包或联网。
- 测试会验证场景绘制非空且有足够颜色细节、没有浏览器运行时异常，并实际走过开始值勤、随机接警、登车、车辆移动、下车、现场出水、灭火结算、存档和车库购车。
- 每轮成功后生成 `.harness-artifacts/fs26-playability.png`。运行代码改动前后都要跑 harness，并查看截图确认场景没有退化成空白或 UI 遮挡的平面。
- Edge 不在默认位置时设置环境变量 `FS26_BROWSER` 指向浏览器可执行文件。
- `?harness=1` 才会启用自动化用状态检查钩子，正常游戏不暴露此接口。

## 当前玩法

- WASD 移动；鼠标点击场景捕获视角并转动；E 登车、下车及连接水带。
- J 或接警按钮派发随机火警。靠近 HLF 20 按 E 登车，WASD 驾驶，R 开启警灯/Martinshorn，空格制动；抵达警情附近再按 E 下车。
- 靠近火点使用 F 操作当前装备。水带持续压制火势；灭火器快速削弱小型火点；热像仪显示估算温度。未受控制的火势随时间发展并可能超时。
- 完成出动获得资金及声誉。指挥中心可查看生涯报告、切换装备、保存进度；车库可购买并调度 LF 10、TLF 3000、DLK 23-12、RW 和 KdoW。
- 支持移动设备触屏方向键和装备按键。

## 项目结构

- `index.html`：HUD、任务面板、菜单和交互控件
- `style.css`：响应式深色消防指挥 UI
- `game.js`：场景渲染、角色与车辆控制、任务、火情模拟、经济及存档

这是阶段性可玩核心版本：场景用程序化绘制表达，火情采用轻量级游戏状态模拟，尚未实现完整 3D 物理、多人员 AI、连续道路导航或真实流体/热传播模型。
