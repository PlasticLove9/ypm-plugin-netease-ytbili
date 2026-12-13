// Automatic Bilibili (direct API) / YouTube (yt-dlp) audio stream fallback (pure online streaming, no local downloads).

const CACHE_MAX = 40;
const streamCache = new Map();
const logLines = [];

const BILI_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
let biliCookieCache = "";
let biliCookieExpires = 0;

function logDebug(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  logLines.push(line);
  if (logLines.length > 40) logLines.shift();
  try {
    host.files?.write?.("fallback.log", logLines.join("\n") + "\n");
  } catch {
    // Ignore logging errors.
  }
}

export function isFallbackEnabled() {
  if (typeof host === "undefined" || typeof host.setting !== "function") return true;
  return String(host.setting("fallbackMode") || "").trim() !== "off";
}

function getProviderOrder() {
  const mode = typeof host !== "undefined" && typeof host.setting === "function"
    ? String(host.setting("fallbackMode") || "").trim()
    : "";
  if (mode === "off") return [];
  if (mode === "bili_first") return ["bilibili", "youtube"];
  if (mode === "bilibili") return ["bilibili"];
  if (mode === "youtube") return ["youtube"];
  return ["youtube", "bilibili"];
}

function getCached(key) {
  const hit = streamCache.get(key);
  if (!hit) return null;
  if (hit.expiresAt <= Date.now()) {
    streamCache.delete(key);
    return null;
  }
  return hit.value;
}

function setCached(key, value, ttlMs = 30 * 60 * 1000) {
  if (streamCache.size >= CACHE_MAX) {
    const oldest = streamCache.keys().next().value;
    if (oldest !== undefined) streamCache.delete(oldest);
  }
  let expiresAt = Date.now() + ttlMs;
  try {
    const match = /[?&](?:expire|deadline)=(\d+)/.exec(value.url);
    const exp = match ? Number(match[1]) : 0;
    if (exp > 0) {
      expiresAt = Math.min(expiresAt, exp * 1000 - 10 * 60 * 1000);
    }
  } catch {
    // Ignore URL parse errors.
  }
  if (expiresAt > Date.now() + 30 * 1000) {
    streamCache.set(key, { value, expiresAt });
  }
}

function mapAudioType(ext, codec = "") {
  const e = String(ext || "").toLowerCase();
  const c = String(codec || "").toLowerCase();
  if (e === "m4a" || e === "mp4" || c.includes("mp4a")) return "m4a";
  if (e === "webm" || e === "opus" || c.includes("opus")) return "webm";
  if (e === "mp3") return "mp3";
  if (e === "ogg") return "ogg";
  return e || "m4a";
}

function cleanQuery(title, artists) {
  const name = String(title || "")
    .replace(/\s*[\(（\[【][^\)）\]】]*(?:live|翻唱|伴奏|remix|version|ver\.|feat\.)[^\)）\]】]*[\)）\]】]/gi, "")
    .trim();
  const artistText = (artists || [])
    .map((a) => (typeof a === "string" ? a : a?.name || ""))
    .filter(Boolean)
    .slice(0, 2)
    .join(" ");
  return `${name || title || ""} ${artistText}`.trim();
}

async function getBiliCookie() {
  if (biliCookieCache && Date.now() < biliCookieExpires) return biliCookieCache;
  const res = await fetch("https://api.bilibili.com/x/frontend/finger/spi", {
    headers: { "User-Agent": BILI_UA, Referer: "https://www.bilibili.com/" },
  });
  if (!res.ok) throw new Error(`bili spi HTTP ${res.status}`);
  const j = await res.json();
  const b3 = j?.data?.b_3;
  const b4 = j?.data?.b_4;
  if (!b3) throw new Error("bili spi missing buvid3");
  biliCookieCache = b4 ? `buvid3=${b3}; buvid4=${b4}` : `buvid3=${b3}`;
  biliCookieExpires = Date.now() + 6 * 60 * 60 * 1000;
  return biliCookieCache;
}

