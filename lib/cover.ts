import fs from "node:fs";
import path from "node:path";

import { categoryName } from "@/lib/categories";
import { dataDir } from "@/lib/paths";
import { coverMoment, frameFor } from "@/lib/scene-brief";
import type { Kind } from "@/lib/types";

export type CoverInput = {
  id: number;
  title: string;
  summary: string;
  category: string;
  kind: Kind;
  grade: string;
  content?: string;
};

const PALETTE: Record<string, [string, string, string]> = {
  suspense: ["#120f1f", "#4a3a7a", "#f0e0b8"],
  history: ["#24110c", "#9a452c", "#f2d4a8"],
  disaster: ["#0f151c", "#3f5a74", "#d5e4f0"],
  transmigration: ["#24101f", "#8f3f6c", "#f4cfe0"],
  romance: ["#241118", "#b04a5a", "#f7d4d0"],
  scifi: ["#06161c", "#15707a", "#d2f2f0"],
  urban: ["#1f160c", "#b87820", "#f4dfb0"],
  wuxia: ["#0b1f16", "#1f7a52", "#d2eee2"],
};

function hash(text: string) {
  let value = 0;
  for (const char of text) value = (value * 33 + char.codePointAt(0)!) >>> 0;
  return value;
}

function xml(text: string) {
  return text.replace(/[&<>"']/g, (char) => {
    if (char === "&") return "&amp;";
    if (char === "<") return "&lt;";
    if (char === ">") return "&gt;";
    if (char === '"') return "&quot;";
    return "&apos;";
  });
}

function scene(text: string, deep: string, mid: string, paper: string, seed: number) {
  const parts: string[] = [];
  if (/雪|冬/.test(text)) {
    parts.push(
      Array.from({ length: 34 }, (_, index) => {
        const x = (seed + index * 47) % 600;
        const y = (seed + index * 83) % 620;
        return `<circle cx="${x}" cy="${y}" r="${index % 3 === 0 ? 2.4 : 1.2}" fill="#fff" opacity="0.78"/>`;
      }).join(""),
    );
  }
  if (/雨|夜|末班|凌晨/.test(text)) {
    parts.push(
      Array.from({ length: 22 }, (_, index) => {
        const x = 16 + ((seed + index * 34) % 560);
        const y = 24 + ((seed + index * 29) % 460);
        return `<line x1="${x}" y1="${y}" x2="${x - 12}" y2="${y + 34}" stroke="#d7e4ff" stroke-width="1.5" opacity="0.42"/>`;
      }).join(""),
    );
  }
  if (/楼|电梯|城|都市|避难|药房|写字楼/.test(text)) {
    parts.push(
      `<g fill="${deep}" opacity="0.62">
        <rect x="54" y="260" width="74" height="300"/>
        <rect x="148" y="180" width="96" height="380"/>
        <rect x="268" y="230" width="58" height="330"/>
        <rect x="360" y="140" width="128" height="420"/>
        <rect x="508" y="280" width="62" height="280"/>
      </g>
      <g fill="${paper}" opacity="0.88">
        <rect x="172" y="214" width="14" height="18"/><rect x="206" y="254" width="14" height="18"/>
        <rect x="172" y="316" width="14" height="18"/><rect x="388" y="188" width="16" height="22"/>
        <rect x="430" y="248" width="16" height="22"/><rect x="388" y="332" width="16" height="22"/>
        <rect x="430" y="392" width="16" height="22"/>
      </g>`,
    );
  }
  if (/车|轨|站|地铁/.test(text)) {
    parts.push(
      `<g fill="none" stroke="${deep}" stroke-width="9" opacity="0.72">
        <path d="M20 560 C180 490 290 540 580 460"/>
        <path d="M20 596 C210 526 330 576 580 496"/>
      </g>
      <rect x="236" y="430" width="168" height="78" rx="10" fill="${deep}" opacity="0.86"/>
      <rect x="250" y="444" width="46" height="28" rx="3" fill="${paper}" opacity="0.55"/>
      <rect x="306" y="444" width="46" height="28" rx="3" fill="${paper}" opacity="0.55"/>
      <circle cx="276" cy="514" r="13" fill="#120c08"/><circle cx="364" cy="514" r="13" fill="#120c08"/>`,
    );
  }
  if (/剑|刀|江湖|武|剑谱/.test(text)) {
    parts.push(
      `<g transform="translate(410 150) rotate(16)" fill="${deep}">
        <rect x="0" y="0" width="18" height="280" rx="2"/>
        <rect x="-22" y="276" width="62" height="12"/>
        <rect x="5" y="288" width="8" height="52"/>
      </g>
      <path d="M90 540 Q180 470 270 540 T450 540" fill="none" stroke="${mid}" stroke-width="3" opacity="0.45"/>`,
    );
  }
  if (/灯|烛|火|钥匙/.test(text)) {
    parts.push(
      `<g transform="translate(96 340)">
        <rect x="18" y="48" width="10" height="140" fill="${deep}"/>
        <ellipse cx="23" cy="30" rx="18" ry="26" fill="#f0b429"/>
        <ellipse cx="23" cy="32" rx="8" ry="14" fill="#fff6d8"/>
      </g>
      <path d="M40 620 H560" stroke="${paper}" stroke-width="2" opacity="0.25"/>`,
    );
  }
  if (/海|船|浪|深空|舱/.test(text)) {
    parts.push(
      `<ellipse cx="470" cy="160" rx="70" ry="28" fill="${paper}" opacity="0.18"/>
       <path d="M0 510 Q90 470 180 510 T360 510 T540 510 T720 510 V640 H0 Z" fill="${deep}" opacity="0.38"/>
       <path d="M0 560 Q100 520 200 560 T400 560 T600 560 V660 H0 Z" fill="${deep}" opacity="0.55"/>`,
    );
  }
  if (/宫|王|朝|状元|呈词|钦差|轿/.test(text)) {
    parts.push(
      `<path d="M70 420 L300 280 L530 420 V470 H70 Z" fill="${deep}" opacity="0.78"/>
       <rect x="140" y="470" width="320" height="110" fill="${deep}" opacity="0.58"/>
       <rect x="250" y="500" width="100" height="80" fill="${mid}" opacity="0.5"/>`,
    );
  }
  if (/药|雨|封城|广播/.test(text) && !/楼|电梯|城/.test(text)) {
    parts.push(
      `<path d="M0 420 Q150 360 300 430 T600 400 V640 H0 Z" fill="${deep}" opacity="0.35"/>
       <rect x="250" y="360" width="100" height="160" rx="8" fill="${deep}" opacity="0.7"/>
       <rect x="270" y="390" width="60" height="20" fill="${paper}" opacity="0.5"/>`,
    );
  }
  if (parts.length === 0) {
    parts.push(
      `<path d="M30 540 L130 390 L230 540 Z" fill="${deep}" opacity="0.42"/>
       <path d="M180 560 L320 320 L470 560 Z" fill="${deep}" opacity="0.58"/>
       <path d="M400 520 L510 380 L590 520 Z" fill="${deep}" opacity="0.4"/>`,
    );
  }
  return parts.join("");
}

