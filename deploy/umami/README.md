# Umami 访问统计

使用 [Umami 3.5.1](https://github.com/umami-software/umami/releases/tag/v3.5.1)（MIT）及 PostgreSQL 16。阿里云站点使用本机的无特权 Podman 容器和 systemd 用户服务。Compose 模板是另一种部署方式。两者选择其一。

## 统计边界

页面只通过同源 `/api/pageview` 上报允许的页面名。Node 将请求转发给本机的 [Umami HTTP API](https://docs.umami.is/docs/api/sending-stats)。请求不含自定义访客 ID、URL 参数、片段、来源页面或 Cookie。错误页按 404 或 500 归类。服务会处理请求的 IP 和 User-Agent。不要对外公开管理端、数据库、私有配置或数据卷。

浏览器启用 DNT、GPC、`umami.disabled=1` 或禁用存储时会跳过统计。缺少 `UMAMI_WEBSITE_ID` 的本地预览默认关闭。统计不可用不影响正常进入场景。

## 阿里云安装

先确认服务器有 Podman、可用的 rootless 网络、systemd 用户服务和空闲的本机端口 3001。配置用户服务在退出后继续运行，再由该普通用户执行以下命令。默认使用用户主目录中的 `yueb1ng-config/umami`、`yueb1ng-data` 与独立数据库卷。部署前备份现有配置及数据库。不要将配置目录放在静态站点下。

```sh
podman pull public.ecr.aws/docker/library/postgres:16-alpine
podman pull ghcr.io/umami-software/umami:3.5.1
python3 -B deploy/umami/rootless.py
curl -fsS http://127.0.0.1:3001/api/heartbeat
python3 -B deploy/umami/connect.py
```

首次连接在服务器终端交互输入初始密码。脚本为新安装生成随机管理密码，保存在仅当前用户可读写的 `dashboard.password`。在正式环境通过 SSH 隧道访问管理界面，建议再启用二步验证。请使用密码管理工具保存凭据。重复执行连接检查时需要保留当前密码文件。若人工更改密码，需同步更新该文件。

`connect.py` 创建或匹配站点并生成数据目录下的 `analytics.env`。网站服务的可选 `EnvironmentFile` 指向该文件。重启网站后，核对首页、`/analytics-config.json`、统计接收响应和控制台计数。`systemctl --user status yueb1ng-db yueb1ng-umami` 用于检查服务。升级前备份 PostgreSQL、密钥、服务配置及镜像版本。

## Compose 备选

在这个目录运行 `python3 setup.py`，再执行 `docker compose config --quiet` 和 `docker compose up -d`。配置文件仅在本地生成，禁止提交。在回环地址检查心跳，再按上面的流程完成初始化。禁止同时启动两套数据库或复用不匹配的凭据。

参考 [安装文档](https://docs.umami.is/docs/install) · [环境变量](https://docs.umami.is/docs/environment-variables) · [管理登录](https://docs.umami.is/docs/login)