async function resolveBilibiliDirect(query, quality) {
  logDebug(`bili direct search query="${query}"`);
  const cookie = await getBiliCookie();
  const headers = {
    "User-Agent": BILI_UA,
    Referer: "https://search.bilibili.com/",
    Cookie: cookie,
  };

  const searchUrl = `https://api.bilibili.com/x/web-interface/search/type?search_type=video&page=1&page_size=5&keyword=${encodeURIComponent(query)}`;
  const sRes = await fetch(searchUrl, { headers });
  if (!sRes.ok) throw new Error(`bili search HTTP ${sRes.status}`);
  const sJson = await sRes.json();
  const items = Array.isArray(sJson?.data?.result) ? sJson.data.result : [];
  const bvids = items.map((x) => x?.bvid).filter(Boolean).slice(0, 4);
  if (!bvids.length) throw new Error("bili search returned no videos");

  const playHeaders = {
    "User-Agent": BILI_UA,
    Referer: "https://www.bilibili.com/",
    Cookie: cookie,
  };

  for (const bvid of bvids) {
    try {
      const vRes = await fetch(`https://api.bilibili.com/x/web-interface/view?bvid=${encodeURIComponent(bvid)}`, { headers: playHeaders });
      if (!vRes.ok) continue;
      const vJson = await vRes.json();
      const cid = vJson?.data?.cid;
      if (!cid) continue;

      const pRes = await fetch(`https://api.bilibili.com/x/player/playurl?bvid=${encodeURIComponent(bvid)}&cid=${cid}&fnval=16`, { headers: playHeaders });
      if (!pRes.ok) continue;
      const pJson = await pRes.json();
      const audios = pJson?.data?.dash?.audio;
      if (!Array.isArray(audios) || !audios.length) continue;

      const sorted = [...audios].sort((a, b) => (b.bandwidth || 0) - (a.bandwidth || 0));
      const chosen = quality === "standard" ? sorted[sorted.length - 1] : sorted[0];
      const audioUrl = chosen?.baseUrl || chosen?.base_url || chosen?.backupUrl?.[0];
      if (!audioUrl || !/^https?:\/\//i.test(audioUrl)) continue;

      logDebug(`ok provider=bilibili bvid=${bvid} bw=${chosen.bandwidth || 0} url=${audioUrl.slice(0, 60)}`);
      return {
        url: audioUrl,
        type: "m4a",
        quality: quality || "high",
        bitRate: Number(chosen.bandwidth) || 128000,
        headers: {
          "User-Agent": BILI_UA,
          Referer: `https://www.bilibili.com/video/${bvid}`,
        },
        _provider: "bilibili",
      };
    } catch {
      // Try next candidate video.
    }
  }

  throw new Error("bili no playable audio stream in top results");
}

function normText(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[\s\-_.,'"!?()（）【】\[\]《》·•:：/\\]+/g, "");
}

function parseDurationSec(text) {
  const m = /\b(\d{1,2}):(\d{2})(?::(\d{2}))?\b/.exec(String(text || ""));
  if (!m) return 0;
  if (m[3] !== undefined) return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  return Number(m[1]) * 60 + Number(m[2]);
}

function collectYtmCandidates(root) {
  const out = [];
  const seen = new Set();
  function walk(obj) {
    if (!obj || typeof obj !== "object") return;
    if (Array.isArray(obj)) {
      for (const item of obj) walk(item);
      return;
    }
    if (obj.musicCardShelfRenderer) {
      const r = obj.musicCardShelfRenderer;
      const runs = r.title?.runs || [];
      const vid = runs[0]?.navigationEndpoint?.watchEndpoint?.videoId;
      if (vid && !seen.has(vid)) {
        seen.add(vid);
        const title = runs.map((x) => x.text || "").join("");
        const sub = (r.subtitle?.runs || []).map((x) => x.text || "").join("");
        out.push({
          videoId: vid,
          title,
          subtitle: sub,
          isTopCard: true,
          isSong: /歌曲|\bSong\b/i.test(sub),
          durationSec: parseDurationSec(sub),
        });
      }
    }
    if (obj.musicResponsiveListItemRenderer) {
      const r = obj.musicResponsiveListItemRenderer;
      const vid = r.playlistItemData?.videoId;
      if (vid && !seen.has(vid)) {
        seen.add(vid);
        const cols = r.flexColumns || [];
        const texts = cols.map((c) =>
          (c.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [])
            .map((x) => x.text || "")
            .join("")
        );
        const title = texts[0] || "";
        const sub = texts.slice(1).join(" • ");
        out.push({
          videoId: vid,
          title,
          subtitle: sub,
          isTopCard: false,
          isSong: /歌曲|\bSong\b/i.test(sub),
          durationSec: parseDurationSec(sub),
        });
      }
    }
    for (const v of Object.values(obj)) walk(v);
  }
  walk(root);
  return out;
}

const PENALTY_WORDS = ["cover", "翻唱", "伴奏", "karaoke", "remix", "dj", "live", "现场", "慢摇", "吉他版", "钢琴版", "分集", "podcast", "reaction"];

function scoreCandidate(cand, title, artists, durationMs) {
  const combinedRaw = `${cand.title} ${cand.subtitle}`;
  const combined = normText(combinedRaw);
  const titleNorm = normText(title);
  const artistNorms = (artists || [])
    .map((a) => normText(typeof a === "string" ? a : a?.name || ""))
    .filter((x) => x.length >= 2);

  let score = 0;
  if (cand.isTopCard) score += 25;
  if (cand.isSong) score += 15;

  if (titleNorm && combined.includes(titleNorm)) {
    score += 55;
  } else if (titleNorm.length >= 2) {
    // Partial character overlap for Simplified/Traditional Chinese differences (e.g. 过 vs 過).
    let hits = 0;
    for (const ch of titleNorm) {
      if (combined.includes(ch)) hits += 1;
    }
    if (hits > 0) score += Math.round((hits / titleNorm.length) * 25);
  }

  let artistMatches = 0;
  for (const a of artistNorms) {
    if (combined.includes(a)) artistMatches += 1;
  }
  score += artistMatches * 28;

  // Penalize covers / remixes / podcasts unless the original title itself asks for them.
  const origLower = String(title || "").toLowerCase();
  const candLower = combinedRaw.toLowerCase();
  for (const w of PENALTY_WORDS) {
    if (candLower.includes(w) && !origLower.includes(w)) {
      score -= 35;
    }
  }

  // Duration closeness check.
  const targetSec = Math.round(Number(durationMs || 0) / 1000);
  if (targetSec > 30 && cand.durationSec > 0) {
    const diff = Math.abs(cand.durationSec - targetSec);
    if (diff <= 8) score += 25;
    else if (diff <= 20) score += 10;
    else if (diff > 50) score -= 35;
  }

  return score;
}

async function searchYouTubeMusicVideoId(query, title, artists, durationMs) {
  try {
    const res = await fetch("https://music.youtube.com/youtubei/v1/search?prettyPrint=false", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": BILI_UA,
        Origin: "https://music.youtube.com",
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: "WEB_REMIX",
            clientVersion: "1.20250101.01.00",
            hl: "zh-CN",
            gl: "HK",
          },
        },
        query,
      }),
    });
    if (!res.ok) return "";
    const json = await res.json();
    const cands = collectYtmCandidates(json);
    if (!cands.length) return "";

    let best = null;
    let bestScore = -999;
    for (const c of cands) {
      const s = scoreCandidate(c, title, artists, durationMs);
      if (s > bestScore) {
        bestScore = s;
        best = c;
      }
    }
    if (!best || bestScore < 20) return "";
    logDebug(`ytm matched videoId=${best.videoId} score=${bestScore} title="${best.title}"`);
    return best.videoId;
  } catch {
    return "";
  }
}