export function renderCoverSvg(input: Omit<CoverInput, "id">) {
  const [deep, mid, paper] = PALETTE[input.category] ?? PALETTE.urban;
  const text = `${input.title} ${input.summary} ${input.content?.slice(0, 200) ?? ""}`;
  const seed = hash(input.title);
  const moonX = 70 + (seed % 430);
  const hook = input.summary.replace(/\s+/g, " ").slice(0, 40);
  const kind = input.kind === "script" ? "短剧" : "小说";
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="600" height="840" viewBox="0 0 600 840">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0" stop-color="${mid}"/>
      <stop offset="0.55" stop-color="${deep}"/>
      <stop offset="1" stop-color="#050308"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="28%" r="45%">
      <stop offset="0" stop-color="${paper}" stop-opacity="0.22"/>
      <stop offset="1" stop-color="${paper}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="600" height="840" fill="url(#sky)"/>
  <rect width="600" height="840" fill="url(#glow)"/>
  <circle cx="${moonX}" cy="118" r="46" fill="${paper}" opacity="0.92"/>
  <circle cx="${moonX + 18}" cy="108" r="38" fill="${mid}" opacity="0.95"/>
  ${scene(text, deep, mid, paper, seed)}
  <ellipse cx="300" cy="780" rx="260" ry="34" fill="#000" opacity="0.32"/>
  <g transform="translate(286 560)" fill="#100c08">
    <circle cx="20" cy="0" r="17"/>
    <path d="M2 24 h36 l10 92 h-16 l-8 -46 l-10 46 h-16 z"/>
  </g>
  <title>${xml(input.title)}</title>
  <desc>${xml(kind)} ${xml(categoryName(input.category))} ${xml(hook)}</desc>
</svg>`;
}

function coverDir() {
  return path.join(dataDir(), "covers");
}

export function coverPaths(id: number) {
  const dir = coverDir();
  return {
    dir,
    png: path.join(dir, `${id}.png`),
    jpg: path.join(dir, `${id}.jpg`),
    webp: path.join(dir, `${id}.webp`),
    svg: path.join(dir, `${id}.svg`),
  };
}

const COVER_FRAMES = [
  "Wide shot: the story's location fills the frame, and the leads stand inside that place.",
  "The story's key object is large in the foreground; the leads and the place sit behind it.",
  "Full-length view of the leads wearing the clothes named in the story, in that exact place.",
  "Seen from a doorway or a street, so the architecture and weather stay visible.",
];

/** 从简介 + 正文抽出这一篇自己的地点、衣着和事件。不要书名水印，也不要用同一套床帐构图。 */
export function promptFor(input: CoverInput) {
  const premise = (input.summary || input.title).replace(/\s+/g, " ").trim().slice(0, 180);
  const moment = coverMoment(input.content || "") || premise;
  const form = input.kind === "novel" ? "painted novel cover" : "cinematic drama poster";
  return [
    `Vertical ${form}. Adults only, every person clearly over 21. No minors. No text, no letters, no watermark, no logo, no title.`,
    "Design the image from this plot. Place, weather, costume, and objects must be the ones named below.",
    "Do not use a generic candlelit bed, a default couple, or a pose that would fit any other book.",
    `Composition: ${frameFor(input.title, COVER_FRAMES)}`,
    `Genre: ${categoryName(input.category)}.`,
    `Premise: ${premise}`,
    `The moment to draw: ${moment}`,
  ].join("\n");
}

/** 用下标读取，避免 Next 在构建时把密钥写死成空字符串。 */
function runtimeEnv(name: string) {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

function muapiKey() {
  return runtimeEnv("MUAPI_API_KEY");
}

/** 是否已配置 AI 出图（上传后自动生成封面依赖此项）。 */
export function hasAiCoverConfig() {
  if (muapiKey()) return true;
  const { apiKey, model } = imageConfig();
  return Boolean(apiKey && model);
}

export function imageConfig() {
  const apiKey = runtimeEnv("AI_IMAGE_API_KEY") || runtimeEnv("AI_API_KEY");
  const providerHint = runtimeEnv("AI_IMAGE_PROVIDER").toLowerCase();
  const chatModel = runtimeEnv("AI_MODEL");
  const base = (runtimeEnv("AI_IMAGE_BASE_URL") || runtimeEnv("AI_BASE_URL")).replace(/\/$/, "");
  const size = runtimeEnv("AI_IMAGE_SIZE");
  let model = runtimeEnv("AI_IMAGE_MODEL");
  const useGemini =
    providerHint === "gemini" ||
    providerHint === "google" ||
    /^gemini/i.test(model) ||
    /^gemini/i.test(chatModel) ||
    /generativelanguage\.googleapis\.com/i.test(base);
  // 只配了 Gemini 审稿 key、没写 IMAGE_MODEL 时，默认用 Nano Banana 出图
  if (!model && apiKey && useGemini) model = "gemini-nano-banana-2.1";
  return {
    model,
    apiKey,
    base: base || (useGemini ? "https://generativelanguage.googleapis.com/v1beta" : "https://api.siliconflow.cn/v1"),
    size: size || (useGemini ? "2:3" : "768x1024"),
    useGemini,
  };
}

async function downloadImageBytes(url: string) {
  const file = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!file.ok) return undefined;
  const bytes = Buffer.from(await file.arrayBuffer());
  return bytes.length >= 32 ? bytes : undefined;
}

type ImageApiPayload = {
  data?: { b64_json?: string; url?: string }[];
  images?: { b64_json?: string; url?: string }[];
};

type GeminiPart = {
  text?: string;
  inlineData?: { mimeType?: string; data?: string };
  inline_data?: { mime_type?: string; data?: string };
};

let lastCoverError = "";
let geminiLocationBlocked = false;

export function getLastCoverError() {
  return lastCoverError;
}

function setCoverError(message: string) {
  lastCoverError = message.slice(0, 280);
}

function summarizeApiError(status: number, text: string) {
  try {
    const data = JSON.parse(text) as { error?: { message?: string; status?: string } };
    const msg = data.error?.message || data.error?.status || text;
    return `HTTP ${status}: ${String(msg).slice(0, 220)}`;
  } catch {
    return `HTTP ${status}: ${text.slice(0, 220)}`;
  }
}

/** Google Gemini / Nano Banana 原生出图。 */
/** 服务器所在地区被 Google 拒绝时，可把 GEMINI_API_BASE 指到日本/美国的中转。 */
export function geminiApiBase() {
  const custom = runtimeEnv("GEMINI_API_BASE");
  if (custom) return custom.replace(/\/$/, "");
  return "https://generativelanguage.googleapis.com/v1beta";
}

async function requestGeminiImage(apiKey: string, model: string, prompt: string, aspectRatio: string) {
  const endpoint = `${geminiApiBase()}/models/${encodeURIComponent(model)}:generateContent`;
  const bodies: Record<string, unknown>[] = [
    {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        responseModalities: ["IMAGE"],
        imageConfig: { aspectRatio },
      },
    },
    {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        responseModalities: ["TEXT", "IMAGE"],
        imageConfig: { aspectRatio },
      },
    },
    {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
    },
  ];
  let lastError = "";
  for (const body of bodies) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(90000),
    });
    const raw = await response.text();
    if (!response.ok) {
      lastError = summarizeApiError(response.status, raw);
      if (/location is not supported/i.test(lastError)) {
        geminiLocationBlocked = true;
        break;
      }
      continue;
    }
    let payload: {
      candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[];
      promptFeedback?: { blockReason?: string };
    };
    try {
      payload = JSON.parse(raw);
    } catch {
      lastError = "返回不是合法 JSON";
      continue;
    }
    const parts = payload.candidates?.[0]?.content?.parts || [];
    for (const part of parts) {
      const inline = part.inlineData || part.inline_data;
      const data = inline?.data;
      if (!data) continue;
      const bytes = Buffer.from(data, "base64");
      if (bytes.length >= 32) return bytes;
    }
    const block = payload.promptFeedback?.blockReason || payload.candidates?.[0]?.finishReason;
    lastError = block ? `未返回图片（${block}）` : "接口成功但未返回图片数据";
  }
  setCoverError(lastError || "未返回图片");
  return undefined;
}

async function requestOpenAiStyleImage(base: string, apiKey: string, model: string, prompt: string, size: string) {
  const bodies: Record<string, unknown>[] = [
    { model, prompt, image_size: size, num_inference_steps: 20 },
    { model, prompt, size, n: 1 },
  ];
  let lastError = "";
  for (const body of bodies) {
    const response = await fetch(`${base}/images/generations`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45000),
    });
    if (!response.ok) {
      lastError = summarizeApiError(response.status, await response.text());
      continue;
    }
    const payload = (await response.json()) as ImageApiPayload;
    const first = payload.data?.[0] || payload.images?.[0];
    if (!first) continue;
    if (first.b64_json) {
      const bytes = Buffer.from(first.b64_json, "base64");
      if (bytes.length >= 32) return bytes;
    }
    if (first.url) {
      const bytes = await downloadImageBytes(first.url);
      if (bytes) return bytes;
    }
  }
  if (lastError) setCoverError(lastError);
  return undefined;
}

function muapiImageUrl(value: unknown): string {
  if (typeof value === "string" && /^https?:\/\//.test(value)) return value;
  if (value && typeof value === "object" && "url" in value && typeof value.url === "string") return value.url;
  return "";
}

async function requestMuapiImage(prompt: string) {
  const apiKey = muapiKey();
  const model = runtimeEnv("MUAPI_IMAGE_MODEL") || "flux-dev-image";
  const base = (runtimeEnv("MUAPI_API_BASE") || "https://api.muapi.ai/api/v1").replace(/\/$/, "");
  const headers = { "x-api-key": apiKey, "content-type": "application/json" };
  const response = await fetch(`${base}/${model}`, {
    method: "POST",
    headers,
    body: JSON.stringify({ prompt, width: 768, height: 1024 }),
    signal: AbortSignal.timeout(30000),
  });
  const raw = await response.text();
  if (!response.ok) {
    setCoverError(summarizeApiError(response.status, raw));
    return undefined;
  }
  let payload: { request_id?: string; status?: string; outputs?: unknown; output?: unknown; error?: string };
  try {
    payload = JSON.parse(raw);
  } catch {
    setCoverError("MuAPI 返回不是合法 JSON");
    return undefined;
  }
  const immediate = muapiImageUrl(Array.isArray(payload.outputs) ? payload.outputs[0] : payload.output);
  if (immediate) return downloadImageBytes(immediate);
  const requestId = payload.request_id;
  if (!requestId) {
    setCoverError(payload.error || "MuAPI 没有返回任务编号");
    return undefined;
  }
  for (let attempt = 0; attempt < 40; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const result = await fetch(`${base}/predictions/${requestId}/result`, {
      headers: { "x-api-key": apiKey },
      signal: AbortSignal.timeout(20000),
    });
    const body = await result.text();
    if (!result.ok) {
      setCoverError(summarizeApiError(result.status, body));
      return undefined;
    }
    let json: { status?: string; outputs?: unknown[]; output?: unknown; error?: string };
    try {
      json = JSON.parse(body);
    } catch {
      setCoverError("MuAPI 结果不是合法 JSON");
      return undefined;
    }
    if (json.status === "failed" || json.status === "cancelled") {
      setCoverError(json.error || `MuAPI ${json.status}`);
      return undefined;
    }
    if (json.status === "completed") {
      const url = muapiImageUrl(Array.isArray(json.outputs) ? json.outputs[0] : json.output);
      if (!url) {
        setCoverError("MuAPI 完成了但没有图片地址");
        return undefined;
      }
      const bytes = await downloadImageBytes(url);
      if (!bytes) setCoverError("MuAPI 图片下载失败");
      return bytes;
    }
  }
  setCoverError("MuAPI 出图超时");
  return undefined;
}

/** 按提示出一张图，供封面和正文插图共用。未配置或接口拒绝时返回空。 */
export async function generateSceneImage(prompt: string, aspectRatio = "3:4") {
  lastCoverError = "";
  if (muapiKey()) {
    try {
      const bytes = await requestMuapiImage(prompt);
      if (!bytes && !lastCoverError) setCoverError("MuAPI 未返回图片");
      return bytes;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setCoverError(message);
      return undefined;
    }
  }
  const { model, apiKey, base, size, useGemini } = imageConfig();
  if (!apiKey || !model) {
    setCoverError("缺少 AI_IMAGE_MODEL 或 API Key");
    return undefined;
  }
  if (useGemini && geminiLocationBlocked) {
    setCoverError("HTTP 400: User location is not supported for the API use.");
    return undefined;
  }
  try {
    const bytes = useGemini
      ? await requestGeminiImage(apiKey, model, prompt, aspectRatio || size)
      : await requestOpenAiStyleImage(base, apiKey, model, prompt, size);
    if (!bytes) {
      if (!lastCoverError) setCoverError("出图接口未返回图片");
      return undefined;
    }
    return bytes;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setCoverError(message);
    return undefined;
  }
}

async function tryImage(input: CoverInput) {
  if (hasManualCover(input.id)) return false;
  lastCoverError = "";
  if (!hasAiCoverConfig()) {
    setCoverError("缺少 MUAPI_API_KEY，或 AI_IMAGE_MODEL 与 API Key");
    console.warn("[cover] skip AI image: no MuAPI or AI image config", { id: input.id });
    return false;
  }
  const { size, useGemini } = imageConfig();
  try {
    const bytes = await generateSceneImage(promptFor(input), muapiKey() ? "3:4" : useGemini ? size : "3:4");
    if (!bytes) {
      if (!lastCoverError) setCoverError("出图接口未返回图片");
      console.warn("[cover] AI image empty response", { id: input.id, muapi: Boolean(muapiKey()), useGemini, error: lastCoverError });
      return false;
    }
    const { dir, png, jpg, webp, svg } = coverPaths(input.id);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(png, bytes);
    fs.rmSync(jpg, { force: true });
    fs.rmSync(webp, { force: true });
    fs.rmSync(svg, { force: true });
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setCoverError(message);
    console.error("[cover] AI image failed", input.id, message);
    return false;
  }
}

export function ensureSvgCover(input: CoverInput, force = false) {
  const { dir, png, jpg, webp, svg } = coverPaths(input.id);
  if (!force && (fs.existsSync(png) || fs.existsSync(jpg) || fs.existsSync(webp) || fs.existsSync(svg))) {
    return;
  }
  fs.mkdirSync(dir, { recursive: true });
  if (force) {
    fs.rmSync(png, { force: true });
    fs.rmSync(jpg, { force: true });
    fs.rmSync(webp, { force: true });
  }
  fs.writeFileSync(svg, renderCoverSvg(input));
}

/** 先落 SVG 模板，再尽力换成 AI 图；上传路径应先调 ensureSvgCover 再后台 upgrade。 */
export async function createReviewCover(input: CoverInput) {
  ensureSvgCover(input, true);
  await tryImage(input);
}

/** 仅尝试 AI 出图升级（已有 SVG 时用）。 */
export async function upgradeCoverWithAi(input: CoverInput) {
  return tryImage(input);
}

/** 强制用 AI 重出封面；失败时保留/回退 SVG 模板。 */
export async function regenerateCoverWithAi(input: CoverInput) {
  clearManualCover(input.id);
  if (!hasAiCoverConfig()) {
    ensureSvgCover(input, true);
    return { ok: false as const, error: "未配置 AI 出图（需要 AI_IMAGE_MODEL 与 API Key）" };
  }
  ensureSvgCover(input, true);
  const ok = await tryImage(input);
  if (!ok) {
    const detail = getLastCoverError();
    return {
      ok: false as const,
      error: detail ? `AI 出图失败：${detail}` : "AI 出图失败，请稍后重试或检查出图配置",
    };
  }
  return { ok: true as const };
}

export function readCover(id: number) {
  const { png, jpg, webp, svg } = coverPaths(id);
  if (fs.existsSync(png)) return { body: fs.readFileSync(png), type: "image/png" };
  if (fs.existsSync(jpg)) return { body: fs.readFileSync(jpg), type: "image/jpeg" };
  if (fs.existsSync(webp)) return { body: fs.readFileSync(webp), type: "image/webp" };
  if (fs.existsSync(svg)) return { body: fs.readFileSync(svg), type: "image/svg+xml" };
  return undefined;
}

function manualCoverPath(id: number) {
  return path.join(coverDir(), `${id}.manual`);
}

export function hasManualCover(id: number) {
  return fs.existsSync(manualCoverPath(id));
}

export function clearManualCover(id: number) {
  fs.rmSync(manualCoverPath(id), { force: true });
}

/** 封面文件修改时间，用来打破浏览器缓存。 */
export function coverRevision(id: number) {
  const { png, jpg, webp, svg } = coverPaths(id);
  for (const file of [png, jpg, webp, svg]) {
    if (!fs.existsSync(file)) continue;
    return Math.floor(fs.statSync(file).mtimeMs);
  }
  return 0;
}

export function coverSrc(id: number) {
  const revision = coverRevision(id);
  return revision ? `/covers/${id}?v=${revision}` : `/covers/${id}`;
}

export function removeCoverFiles(id: number) {
  const { png, jpg, webp, svg } = coverPaths(id);
  fs.rmSync(png, { force: true });
  fs.rmSync(jpg, { force: true });
  fs.rmSync(webp, { force: true });
  fs.rmSync(svg, { force: true });
  clearManualCover(id);
}

function sniffCoverExt(bytes: Buffer, mime: string): "png" | "jpg" | "webp" | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (
    bytes.length >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }
  const type = mime.toLowerCase();
  if (type === "image/png" || type === "image/x-png") return "png";
  if (type === "image/jpeg" || type === "image/jpg") return "jpg";
  if (type === "image/webp") return "webp";
  return null;
}

const COVER_UPLOAD_MAX = 4 * 1024 * 1024;

/** 管理员上传自定义封面（png / jpeg / webp）。上传后不再被自动出图覆盖。 */
export function saveUploadedCover(id: number, bytes: Buffer, mime: string) {
  if (!Number.isInteger(id) || id <= 0) throw new Error("作品无效");
  if (bytes.length === 0) throw new Error("图片是空的");
  if (bytes.length > COVER_UPLOAD_MAX) throw new Error("封面请控制在 4MB 以内，建议 900×1200");

  const ext = sniffCoverExt(bytes, mime);
  if (!ext) throw new Error("封面仅支持 PNG / JPG / WEBP，建议 900×1200");

  const paths = coverPaths(id);
  fs.mkdirSync(paths.dir, { recursive: true });
  removeCoverFiles(id);
  const target = ext === "png" ? paths.png : ext === "jpg" ? paths.jpg : paths.webp;
  fs.writeFileSync(target, bytes);
  fs.writeFileSync(manualCoverPath(id), new Date().toISOString());
  return { type: ext === "png" ? "image/png" : ext === "jpg" ? "image/jpeg" : "image/webp" };
}
