# 2026-12-04 库内模型与随机切换（本地待审核）

## 改动

原足球序列替换为 cool-particles 原库的 24 个物件和 2 个场景。点击 like 依次浏览 gem、megaphone、microphone、controller、coffee、rocket、globe、coins、phone、laptop、chart、padlock、key、trophy、heart、chat、bell、camera、cloud、bulb、wallet、card、planet、headphones、desk、city，之后循环。模型顺序固定，切换动效随机。

动效池包含 assemble、disperse、morph、scan、repel、twinkle。采用洗牌袋，每组六种各用一次，跨组也不会连续重复。复用库内运动曲线和 shader 公式，调整为从当前形状到下一形状的一次过渡，在交接前回到稳定位置。保持 2.15 秒总时长。减少动态效果时直接显示下一物件。

模型直接调用原库 Pen 绘制方法，采用静态形状和代表性局部帧，并保留网站原有的缓慢整体转动；没有在网站逐帧重建全部 live 几何。统一到 6000 点和现有场景尺寸，复用原模型的遮挡三角面。日间蓝色、夜间冷白蓝，保留音乐封面、星体和正文交互。没有新增依赖或重新设计页面布局。原足球源码作为历史实现保留，但不再被场景导入。

## 验证

- 生产构建通过。主场景包 691.10 kB，gzip 188.13 kB；相对上一次点云版增加约 7.95 kB / gzip 3.03 kB。既有 500 kB chunk 建议仍存在。
- 28 项 Node 测试全部通过。新增检查覆盖 26 个模型的有限坐标、固定点数、遮挡数据、洗牌袋不重复、六种动效结束状态和取消恢复。
- cool-particles 原模型检查 26 / 26 通过，使用项目里的 Node/esbuild 适配器，不声称运行了 Bun。另生成 gem / rocket / headphones 各 7 帧的原库动态对照图。
- Edge 无头浏览器 390 × 844：逐个进入 26 个模型，观察六种动效且没有相邻重复；日夜、长按环绕、拖动、回光圈后进入星体、减少动态效果通过。
- 页面与着色器错误 0。记录的切换维护次数 0，切换封面上传次数 0。没有以这些计数推断真实设备帧率。
- 没有 iPhone Safari 或 Android 真机验证。

可复核命令：

    npm run build
    node --test tests/particle-library.test.mjs tests/dot-surface.test.mjs tests/football-handoff.test.mjs tests/entrance.test.mjs tests/cover-picker.test.mjs tests/playlist.test.mjs tests/static-routing.test.mjs tests/analytics.test.mjs
    node tests/particle-library-browser.mjs

本地证据：artifacts/library-browser.json、library-models-sheet.png、library-motion-*.png、library-gem-day.png、library-gem-night.png、library-kit-motion.png。

## 来源与交付

开源来源：[cool-particles](https://skills.klvn.dev/cool-particles)，Kelvin Adithya；MIT 依据用户提供的 SKILL.md 声明。保留原模型方法，三个 vendor 文件仅补显式 .ts 导入，便于 Node 测试。Three.js 适配、归一化和单次切换逻辑在 src/particle-library.ts、src/particle-motions.ts、src/point-style.ts。

修改前备份位于 .tools/backups/particle-library-20261204，附 SHA-256 清单。本次未提交、未推送 GitHub、未上传公网。当前预览是独立本地 Node 服务。之前的隐私页取消、CTA/元信息不动及 Umami 禁用约束继续生效。

临时文件移入 Windows 回收站，名称、大小及状态见 [清理清单](cleanup-20261204-library.json)。源文件、测试、备份、构建输出、检查图片和预览依赖保留。

## 使用量与时间

[统计快照](usage-20261204-library.json) 来自选定对话累计数据，截止 2026-12-04 19:26（北京时间）。累计 320,424,455 token、116 轮。输入、缓存、输出、推理输出、工具调用和失败次数见 JSON；输出已含推理，输入已含缓存与重复上下文。

本次没有可靠的新增活动计时：计时工具两次返回读取期间日志改变，明确记为未记录。JSON 的对话跨度包含离线等待，不能视为工作时长。保留 19 项日志重建警告，不公开原始日志、凭据、个人路径或会话标识；统计之后的整理用量不在快照内。

Made with cool-particles by Kelvin Adithya (x.com/KelvinAdithya), more at skills.klvn.dev/cool-particles
