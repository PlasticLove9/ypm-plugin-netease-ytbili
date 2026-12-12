# 网易云音乐 (YouTube / B站自动补源) for YesPlayMusic 3.0+

[English](./README.md) · 简体中文

一款适用于 [YesPlayMusic 3.0+](https://github.com/qier222/YesPlayMusic) 的网易云音乐第三方插件。保留完整的网易云扫码登录与歌单同步体验；当遇到 **VIP 限制、仅试听或地区无版权** 歌曲时，自动通过本地 `yt-dlp` 在线解析 **YouTube** 或 **Bilibili** 的音频流直接播放。

> 全程**纯在线流媒体播放**，不会在本地硬盘下载歌曲文件，也不经过任何第三方中转服务器。

---

## 核心特性

- **完整网易云体验**：支持网易云音乐 App 扫码登录，同步个人歌单、红心歌曲、收藏专辑、每日推荐、心动模式、私人 FM、我的云盘、歌词（含逐字歌词与翻译）及评论。
- **灰歌 / VIP 歌曲自动补源**：
  - 正常可播歌曲优先走网易云官方音源；
  - 遇到无版权、地区限制、会员专享或仅返回 30 秒试听片段时，自动按「歌名 + 歌手」在线解析 **YouTube** 或 **Bilibili** 完整音频流并无缝播放；
  - 切换音源时右上角弹出轻提示，并自动缓存解析结果（默认 30 分钟），拖动进度条或重播无需重复解析。
- **纯在线不落盘**：`yt-dlp` 仅用于提取临时在线音频流 URL（`--print` 精简输出），不下载本地音视频文件。
- **可自定义补源策略**：支持在插件设置中切换「YouTube 优先 → B站」「B站优先 → YouTube」「仅 YouTube」「仅 Bilibili」或「关闭自动补源」。

---

## 工作原理

```text
点击播放歌曲
  ├── 1. 请求网易云官方播放接口（自动按所选音质向下尝试，跳过 30s 试听片段）
  │     └── 成功 → 直接播放网易云音频流
  └── 2. 网易云不可播（VIP / 地区限制 / 无版权）
        └── 获取歌曲名与歌手 → 调用本地 yt-dlp 解析备用音源直链（纯在线）
              ├── 优先尝试 YouTube（单文件 m4a/webm 完整流，支持自由拖动）
              └── 失败自动回落 Bilibili（附带所需 Referer / UA 请求头）
```

> **技术说明**：针对 YouTube 音频流，插件使用 `--no-js-runtimes` 与 `--print` 精简输出模式获取单文件 `m4a` 直链，避免默认网页端直链触发 403 PO Token 校验，也避免 HLS（`.m3u8`）切片流导致的短时自动切歌问题。

---

## 安装与配置流程

### 第 1 步：安装 `yt-dlp`

插件通过本机 `yt-dlp` 解析 YouTube / Bilibili 在线播放地址，请先安装并确保其在系统 `PATH` 中：

- **macOS（Homebrew）**：
  ```bash
  brew install yt-dlp
  ```
- **Windows（Winget / Scoop）**：
  ```powershell
  winget install yt-dlp.yt-dlp
  # 或
  scoop install yt-dlp
  ```
- **Linux**：
  ```bash
  pip install -U yt-dlp
  ```

### 第 2 步：安装插件到 YesPlayMusic 3.0+

- **方式 A（通过 GitHub 链接安装，推荐）**：
  打开 YesPlayMusic → **设置 → 插件 → 安装插件**，粘贴本仓库的 GitHub 地址即可。
- **方式 B（本地文件夹安装）**：
  下载本仓库并解压 → 打开 YesPlayMusic → **设置 → 插件 → 从本地文件夹安装…**，选择包含 `plugin.json` 的文件夹。

### 第 3 步：开启「允许运行本机程序」权限（关键）

1. 在 YesPlayMusic 中进入 **设置 → 插件**。
2. 找到 **「网易云音乐 (YouTube/B站补源)」** 卡片，点击右上角 **`⋯`**。
3. 开启 **「允许运行本机程序」**（授权插件调用本机 `yt-dlp`）。

### 第 4 步：切换音源并扫码登录

1. 点击左下角头像（或在插件设置里），将音乐来源切换为 **「网易云音乐 (YouTube/B站补源)」**。
2. 点击 **登录**，使用手机网易云音乐 App 扫码确认，即可同步全部歌单与红心歌曲。

---

## 插件设置项说明

在 **设置 → 插件 → 网易云音乐 (YouTube/B站补源) → 设置** 中可调整：

| 设置项 | 说明 |
| --- | --- |
| **音质** | 网易云官方音源优先档位（跟随播放器 / 标准 / 高音质 / 无损 / Hi-Res） |
| **隐藏歌词翻译** | 开启后仅显示原文歌词 |
| **不可播时自动补源** | 默认 `YouTube 优先，失败切 Bilibili`，支持改为 B 站优先、单源或关闭 |
| **YouTube 浏览器 Cookie（可选）** | 默认不启用；仅当网络环境触发 YouTube 人机验证或想使用 Premium 256kbps 时开启 |

---

## 常见问题排查

- **提示需要开启本机程序权限**：请确认已在插件卡片 `⋯` 菜单中开启 **「允许运行本机程序」**，并已在终端确认 `yt-dlp --version` 可正常运行。
- **查看补源诊断日志**：补源过程会记录最近 40 条日志在插件数据目录的 `files/fallback.log` 中：
  - macOS：`~/Library/Application Support/YesPlayMusic/plugin-data/netease-ytbili/files/fallback.log`
- **部分网络环境无法访问 YouTube**：可在插件设置中将「不可播时自动补源」切换为 **「Bilibili 优先，失败切 YouTube」** 或 **「仅使用 Bilibili」**。

---

## 目录结构

```text
ypm-plugin-netease-ytbili/
├── plugin.json             # 插件清单、权限声明与设置项定义
├── index.js                # 网易云主逻辑与播放流自动回落入口
├── fallback.js             # YouTube / Bilibili 自动补源模块（yt-dlp）
├── client.js               # 网易云接口请求与会话管理
├── models.js               # 数据模型映射
├── i18n.js                 # 多语言工具
├── locales/                # 多语言文案
├── icon.jpg                # 插件图标
├── LICENSE                 # MIT 开源协议
└── THIRD_PARTY_NOTICES.md  # 第三方开源致谢
```

---

## 致谢与声明

- 本插件网易云核心功能基于开源项目 [`lymzzyh/ypm-plugin-netease`](https://github.com/lymzzyh/ypm-plugin-netease)（MIT License）二次开发，在此基础上新增了 YouTube / Bilibili 自动补源能力。
- 本项目为非官方第三方插件，与网易公司、YouTube、Google、Bilibili 及 YesPlayMusic 原作者无任何隶属关系。
- 本项目不托管、不存储、不分发任何音频或歌词文件，仅供个人学习与技术研究使用，请遵守所在地区法律法规及各平台服务条款。

## License

[MIT](./LICENSE)
