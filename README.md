# NetEase Cloud Music (YouTube / Bilibili Fallback) for YesPlayMusic 3.0+

English · [简体中文](./README.zh-CN.md)

A third-party NetEase Cloud Music source plugin for [YesPlayMusic 3.0+](https://github.com/qier222/YesPlayMusic). It keeps full NetEase QR sign-in and playlist sync, and automatically falls back to **YouTube** or **Bilibili** online audio streams via local `yt-dlp` whenever a track is blocked by **VIP restrictions, 30-second previews, or regional licensing**.

> **Pure online streaming** — no audio files are downloaded to your disk, and no third-party relay server is used.

---

## Features

- **Full NetEase Cloud Music Support**: QR code sign-in via the NetEase Cloud Music mobile app, syncing your playlists, liked songs, saved albums, daily recommendations, Heartbeat mode, Personal FM, Cloud Music, synced lyrics (including word-by-word lyrics & translations), and comments.
- **Automatic Fallback for VIP / Region-Locked Tracks**:
  - Playable tracks always stream directly from NetEase Cloud Music first.
  - When NetEase returns no stream, a 30-second preview, or a regional/VIP restriction, the plugin automatically resolves a full online audio stream from **YouTube** or **Bilibili** using `yt-dlp`.
  - Displays a brief toast notification on fallback and caches resolved URLs in memory (default 30 minutes) so seeking and replaying don't re-run `yt-dlp`.
- **Zero Local Downloads**: `yt-dlp` is only used to resolve temporary streaming URLs (`--print` compact output) — nothing is saved to disk.
- **Configurable Fallback Order**: Choose between `YouTube → Bilibili` (default), `Bilibili → YouTube`, `YouTube only`, `Bilibili only`, or `Off`.

---

## How It Works

```text
Play track
  ├── 1. Request official NetEase stream (falls back through quality tiers, skips 30s previews)
  │     └── Available → stream directly from NetEase
  └── 2. Unavailable (VIP / region-locked / no license)
        └── Fetch title & artist → resolve stream URL locally via yt-dlp (online only)
              ├── Try YouTube (single-file m4a/webm stream with full seeking)
              └── Fallback to Bilibili (with required Referer / User-Agent headers)
```

> **Technical note**: For YouTube, the plugin invokes `yt-dlp` with `--no-js-runtimes` and compact `--print` fields to obtain a direct single-file `m4a` stream, avoiding both 403 PO-Token errors on default web/TV clients and short-segment auto-skipping caused by HLS (`.m3u8`) streams.

---

## Installation & Setup

### Step 1: Install `yt-dlp`

Install `yt-dlp` and make sure it is available in your system `PATH`:

- **macOS (Homebrew)**:
  ```bash
  brew install yt-dlp
  ```
- **Windows (Winget / Scoop)**:
  ```powershell
  winget install yt-dlp.yt-dlp
  # or
  scoop install yt-dlp
  ```
- **Linux**:
  ```bash
  pip install -U yt-dlp
  ```

### Step 2: Install the Plugin in YesPlayMusic 3.0+

- **Option A (GitHub URL — Recommended)**:
  Open YesPlayMusic → **Settings → Plugins → Install Plugin**, and paste this repository URL.
- **Option B (Local Folder)**:
  Download and extract this repository → open **Settings → Plugins → Install from Local Folder…**, and select the folder containing `plugin.json`.

### Step 3: Enable "Allow running local programs" (Required)

1. Go to **Settings → Plugins** in YesPlayMusic.
2. Click the **`⋯`** menu on the **NetEase Cloud Music (YouTube / Bilibili Fallback)** card.
3. Enable **Allow running local programs** so the plugin can invoke local `yt-dlp`.

### Step 4: Switch Source & Sign In

1. Click your avatar in the bottom-left corner and switch the active music source to this plugin.
2. Click **Sign in** and scan the QR code with the NetEase Cloud Music mobile app to sync your playlists.

---

## Plugin Settings

Open **Settings → Plugins → NetEase Cloud Music (YouTube / Bilibili Fallback) → Settings**:

| Setting | Description |
| --- | --- |
| **Sound Quality** | Preferred NetEase quality tier (Follow player / Standard / High / Lossless / Hi-Res) |
| **Hide Lyric Translations** | Show original lyrics only |
| **Auto Fallback Source** | Default `YouTube first, fallback to Bilibili`; also supports Bilibili first, single source, or Off |
| **YouTube Browser Cookies (Optional)** | Disabled by default; enable only if YouTube triggers bot checks or you want Premium 256kbps audio |

---

## Troubleshooting

- **Prompted to enable local program permission**: Make sure **Allow running local programs** is enabled under the plugin's `⋯` menu, and verify `yt-dlp --version` works in your terminal.
- **Diagnostic log**: The last 40 fallback events are logged to `files/fallback.log` inside the plugin data directory:
  - macOS: `~/Library/Application Support/YesPlayMusic/plugin-data/netease-ytbili/files/fallback.log`
- **YouTube unreachable in your network**: Switch **Auto Fallback Source** to **Bilibili first** or **Bilibili only** in plugin settings.

---

## Project Structure

```text
ypm-plugin-netease-ytbili/
├── plugin.json             # Plugin manifest, permissions, and settings
├── index.js                # NetEase source logic & fallback hook
├── fallback.js             # YouTube / Bilibili fallback resolver (yt-dlp)
├── client.js               # NetEase API client & session handling
├── models.js               # Data model mappers
├── i18n.js                 # Localization helper
├── locales/                # Translation files
├── icon.jpg                # Plugin icon
├── LICENSE                 # MIT License
└── THIRD_PARTY_NOTICES.md  # Third-party attributions
```

---

## Acknowledgements & Disclaimer

- Core NetEase Cloud Music functionality is based on [`lymzzyh/ypm-plugin-netease`](https://github.com/lymzzyh/ypm-plugin-netease) (MIT License), extended with automatic YouTube / Bilibili fallback streaming.
- This is an unofficial third-party plugin and is not affiliated with or endorsed by NetEase, YouTube, Google, Bilibili, or YesPlayMusic.
- This project does not host, store, or distribute any copyrighted audio or lyrics. It is intended for personal and educational use only; please comply with local laws and platform terms of service.

## License

[MIT](./LICENSE)
