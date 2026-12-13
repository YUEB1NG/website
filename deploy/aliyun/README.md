# 阿里云部署准备

这是独立于 Cloudflare R2 的 Node.js 适配层，复用原 Worker 和歌单抓取逻辑。前端不变，歌曲列表和已缓存封面保存在 `YUEB1NG_DATA_DIR`，抓取不完整时保留上一次成功的歌单。需要 Node.js 20 或更高版本。

在项目根目录执行 `npm ci`、`npm run build` 后，用 `YUEB1NG_DATA_DIR=/var/lib/yueb1ng node deploy/aliyun/server.mjs` 启动；默认监听 `127.0.0.1:3000`。由 HTTPS 反向代理处理域名、证书与 80/443。该服务的歌单更新只在服务器本机执行，并在首页底部展示当前域名对应的ICP备案链接；迁移到其他域名时须相应调整备案号。

每天 00:00（Asia/Shanghai）在服务器上执行 `node deploy/aliyun/refresh.mjs`。本目录的 `systemd/` 包含服务和定时器模板：先按目标系统替换 `@HOME@`、`@RELEASE@`、`@DATA@`、`@NODE@` 和 `@CADDY@`，如果目标用户名不是 `admin`，也要修改各单元中的 `User`；检查目标单元是否存在，再运行 `systemd-analyze verify`；配置定时器后需要实际运行刷新并读取 API 确认持久化。

当前 `yueb1ng.com` 实例使用 Caddy 自动申请和续期 HTTPS 证书；备份或迁移时需同时保留数据目录和 Caddy 证书数据。

## Scheduling ownership

Production playlist updates run in yueb1ng-refresh.timer at 00:00 Asia/Shanghai. The update calls refresh.mjs locally; no Codex session, browser, workstation, AI task, or public write token is required. Persistent=true catches up after server downtime. Caddy manages certificate renewal. Disable the former Sites AI schedule after checking a successful server-side refresh.

The registration link belongs to the final scene and follows the social line using its shared animation curve. HTML uses revalidation (no-cache); hashed assets are immutable. Enable encode zstd gzip in Caddy to compress the small bootstrap and larger scene module on the wire.

## 发布与回滚

在完成构建后运行 `python3 -B deploy/aliyun/package.py`。默认生成 `.tools/site.tar.gz` 与 `.tools/site.tar.json`，可在命令末尾指定新的归档文件名。该工具只打包运行时文件，并检查解压后的逐文件 SHA-256。`worker/playlist.mjs` 是服务器零点任务的必要依赖。`dist/client` 是唯一的静态文件根目录。

每次发布使用独立版本目录。先对比归档哈希，使用备用端口测试首页、`/share`、错误页与歌单。保留旧版本、配置和数据备份，成对切换网站和刷新服务，检查 `systemctl is-active yueb1ng yueb1ng-caddy yueb1ng-refresh.timer`。单独启动一次 `yueb1ng-refresh.service`，核对退出码及 `/api/playlist`。需要回滚时，恢复上一对单元，重新载入 systemd 后重启网站，再核对 HTTPS 访问和歌单。请勿用旧快照覆盖新的有效歌单。

## 访问控制与统计

- 反向代理以外的来源不信任转发头。Node 默认只监听回环地址。站点没有公开留言、上传或注册接口。
- 服务器按来源与接口分别限速。歌单初始额度 24 次，封面 120 次，浏览统计 12 次。超额返回 HTTP 429。未命中缓存的同一封面只下载一次，全局最多 32 个并发下载。
- 只允许 `POST /api/pageview` 传入白名单页面名，其余公开路由仅接受读取请求。配置见 [Umami](../umami/README.md)。前端即使无法加载统计也能独立运行。
- 源站通过 Caddy 提供 HTTPS、gzip 和 zstd。共享代理、搜索引擎和运营商出口有可能共用地址，若正常用户频繁收到 429，请按实际流量调整各组额度。
