# 部署指南（腾讯云 / 阿里云）

本项目是一个零依赖的 Node 常驻服务（`node server.js`），监听环境变量 `PORT`（默认 3000）。
评论存在容器/服务器的 `data/comments.json` 里。

部署前确认 `personal-site/` 目录包含：`server.js`、`config.js`、`package.json`、`public/`、`data/`。

---

## 方式一：云服务器 ECS / CVM（最通用，拿到公网 IP）

1. 准备一台带公网 IP 的 Linux 云服务器，安全组/防火墙放通 **3000** 端口（或 80）。
2. 服务器上安装 Node.js（>=18）：
   ```bash
   # 以 Ubuntu 为例
   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
   sudo apt-get install -y nodejs
   node -v
   ```
3. 把 `personal-site/` 上传到服务器（git clone 或 scp/压缩包）。
4. 安装进程守护 `pm2` 并启动（断开连接也不停）：
   ```bash
   cd personal-site
   sudo npm install -g pm2
   PORT=3000 ADMIN_PASS=你的后台密码 pm2 start server.js --name homepage
   pm2 save
   pm2 startup   # 开机自启（按提示执行生成的命令）
   ```
5. 浏览器访问 `http://<服务器公网IP>:3000`。
   - 首页：`http://<公网IP>:3000`
   - 后台：`http://<公网IP>:3000/admin.html`（账号 admin / 你设的密码）

> 想用 80 端口（去掉 :3000）：用 nginx 反代，或在 `pm2` 启动时用 `PORT=80`（需 root）。

---

## 方式二：云托管 / 容器服务（腾讯云 CloudBase 云托管、阿里云 SAE 等）

1. 把 `personal-site/` 作为服务目录上传（连 Git 仓库或 zip）。
2. 运行命令填：`node server.js`（平台会读 `package.json` 的 `start`，也可直接填 `npm start`）。
3. 监听端口填：`3000`（平台会把外部访问映射到这个端口）。
4. 环境变量（可选）：`ADMIN_PASS=你的后台密码`、`PORT=3000`。
5. 部署完成后平台会分配一个公网访问地址（如 `xxx.apigw.tencentcs.com` 或 `*.sae.siyusns.cn`）。
6. 后台路径同上：`/admin.html`。

---

## 改作品 / 个人信息

直接编辑 `config.js`（个人信息 + 两个作品都在里面），重新部署或重启服务即可生效。

## 管理员

- 默认账号：`admin` / 密码 `admin123`
- 用环境变量 `ADMIN_PASS` 覆盖密码（务必改掉默认密码再公开）。