function getYtmCookie() {
  const fromSetting = typeof host !== "undefined" && typeof host.setting === "function"
    ? String(host.setting("ytmCookie") || "").trim()
    : "";
  if (fromSetting) return fromSetting;
  const fromStorage = typeof host !== "undefined" && host.storage?.get
    ? String(host.storage.get("ytmCookie") || "").trim()
    : "";
  return fromStorage;
}

export function hasYtmCookie() {
  return Boolean(getYtmCookie());
}

function toNetscapeCookies(cookieHeader) {
  const raw = String(cookieHeader || "").trim().replace(/^cookie:\s*/i, "");
  if (!raw) return "";
  if (raw.startsWith("# Netscape HTTP Cookie File")) return raw;
  const lines = ["# Netscape HTTP Cookie File"];
  const exp = Math.floor(Date.now() / 1000) + 365 * 24 * 3600;
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const name = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!name) continue;
    const secure = name.startsWith("__Secure-") || name.startsWith("__Host-") ? "TRUE" : "FALSE";
    lines.push(`.youtube.com\tTRUE\t/\t${secure}\t${exp}\t${name}\t${val}`);
  }
  return lines.length > 1 ? lines.join("\n") + "\n" : "";
}

function writeYtmCookieFile() {
  const cookie = getYtmCookie();
  if (!cookie || !host.files?.write || !host.dataDir) return "";
  const netscape = toNetscapeCookies(cookie);
  if (!netscape) return "";
  try {
    host.files.write("ytm_cookies.txt", netscape);
    const sep = host.platform === "windows" ? "\\" : "/";
    return `${host.dataDir}${sep}files${sep}ytm_cookies.txt`;
  } catch {
    return "";
  }
}

