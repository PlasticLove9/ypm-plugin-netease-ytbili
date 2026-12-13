# NetEase Cloud Music (YouTube Music / Bilibili Fallback) for YesPlayMusic 3.0+

English · [简体中文](./README.zh-CN.md)

A third-party NetEase Cloud Music source plugin for [YesPlayMusic 3.0+](https://github.com/qier222/YesPlayMusic). It keeps full NetEase QR sign-in and playlist sync, and automatically falls back to **YouTube Music** or **Bilibili** online audio streams whenever a track is blocked by **VIP restrictions, 30-second previews, or regional licensing**.

> **Pure online streaming** — no audio files are downloaded to your disk, and no third-party relay server is used.

---

## Features

- **Full NetEase Cloud Music Support**: QR code sign-in via the NetEase Cloud Music mobile app, syncing your playlists, liked songs, saved albums, daily recommendations, Heartbeat mode, Personal FM, Cloud Music, synced lyrics (including word-by-word lyrics & translations), and comments.
- **Smart YouTube Music Matching**: Searches YouTube Music and scores candidates by **title + artist + original track duration**, automatically filtering out covers, live versions, remixes, and podcasts to match the right version.
- **Optional YouTube Music Sign-In (Audio Source Only)**:
  - Works without signing in when your IP is not bot-checked by Google;
  - If you encounter `Sign in to confirm you're not a bot`, right-click any track → **Sign in to YouTube Music (Audio Source Only)** to authenticate in an isolated window (or paste a `music.youtube.com` Cookie in settings). Credentials stay local and are used solely to resolve audio streams — no playlist sync or account changes.
- **Direct Bilibili Fallback (No Login Required)**: Automatically fetches an anonymous `buvid3` session to avoid HTTP 412 rate limits and skips geo-restricted candidates across top search results.
- **Zero Local Downloads & Fast Caching**: `yt-dlp` only resolves temporary online streaming URLs (`--print` compact output) and caches resolved URLs in memory for 30 minutes.

---

## How It Works

```text
Play track
  ├── 1. Request official NetEase stream (falls back through quality tiers, skips 30s previews)
  │     └── Available → stream directly from NetEase
  └── 2. Unavailable (VIP / region-locked / no license)
        └── Fetch title, artist & duration → resolve online audio stream
              ├── YouTube Music: smart-scored track search → yt-dlp single-file m4a/webm stream
              └── Bilibili: direct anonymous API search & DASH audio fallback
```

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
  Open YesPlayMusic → **Settings → Plugins → Install Plugin**, and paste `https://github.com/PlasticLove9/ypm-plugin-netease-ytbili`.
- **Option B (Local Folder)**:
  Download and extract this repository → open **Settings → Plugins → Install from Local Folder…**, and select the folder containing `plugin.json`.

### Step 3: Enable "Allow running local programs" (Required)

1. Go to **Settings → Plugins** in YesPlayMusic.
2. Click the **`⋯`** menu on the **NetEase Cloud Music (YouTube/Bilibili Fallback)** card.
3. Enable **Allow running local programs** so the plugin can invoke local `yt-dlp`.

### Step 4: Switch Source & Sign In

1. Click your avatar in the bottom-left corner and switch the active music source to this plugin.
2. Click **Sign in** and scan the QR code with the NetEase Cloud Music mobile app to sync your playlists.
3. *(Optional, if YouTube asks to confirm you're not a bot)* Right-click any track → **Sign in to YouTube Music (Audio Source Only)**, or paste a `music.youtube.com` Cookie in plugin settings.

---

## Plugin Settings

Open **Settings → Plugins → NetEase Cloud Music (YouTube/Bilibili Fallback) → Settings**:

| Setting | Description |
| --- | --- |
| **Sound Quality** | Preferred NetEase quality tier (Follow player / Standard / High / Lossless / Hi-Res) |
| **Hide Lyric Translations** | Show original lyrics only |
| **Auto Fallback Source** | Choose fallback order (`YouTube → Bilibili`, `Bilibili → YouTube`, single source, or `Off`) |
| **YouTube Music Cookie (Audio Only)** | Optional manual cookie fallback if embedded sign-in is blocked; stored locally only |
| **YouTube Browser Cookies (Optional)** | Alternative `--cookies-from-browser` option (Chrome / Safari / Edge / Firefox / Brave) |

---

## Troubleshooting

- **`Sign in to confirm you're not a bot`**: Right-click any track → **Sign in to YouTube Music (Audio Source Only)**, or paste your `music.youtube.com` Cookie in plugin settings.
- **Prompted to enable local program permission**: Enable **Allow running local programs** under the plugin's `⋯` menu, and verify `yt-dlp --version` works in your terminal.
- **Diagnostic log**: The last 40 fallback events are logged to `files/fallback.log` inside the plugin data directory:
  - macOS: `~/Library/Application Support/YesPlayMusic/plugin-data/netease-ytbili/files/fallback.log`

---

## Project Structure

```text
ypm-plugin-netease-ytbili/
├── plugin.json             # Plugin manifest, permissions, and settings
├── index.js                # NetEase source logic, fallback hook & track menu
├── fallback.js             # YouTube Music smart matching, auth & Bilibili fallback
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

- Core NetEase Cloud Music functionality is based on [`lymzzyh/ypm-plugin-netease`](https://github.com/lymzzyh/ypm-plugin-netease) (MIT License), extended with YouTube Music / Bilibili automatic fallback streaming.
- This is an unofficial third-party plugin and is not affiliated with or endorsed by NetEase, YouTube, Google, Bilibili, or YesPlayMusic.
- This project does not host, store, or distribute any copyrighted audio or lyrics. It is intended for personal and educational use only; please comply with local laws and platform terms of service.

## License

[MIT](./LICENSE)
