# 网易云音乐 (YouTube Music / B站自动补源) for YesPlayMusic 3.0+

[English](./README.md) · 简体中文

一款适用于 [YesPlayMusic 3.0+](https://github.com/qier222/YesPlayMusic) 的网易云音乐第三方插件。保留完整的网易云扫码登录与歌单同步体验；当遇到 **VIP 限制、仅试听或地区无版权** 歌曲时，自动在线切换至 **YouTube Music** 或 **Bilibili** 音频流播放。

> 全程**纯在线流媒体播放**，不会在本地硬盘下载歌曲文件，也不经过任何第三方中转服务器。

---

## 核心特性

- **完整网易云体验**：支持网易云音乐 App 扫码登录，同步个人歌单、红心歌曲、收藏专辑、每日推荐、心动模式、私人 FM、我的云盘、歌词（含逐字歌词与翻译）及评论。
- **YouTube Music 智能匹配**：检索 YouTube Music 曲库并结合 **歌名 + 歌手 + 网易云原曲时长** 综合打分，自动过滤翻唱、Live、Remix、播客与不相关曲目，避免播错版本。
- **YouTube Music 音源专用登录（可选）**：
  - 正常网络下免登录即可直接解析播放；
  - 若当前 IP 触发 Google 人机验证（`Sign in to confirm you're not a bot`），可在**任意歌曲右键菜单**点击 **「登录 YouTube Music（仅用于获取音源）」** 弹窗登录，或在插件设置中粘贴 Cookie。登录态仅保存在本地用于解析音频流，不同步歌单、不改动账号数据。
- **Bilibili 免登录直连兜底**：自动获取匿名 `buvid3` 访客标识避免 412 限流，并在前序搜索结果中自动跳过地区受限视频。
- **纯在线不落盘**：`yt-dlp` 仅提取临时在线音频流直链（`--print` 精简输出），并内置 30 分钟内存缓存，拖动进度条或重播无需重复解析。

---

## 工作原理

```text
点击播放歌曲
  ├── 1. 请求网易云官方播放接口（自动按所选音质向下尝试，跳过 30s 试听片段）
  │     └── 成功 → 直接播放网易云音频流
  └── 2. 网易云不可播（VIP / 地区限制 / 无版权）
        └── 获取歌名、歌手与原曲时长 → 在线解析备用音源（不落盘）
              ├── YouTube Music：多候选综合打分匹配 → yt-dlp 单文件 m4a/webm 完整流
              └── Bilibili：匿名直连 API 搜索与多候选音频流回落
```

---

## 安装与配置流程

### 第 1 步：安装 `yt-dlp`

插件通过本机 `yt-dlp` 解析 YouTube Music 音频流，请先安装并确保其在系统 `PATH` 中：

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
  打开 YesPlayMusic → **设置 → 插件 → 安装插件**，粘贴 `https://github.com/PlasticLove9/ypm-plugin-netease-ytbili`。
- **方式 B（本地文件夹安装）**：
  下载本仓库并解压 → 打开 YesPlayMusic → **设置 → 插件 → 从本地文件夹安装…**，选择包含 `plugin.json` 的文件夹。

### 第 3 步：开启「允许运行本机程序」权限（关键）

1. 在 YesPlayMusic 中进入 **设置 → 插件**。
2. 找到 **「网易云音乐 (YouTube/B站补源)」** 卡片，点击右上角 **`⋯`**。
3. 开启 **「允许运行本机程序」**（授权插件调用本机 `yt-dlp`）。

### 第 4 步：切换音源并登录

1. 点击左下角头像，将音乐来源切换为 **「网易云音乐 (YouTube/B站补源)」**。
2. 点击 **登录**，使用手机网易云音乐 App 扫码确认，同步全部歌单与红心歌曲。
3. *（可选，若遇到 YouTube 人机验证）* 右键任意歌曲 → 点击 **「登录 YouTube Music（仅用于获取音源）」** 完成登录，或在插件设置页粘贴 `music.youtube.com` Cookie。

---

## 插件设置项说明

在 **设置 → 插件 → 网易云音乐 (YouTube/B站补源) → 设置** 中可调整：

| 设置项 | 说明 |
| --- | --- |
| **音质** | 网易云官方音源优先档位（跟随播放器 / 标准 / 高音质 / 无损 / Hi-Res） |
| **隐藏歌词翻译** | 开启后仅显示原文歌词 |
| **不可播时自动补源** | 可选补源顺序（YouTube 优先 / Bilibili 优先 / 单源 / 关闭） |
| **YouTube Music Cookie（仅用于获取音源）** | 可选手动填入 Cookie，仅保存在本地用于解析音频流 |
| **YouTube 浏览器 Cookie（可选）** | 可直接读取指定浏览器 Cookie（Chrome / Safari / Edge / Firefox / Brave） |

---

## 常见问题排查

- **遇到 `Sign in to confirm you're not a bot`**：右键任意歌曲点 **「登录 YouTube Music（仅用于获取音源）」**，或在插件设置中填入 `music.youtube.com` Cookie 即可绕过；Cookie 过期后重新登录刷新即可。
- **提示需要开启本机程序权限**：请确认已在插件卡片 `⋯` 菜单中开启 **「允许运行本机程序」**，并已在终端确认 `yt-dlp --version` 可正常运行。
- **查看补源诊断日志**：最近 40 条补源记录保存在插件数据目录的 `files/fallback.log` 中：
  - macOS：`~/Library/Application Support/YesPlayMusic/plugin-data/netease-ytbili/files/fallback.log`

---

## 目录结构

```text
ypm-plugin-netease-ytbili/
├── plugin.json             # 插件清单、权限声明与设置项定义
├── index.js                # 网易云主逻辑、自动回落入口与右键菜单
├── fallback.js             # YouTube Music 智能匹配、登录态与 Bilibili 补源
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

- 本插件网易云核心功能基于开源项目 [`lymzzyh/ypm-plugin-netease`](https://github.com/lymzzyh/ypm-plugin-netease)（MIT License）二次开发，在此基础上新增了 YouTube Music / Bilibili 自动补源能力。
- 本项目为非官方第三方插件，与网易公司、YouTube、Google、Bilibili 及 YesPlayMusic 原作者无任何隶属关系。
- 本项目不托管、不存储、不分发任何音频或歌词文件，仅供个人学习与技术研究使用，请遵守所在地区法律法规及各平台服务条款。

## License

[MIT](./LICENSE)
