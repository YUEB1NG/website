# Umami 接入待审核

采用 [Umami](https://github.com/umami-software/umami)（MIT），Compose 参考官方示例。
固定应用版本 3.4.1；数据库使用 PostgreSQL 16。上线前核对镜像支持及更新说明。

## 当前状态

前端接入和独立服务配置已准备。public/analytics-config.json 默认关闭。
此环境没有 Docker，尚未安装/启动 Umami 数据库或控制台，也没有采集真实访客。
这不等于“统计已安装完成”。待页面审核后再启用，当前不修改公网。

## 审核通过后的安装

需要具备 Docker Engine 和 Compose 的主机。服务独立运行，不依赖编辑器或 AI 会话。

    cd deploy/umami
    python3 setup.py
    docker compose config --quiet
    docker compose up -d

setup.py 只创建本目录被 Git 忽略的 .env，已有文件会拒绝覆盖。
不要将该文件、数据库、登录 Cookie 或控制台密钥提交到 GitHub。
数据留在独立的 umami-db-data 持久卷，升级前备份；不要执行带 -v 的删除命令。

控制台只绑定 127.0.0.1:3001。先通过本机浏览器或 SSH 隧道访问。
首次登录后立即更换官方默认管理员密码，再添加 yueb1ng.com 站点。
后台登录信息只用于管理，网页只使用公开的 Website ID。
为统计服务配置独立 HTTPS 域名，并明确限制后台访问；不要直接开放 PostgreSQL。

将 public/analytics-config.json 的 scriptUrl 设置为实际 HTTPS script.js，
填入真实 Website ID；域名白名单保留根域名和 www。最后将 enabled 设为 true。
重新构建和部署。现阶段不要填入占位 ID 并声称统计有效。

## 数据边界

- 接入仅记录页面访问；不加表单、点击内容、会话录制或自定义用户标识。
- 发送前去掉查询串、hash、referrer 和非白名单路径；未知路径归为 /404.html。
- 尊重 DNT、GPC 和 localStorage 中值为 1 的 umami.disabled。
- 统计脚本失败不会阻塞蓝图、星球或错误页。
- 配置域名不匹配时不加载统计脚本，本地验收不污染正式数据。
- HTTP 请求本身仍会向接收服务器暴露 IP 等网络信息。不得声称绝不处理 IP。

## 启用验收

1. 核对控制台心跳、数据库持久化、管理员口令和 HTTPS。
2. 打开正式站点，确认 script.js 和 Umami /api/send 请求成功。
3. 在控制台看到这一次页面访问；刷新后计数变化。
4. 确认 DNT/GPC/退出统计时无发送，URL 查询串和敏感片段没有进入记录。
5. 备份并重启服务，确认历史数据仍存在。

只有以上真实服务验收通过，才把任务记录改成“统计已启用”。
本地模拟测试只验证接入行为，不代表 Umami 服务或生产采集验证通过。

参考：[安装](https://docs.umami.is/docs/install) ·
[追踪配置](https://docs.umami.is/docs/tracker-configuration) ·
[官方 Compose](https://github.com/umami-software/umami/blob/master/docker-compose.yml)