const MACOS_SAFARI_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.3 Safari/605.1.15";
const GOOGLE_YTM_SIGNIN_URL =
  "https://accounts.google.com/ServiceLogin?service=youtube&uilel=3&passive=true&continue=https%3A%2F%2Fwww.youtube.com%2Fsignin%3Faction_handle_signin%3Dtrue%26app%3Ddesktop%26next%3Dhttps%253A%252F%252Fmusic.youtube.com%252F";

export async function signInYouTubeMusic() {
  if (typeof host === "undefined" || typeof host.webSignIn !== "function") {
    throw new Error("当前版本不支持弹窗登录，请在插件设置中粘贴 YouTube Music Cookie");
  }
  logDebug("ytm webSignIn opening...");
  try {
    const res = await host.webSignIn({
      url: GOOGLE_YTM_SIGNIN_URL,
      cookiesOf: "https://music.youtube.com/",
      until: ["SAPISID", "SID"],
      userAgent: MACOS_SAFARI_UA,
    });
    const cookie = String(res?.cookie || "").trim();
    if (!cookie) throw new Error("未获取到 YouTube Music 登录信息");
    host.storage?.set?.("ytmCookie", cookie);
    writeYtmCookieFile();
    streamCache.clear();
    logDebug("ytm webSignIn succeeded");
    try {
      host.ui?.toast?.("YouTube Music 登录成功（仅用于获取音源）");
    } catch {}
    return true;
  } catch (e) {
    const msg = e?.message || String(e);
    logDebug(`ytm webSignIn failed: ${msg}`);
    try {
      host.ui?.toast?.(`YouTube Music 登录未完成：${msg.slice(0, 60)}`);
    } catch {}
    throw e;
  }
}

export function signOutYouTubeMusic() {
  host.storage?.remove?.("ytmCookie");
  try { host.files?.remove?.("ytm_cookies.txt"); } catch {}
  streamCache.clear();
  logDebug("ytm signed out");
  try {
    host.ui?.toast?.("已退出 YouTube Music 音源登录");
  } catch {}
}

