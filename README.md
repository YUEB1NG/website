<h1 align="center">Hi There. I’m YUEB1NG.</h1>

<p align="center">我是悦饼。我把歌单封面做成了一圈星环，长按地球就能看到。</p>
<p align="center"><a href="https://yueb1ng.com/"><strong>打开主页</strong></a>　·　<a href="#本地运行">本地运行</a>　·　<a href="README.en.md">English</a></p>

<a href="https://yueb1ng.com/"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/orbit-night.png"><img src="docs/images/orbit-desktop.png" alt="桌面视图：一张张歌单封面绕过微缩地球，在背面消失，又从另一侧出现。" width="100%"></picture></a>

<p align="center">
  <a href="docs/images/home-mobile.png"><img src="docs/images/home-mobile.png" width="24%" alt="起点：星空下的玻璃半球，轻点或上滑进入。"></a>
  <a href="docs/images/earth-mobile.png"><img src="docs/images/earth-mobile.png" width="24%" alt="地球：极光和云朵下有山峰、树木和海洋。"></a>
  <a href="docs/images/football-mobile.png"><img src="docs/images/football-mobile.png" width="24%" alt="足球：点击 like 后出现的世界杯比赛用球。"></a>
  <a href="docs/images/aurora-mobile.png"><img src="docs/images/aurora-mobile.png" width="24%" alt="圣诞树：球沿的金色粒子写着 Merry Christmas，半球里是长按后出现的「悦饼」。"></a>
</p>

## 这三行字里藏着什么？

**Hi There.**　点这句问候，星球会落回底部，变成玻璃半球。轻点树冠，星尘从树尖到树底依次换色。双击重播，左右拖动轻转，松开后回正。长按树切换飘雪，长按半球写出「悦饼」，双击署名切换中英文，轻点半球任意位置回到刚才的星球或足球。

**I’m YUEB1NG.**　点开模糊的名字，等几秒，它就会变成我的头像。点头像切换白天和星夜，下一次打开仍会沿用你的选择。

**I like to Build everything.**　点 `like`，地球会散成 6,000 颗粒子，重新拼成一颗足球。继续点，能从 2026 年的 Trionda 一路倒回 1930 年的 Tiento 和 T-model，共 24 款世界杯用球。点旁边的模糊词，还能看到 Learn、Build 和 Share 轮换。

<details>
<summary>更多手势、键盘操作和原图</summary>

| 想做什么 | 怎么做 |
| --- | --- |
| 进入第一颗星球 | 上拖底部玻璃半球，点开始，或按 `Enter` / `↑` |
| 换一颗星球 | 点星球退回起点，再进入。八大行星、月球和太阳共 10 个场景 |
| 收拢或放开星环 | 长按星球 550 毫秒或按 `O`。点封面会弹出贴纸，不会播放歌曲 |
| 键盘打开圣诞树 | 用 `Tab` 选中 `Hi There.`，按 `Enter` 或空格 |
| 在树下用键盘 | 用 `←` 和 `→` 转动树，`C` 换色，`R` 重播，`S` 切换飘雪，`N` 切换已显示的署名。聚焦半球时，按住 `Enter` 或空格 550 毫秒显示名字，短按返回。也可用浏览器后退 |

主页会跟随系统的“减少动态效果”设置，简化旋转和切换。[交互说明](docs/INTERACTIONS.zh-CN.md)

截图来自本地构建的 Chromium 桌面与手机视口，使用随仓库附带的封面。手机视口不等于真机测试。

桌面原图：[起点](docs/images/home-desktop.png) · [地球](docs/images/earth-desktop.png) · [日间星环](docs/images/orbit-desktop.png) · [夜间星环](docs/images/orbit-night.png) · [足球](docs/images/football-desktop.png) · [圣诞树](docs/images/aurora-desktop.png)<br>
手机原图：[起点](docs/images/home-mobile.png) · [地球](docs/images/earth-mobile.png) · [星环](docs/images/orbit-mobile.png) · [足球](docs/images/football-mobile.png) · [圣诞树](docs/images/aurora-mobile.png)

</details>

## 本地运行

这是一个用 TypeScript 和 Three.js 搭的个人主页。准备 Node.js 24 和支持 WebGL 的浏览器。

```sh
git clone https://github.com/YUEB1NG/website.git
cd website
npm ci
npm run dev
```

打开终端打印的地址，通常是 `http://127.0.0.1:5173`。检查和预览生产构建：

```sh
npm run build
node --test tests/*.test.mjs
npm run preview
```

## 从哪里读代码

- **星环**：[场景渲染](src/scene.ts) 控制封面聚散，[封面动画](src/cover-motion.ts) 让大小不一的封面相遇时先让一让，再回到原来的轨迹。[封面选择](src/cover-picker.ts) 尽量避开刚展示过的图。
- **足球**：[球面绘制](src/matchballs.ts) 把接缝和印花分开处理。[粒子转场](src/football-transition.ts) 将同一批点从旧模型送到新球面，[六种轨迹](src/particle-motions.ts) 每轮打乱一次。
- **圣诞树**：[入口](src/aurora.ts) 按需载入[独立场景](public/aurora-christmas-tree.html)，不播放音乐，也没有播放按钮。[主页](src/main.ts) 在树打开时暂停绘制，退出时恢复。

<details>
<summary>部署、验证记录与素材许可</summary>

`dist/client/` 是静态前端，`dist/server/` 是 Worker。单独托管前端可用内置封面；要更新歌单，需要服务端。

- [阿里云](deploy/aliyun/README.md)：主站采用 Node.js 适配层和本地存储，服务器定时器按北京时间零点刷新歌单。[Umami 配置](deploy/umami/README.md)
- [Cloudflare](docs/DEPLOY.md)：可选 Worker + R2 方案。需另行配置 `BUCKET`、服务端密钥 `PLAYLIST_UPDATER_TOKEN` 和调度器。[歌单刷新机制](docs/playlist-refresh.md)

[分享卡片裁切与摘要](docs/development/review-20261213-share-center.md) · [极光树换色、切屏恢复与分享预览](docs/development/review-20261213-aurora-round4.md) · [极光树手势与全站渲染复核](docs/development/review-20261213-aurora-round3.md) · [极光树交互与封面动画](docs/development/review-20261213-aurora-round2.md) · [展示页记录](docs/development/review-20261213-showcase.md) · [极光树本地验收](docs/development/review-20261213-aurora.md) · [此前的正式站验证](docs/development/release-20261213.md) · [历史开发记录](docs/development/README.md)

[贡献指南](CONTRIBUTING.md) · [来源与署名](SOURCES.md) · [素材许可](docs/ASSET-NOTICES.md)。字体、封面、地图和第三方代码各有许可，仓库公开不代表它们全部采用 MIT。

</details>
