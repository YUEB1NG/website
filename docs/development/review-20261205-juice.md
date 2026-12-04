# 2026-12-05 Juice 局部完善（本地待审核）

## 最终改动

保留原页面布局、字号、真实音乐封面、26 个 cool-particles 物件与场景、六种随机切换、拖动与环绕。应用 Juice 返回设计中与这些约束兼容的局部细节：

- 物件点色：日间 #3159c1，夜间 #dce4ff；从星体过渡到物件时连续混色。
- like 入口：日间 #4356ff，夜间 #5b73ff；150 ms 轻按反馈，按下缩放到 0.96。点击即设置忙碌状态，等待与动画期间保留轻微透明反馈，结束或取消后恢复。
- 模型名称：180 ms 后更换文字，250 ms 透明度过渡。使用可取消的帧时钟，避免关闭、连点或切回星体后残留过期标签。减少动态效果时立即更新。
- 冷模型准备：用户已发起的请求可以跳过原先 1 秒的后台维护冷却；活动切换期间仍禁止建模。排序键预先计算，避免排序比较时重复计算。

Juice 原稿更换了字体、布局和歌单照片，并将多种模型替换为通用形状，这些与用户先前要求冲突。因此没有整体套用原稿，也未集成生成照片或附带的分析脚本。保留原稿 HTML 及日夜截图供本地复核，不宣称页面与整份生成稿逐像素一致。

## 实际验证

- TypeScript、Worker 和 Vite 生产构建通过。主场景包 692.25 kB，gzip 188.50 kB；CSS 13.47 kB，gzip 3.75 kB。既有大 chunk 提示仍存在。
- 31 项 Node 测试通过；新增标签延迟、取消、连续改目标和减少动态效果检查。
- Edge 无头浏览器 390 × 844：五次连续切换、忙碌反馈、名称提前衔接、动画中取消、日夜配色通过。实测点击到动画状态的间隔为 44、38、58、102、125 ms；不是手机真机性能保证，也不是动画总时长。
- 1440 × 900 桌面视口无横向溢出。页面与着色器错误 0。
- 原稿与最终页面日夜截图均已检查。原稿预览屏蔽其附带的外部分析请求。原站 Umami 继续禁用。
- 尚未完成 iPhone Safari / Android 真机验收。

命令：

    npm run build
    node --test tests/object-caption.test.mjs tests/particle-library.test.mjs tests/dot-surface.test.mjs tests/football-handoff.test.mjs tests/entrance.test.mjs tests/cover-picker.test.mjs tests/playlist.test.mjs tests/static-routing.test.mjs tests/analytics.test.mjs
    node tests/juice-polish-browser.mjs --skip-reference

本地证据为 artifacts/juice-polish-browser.json、juice-polish-day.png、juice-polish-night.png、juice-polish-desktop.png；参考截图为 juice-reference-day.png、juice-reference-night.png。参考 HTML 保留在 .tools/juice-20261205/juice.html，不属于网站发布目录。

## 来源、用量与交付

- 使用用户明确提供的 API 凭据完成 Juice 验证与一次设计生成；没有配置 OAuth，没有把密钥写入项目、浏览器或 GitHub。
- [Juice 官方 API](https://api.tryjuice.ai/v1/openapi.json) 与 [代理接入说明](https://tryjuice.ai/platform/docs/agents)；现有模型继续来源于 [cool-particles](https://skills.klvn.dev/cool-particles)。
- Juice 实际模型 juice-1，服务端生成历时 113,615 ms。输入 12,007 token、输出 17,241 token，生成了 10 张图片，集成 0 张。虽然 brief 要求不生成新照片，服务仍生成了图片；保留真实歌单封面，实际费用未记录。
- [累计用量快照](usage-20261205-juice.json) 单独记录本对话的输入、缓存、输出、推理子集、轮数、工具调用与异常。不是本次任务独立用量。活动时间读取失败，明确标为未记录；未从 token 推算时间或费用。
- 改动前备份：.tools/backups/juice-polish-20261205，含 SHA-256 清单。
- [清理清单](cleanup-20261205-juice.json)：仅将已关闭浏览器的临时目录移入 Windows 回收站，保留源文件、测试、生成原稿、备份、构建与预览依赖。
- 未提交、未推送 GitHub、未上传公网。现有独立本地预览服务保留。