async function resolveYouTubeViaYtDlp(query, title, artists, durationMs, quality) {
  const format = quality === "standard"
    ? "bestaudio[abr<=135][ext=m4a]/bestaudio[abr<=135]/bestaudio"
    : "bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio";

  const ytmVideoId = await searchYouTubeMusicVideoId(query, title, artists, durationMs);
  const target = ytmVideoId
    ? `https://music.youtube.com/watch?v=${ytmVideoId}`
    : `ytsearch1:${query} audio`;

  const cookieFile = writeYtmCookieFile();
  const browser = !cookieFile && typeof host !== "undefined" && typeof host.setting === "function"
    ? String(host.setting("cookiesFromBrowser") || "").trim()
    : "";
  const hasAuth = Boolean(cookieFile || browser);

  const args = [
    "--no-playlist",
    "--no-warnings",
    ...(hasAuth
      ? ["--js-runtimes", "deno:/opt/homebrew/bin/deno"]
      : ["--no-js-runtimes"]),
    "-f", format,
    "--print", "%(url)s",
    "--print", "%(ext)s",
    "--print", "%(acodec)s",
    "--print", "%(abr)s",
    "--print", "%(http_headers)j",
  ];

  if (cookieFile) {
    args.push("--cookies", cookieFile);
  } else if (browser) {
    args.push("--cookies-from-browser", browser);
  }

  args.push(target);
  logDebug(`spawn yt-dlp provider=ytmusic auth=${cookieFile ? "cookie" : browser || "none"} target="${target}" query="${query}"`);

  let proc;
  try {
    proc = host.spawn("yt-dlp", args);
  } catch (e) {
    const err = new Error(e?.message || String(e));
    err.processBlocked = true;
    logDebug(`spawn blocked: ${err.message}`);
    throw err;
  }

  const lines = [];
  let line;
  while ((line = await proc.readLine()) !== null) {
    const trimmed = String(line).trim();
    if (trimmed) {
      lines.push(trimmed);
      if (lines.length >= 5) {
        try { proc.kill?.(); } catch {}
        break;
      }
    }
  }
  const code = await proc.wait();
  const stderr = proc.errorOutput?.() || "";

  const url = lines[0] || "";
  if (!/^https?:\/\//i.test(url)) {
    const msg = code !== 0
      ? `youtube yt-dlp exit=${code} stderr=${stderr.trim().slice(0, 200)}`
      : `youtube invalid url: ${url.slice(0, 80)}`;
    logDebug(msg);
    throw new Error(msg);
  }

  const ext = lines[1] || "m4a";
  const acodec = lines[2] || "";
  const abrRaw = Number(lines[3]);
  let headers;
  if (lines[4] && lines[4].startsWith("{")) {
    try {
      headers = JSON.parse(lines[4]);
    } catch {
      headers = undefined;
    }
  }

  logDebug(`ok provider=youtube ext=${ext} abr=${abrRaw || 0} url=${url.slice(0, 60)}`);

  return {
    url,
    type: mapAudioType(ext, acodec),
    quality: quality || "high",
    bitRate: Number.isFinite(abrRaw) && abrRaw > 0 ? Math.round(abrRaw * 1000) : 128000,
    headers,
    _provider: "youtube",
  };
}

export async function resolveFallbackStream({ songId, title, artists, durationMs = 0, quality = "high" }) {
  const providers = getProviderOrder();
  if (!providers.length) return null;

  const query = cleanQuery(title, artists);
  if (!query) return null;

  const cacheKey = `${songId}:${providers.join(",")}:${quality}`;
  const cached = getCached(cacheKey);
  if (cached) {
    logDebug(`cache hit songId=${songId}`);
    return cached;
  }

  let blockedErr = null;
  const errors = [];
  for (const provider of providers) {
    try {
      const resolved = provider === "bilibili"
        ? await resolveBilibiliDirect(query, quality)
        : await resolveYouTubeViaYtDlp(query, title, artists, durationMs, quality);
      const { _provider, ...streamResult } = resolved;
      setCached(cacheKey, streamResult);
      const label = _provider === "youtube" ? "YouTube" : "Bilibili";
      try {
        host.ui?.toast?.(`网易云不可播，已自动切换至 ${label} 音源`);
      } catch {
        // Ignore toast errors.
      }
      return streamResult;
    } catch (e) {
      if (e?.processBlocked) {
        blockedErr = e;
        continue;
      }
      errors.push(e?.message || String(e));
    }
  }

  if (blockedErr && !errors.length) {
    const err = new Error("请在「设置 → 插件 → 网易云音乐 (YouTube/B站补源) → ⋯」中开启「允许运行本机程序」以启用 YouTube 补源");
    err.code = "unavailable";
    throw err;
  }

  logDebug(`all fallback providers failed for "${query}": ${errors.join(" | ")}`);
  return null;
}
