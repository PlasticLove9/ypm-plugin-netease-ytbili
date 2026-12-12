// Automatic YouTube / Bilibili audio stream fallback via local yt-dlp (pure streaming, no local downloads).

const CACHE_MAX = 40;
const streamCache = new Map();
const logLines = [];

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
  if (mode === "youtube") return ["youtube"];
  if (mode === "bilibili") return ["bilibili"];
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

async function resolveWithProvider(provider, query, quality) {
  const isYT = provider === "youtube";
  const format = isYT
    ? (quality === "standard"
        ? "bestaudio[abr<=135][ext=m4a]/bestaudio[abr<=135]/bestaudio"
        : "bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio")
    : "bestaudio[ext=m4a]/bestaudio/best";

  const target = isYT ? `ytsearch1:${query} audio` : `bilisearch1:${query}`;
  const args = [
    "--no-playlist",
    "--no-warnings",
    ...(isYT ? ["--no-js-runtimes"] : []),
    "-f", format,
    "--print", "%(url)s",
    "--print", "%(ext)s",
    "--print", "%(acodec)s",
    "--print", "%(abr)s",
    "--print", "%(http_headers)j",
  ];

  if (isYT && typeof host !== "undefined" && typeof host.setting === "function") {
    const browser = String(host.setting("cookiesFromBrowser") || "").trim();
    if (browser) args.push("--cookies-from-browser", browser);
  }

  args.push(target);

  logDebug(`spawn yt-dlp provider=${provider} query="${query}"`);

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
    if (trimmed) lines.push(trimmed);
  }
  const code = await proc.wait();
  const stderr = proc.errorOutput?.() || "";

  if (code !== 0) {
    const msg = `${provider} yt-dlp exit=${code} stderr=${stderr.trim().slice(0, 200)}`;
    logDebug(msg);
    throw new Error(msg);
  }

  const url = lines[0] || "";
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

  if (!/^https?:\/\//i.test(url)) {
    const msg = `${provider} invalid url: ${url.slice(0, 80)}`;
    logDebug(msg);
    throw new Error(msg);
  }

  logDebug(`ok provider=${provider} ext=${ext} abr=${abrRaw || 0} url=${url.slice(0, 60)}`);

  return {
    url,
    type: mapAudioType(ext, acodec),
    quality: quality || "high",
    bitRate: Number.isFinite(abrRaw) && abrRaw > 0 ? Math.round(abrRaw * 1000) : 128000,
    headers,
    _provider: provider,
  };
}

export async function resolveFallbackStream({ songId, title, artists, quality = "high" }) {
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
      const resolved = await resolveWithProvider(provider, query, quality);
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
        break;
      }
      errors.push(e?.message || String(e));
    }
  }

  if (blockedErr) {
    const err = new Error("请在「设置 → 插件 → 网易云音乐 (YouTube/B站补源) → ⋯」中开启「允许运行本机程序」以启用自动补源");
    err.code = "unavailable";
    throw err;
  }

  logDebug(`all fallback providers failed for "${query}": ${errors.join(" | ")}`);
  return null;
}
