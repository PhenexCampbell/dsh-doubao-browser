# dsh-doubao-browser

> 豆包浏览器生图：用真实浏览器（Edge + CDP）驱动出图，支持多账号 profile / 端口池，并内置绘图历史画廊。

- **版本**：0.1.3
- **类型**：DSH Web 插件（服务端 + 设置卡 + 浏览器桥）
- **镜像**：源码镜像（私有仓库，默认分支 `main`），不含 `node_modules` 与本机数据

## 功能

- 真实浏览器出图：通过 CDP 驱动本机 Edge/Chromium，按豆包网页流程生成图片
- 多账号：每个账号独立 profile 与调试端口，可切换、可并行；面板可**新增/删除账号**（新增端口起 9335 往上找空位）
- 账号联动：切号时自动同步给角色生成器（`127.0.0.1:3211/api/doubao-port`），保证两边用同一个号
- 画廊：本地保存生成历史（图 + 提示词 + 时间），可在设置页回看
- 设置卡：账号、端口、默认参数与状态一览

## 安装

前置：已安装 DSH；本机有可用的 Edge/Chromium；已在浏览器里登录豆包账号。

1. 把仓库放到本地目录，例如 `D:/plugins/dsh-doubao-browser`
2. 挂到 profile：

   ```bash
   dsh plugin --profile desktop add link:D:/plugins/dsh-doubao-browser
   ```

3. 重启 DSH（安装、更新、卸载后都要重启）。

若 `dsh plugin add` 不接受 `link:` 规格，改为在 `profiles/<profile>/package.json` 的 `dependencies` 里加一行
`"dsh-doubao-browser": "link:D:/plugins/dsh-doubao-browser"`，然后重启 DSH。

## 目录结构

| 路径 | 作用 |
|---|---|
| `package.json` | 插件清单（名称 / 版本 / 入口） |
| `cordis.patch.yml` | DSH（Cordis）插件声明 |
| `index.js` | 服务端入口：工具注册与请求编排 |
| `client.js` | 设置面板 UI（账号、端口、画廊） |
| `lib/browser-gen.mjs` | 出图流程（驱动浏览器、提交提示词、取回结果） |
| `lib/browser-manager.mjs` | 浏览器实例与 profile / 端口池管理 |
| `lib/gallery-store.mjs` | 画廊本地存储 |
| `docs/DETAIL.md` | 设计与实现细节 |
| `icon.svg` | 设置卡图标 |

## 版本规则

每次内容更新：先升 `package.json` 的 `version`（patch +1），同步本 README 的版本行，再推送到仓库。

## 许可

本仓库未声明开源许可，默认保留所有权利，仅供自用/内部使用。