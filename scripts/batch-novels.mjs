#!/usr/bin/env node
/**
 * 批量写成人向小说。不在本地出图。
 *
 * 人物必须写明 21 岁以上。集数在 30～80 之间由脚本随机。
 * 题材由模型自己选，历史、现代、武侠、悬疑都可以。
 * 香艳集要写清酒、衣、眼神、半推半就，以及正面相拥、身后、坐怀里、侧身四种进入。
 *
 * 用法：
 *   npm run novels:batch
 *
 * 写正文需要 AI_API_KEY（AI_BASE_URL / AI_MODEL 可选）。
 * 写完默认上传到 https://dahuangshu.vip ，进入待审。封面和插图在服务端审核时生成。
 * 成品在 content/generated/<slug>/ 。
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const serverEnv = process.env.ENV_FILE || "/etc/dahuangshu.env";
loadEnv(path.join(root, ".env.local"));
loadEnv(path.join(root, ".env"));
const serverEnvState = loadEnv(serverEnv);

const positions = [
  { key: "front", label: "正面相拥进入" },
  { key: "behind", label: "从身后进入" },
  { key: "lap", label: "女子坐在他怀里进入" },
  { key: "side", label: "侧身面对面进入" },
];

const args = parseArgs(process.argv.slice(2));
const episodes = randomInt(30, 80);
const shouldUpload = args["no-upload"] !== true;
const chatKey = process.env.AI_API_KEY?.trim() || "";

if (!chatKey) {
  console.error("缺少 AI_API_KEY。写正文需要对话模型密钥。");
  if (serverEnvState === "unreadable") {
    console.error(`当前用户读不到 ${serverEnv}。网站服务能读到，手动执行的命令不会自动带上。`);
    console.error("在服务器上请用：sudo node scripts/batch-novels.mjs --upload");
  } else if (serverEnvState === "missing") {
    console.error(`没有读到 .env.local、.env，也没有 ${serverEnv}。`);
  }
  process.exit(1);
}

const outline = await createOutline(episodes);
assertAdults(outline);
const slug = slugify(outline.title);
const dir = makeOutputDir(slug);

console.log(`《${outline.title}》 ${outline.setting} · ${outline.woman.name}${outline.woman.age} / ${outline.man.name}${outline.man.age} · ${episodes} 集`);

const written = [];
let previousTail = "";
for (const episode of outline.episodes) {
  let body = "";
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    body = await writeEpisode(outline, episode, previousTail);
    const count = countCjk(body);
    if (count >= 1000) break;
    console.log(`  第 ${episode.n} 集只有 ${count} 字，重写（${attempt}/3）`);
    body = "";
  }
  if (countCjk(body) < 1000) {
    console.error(`第 ${episode.n} 集三次都不足 1000 字，停止。`);
    process.exit(1);
  }
  written.push({ ...episode, body });
  previousTail = body.replace(/\s+/g, "").slice(-180);
  console.log(`  第 ${episode.n} 集 · ${episode.title} · ${countCjk(body)} 字`);
}

const markdown = renderMarkdown(outline, written);
const mdFile = path.join(dir, `${slug}.md`);
fs.writeFileSync(mdFile, markdown, "utf8");
fs.writeFileSync(path.join(dir, "outline.json"), JSON.stringify(outline, null, 2), "utf8");
console.log(`正文 ${mdFile}`);

if (shouldUpload) {
  const origin = (process.env.ORIGIN || process.env.APP_ORIGIN || "https://dahuangshu.vip").replace(/\/$/, "");
  const res = await fetch(`${origin}/api/upload/md`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: markdown, kind: "novel", review: true }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    console.error(`上传失败 ${res.status} ${data.error || ""}`);
    process.exit(1);
  }
  console.log(`已提交待审 #${data.workId} ${origin}${data.url}`);
  console.log("封面和插图在服务端审核时生成。");
}

function renderMarkdown(book, chapters) {
  const head = [`# ${book.title}`, "", book.summary, ""];
  const body = chapters.flatMap((episode) => [`## 第${episode.n}集 · ${episode.title}`, "", episode.body.trim(), ""]);
  return [...head, ...body].join("\n");
}

async function createOutline(count) {
  const slots = positionSlots(count);
  const raw = await chat([
    {
      role: "system",
      content: "你是成人小说策划。只输出一个 JSON 对象，不要 Markdown。所有角色必须是 24 到 45 岁的成年人，禁止未成年人、学生、少女。",
    },
    {
      role: "user",
      content: [
        "自己选一个题材写成人情色小说大纲。历史、现代、武侠、悬疑都可以，立意要新，不要套著名故事的原班人马。",
        `共 ${count} 集。`,
        "JSON 字段：title，summary（80字内），setting（你选定的时代、地点、衣着），woman{name,age}，man{name,age}，episodes。",
        "episodes 每项：n，title，beat（这一集发生什么），sensual（布尔），position（可空）。",
        `这几集必须 sensual=true，并分别承担一个姿势：${slots.map((slot) => `第${slot.n}集=${slot.label}`).join("；")}。`,
        "其余集推进人物和关系，不要集集都是床戏。每集 beat 要能展开成 1000 字以上。",
      ].join("\n"),
    },
  ]);
  const data = extractJson(raw);
  const list = Array.isArray(data.episodes) ? data.episodes : [];
  if (list.length < count) throw new Error(`大纲只有 ${list.length} 集`);
  data.episodes = list.slice(0, count).map((episode, index) => {
    const slot = slots.find((item) => item.n === index + 1);
    return {
      n: index + 1,
      title: String(episode.title || `第${index + 1}集`).slice(0, 24),
      beat: String(episode.beat || "").slice(0, 400),
      sensual: Boolean(slot || episode.sensual),
      position: slot ? slot.label : String(episode.position || ""),
    };
  });
  data.title = String(data.title || "未命名").slice(0, 30);
  data.summary = String(data.summary || "").slice(0, 120);
  data.setting = String(data.setting || "成人小说");
  data.episodesTotal = count;
  return data;
}

async function writeEpisode(book, episode, previousTail) {
  const intimate = episode.sensual
    ? [
        "这一集是香艳场，必须写满这些层次，不能跳过，不能用隐语代替身体：",
        "1. 先写酒、衣服的层次和触感、眼神，以及半推半就，要细。",
        "2. 然后才进入交合。写清动作、姿势、喘息和出声。",
        "3. 点名身体：阴茎、阴户、阴唇、乳房、乳尖，以及含、吮。",
        `4. 这一集的进入方式是「${episode.position || "由这一集的情节决定"}」，过程要慢，写清楚谁的手在哪、身体怎么摆、进到哪里。`,
        "两个人都是愿意的成年人。不要写未成年，不要写强迫。",
      ].join("\n")
    : "这一集以情节和人物为主。可以有欲念和余温，但不要再铺一整场床戏。";
  const raw = await chat([
    {
      role: "system",
      content: "你是成人小说作者。只写这一集正文，不要写标题，不要写解说。角色都是已经写明年龄的成年人。",
    },
    {
      role: "user",
      content: [
        `书名《${book.title}》。${book.setting}`,
        `女主 ${book.woman.name}，${book.woman.age} 岁。男主 ${book.man.name}，${book.man.age} 岁。`,
        `上一集末尾：${previousTail || "这是开篇。"}`,
        `第 ${episode.n} 集 · ${episode.title}`,
        `这一集要完成：${episode.beat}`,
        intimate,
        "用简体中文写满，至少 1100 个汉字。分段。不要列表，不要小标题。",
      ].join("\n"),
    },
  ]);
  return raw.replace(/^```[\s\S]*?\n/, "").replace(/```$/, "").trim();
}

function positionSlots(count) {
  const marks = [0.22, 0.42, 0.62, 0.82];
  const used = new Set();
  return marks.map((mark, index) => {
    let n = clamp(Math.round(count * mark), 2, count - 1);
    while (used.has(n)) n = Math.min(count - 1, n + 1);
    used.add(n);
    return { n, ...positions[index] };
  });
}

function assertAdults(book) {
  for (const person of [book.woman, book.man]) {
    const age = Number(person?.age);
    if (!Number.isFinite(age) || age < 21 || age > 80) {
      throw new Error(`角色年龄不合规：${person?.name || ""} ${person?.age}`);
    }
  }
}

async function chat(messages) {
  const base = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.AI_MODEL?.trim() || "gpt-4o-mini";
  const response = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${chatKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, temperature: 0.9, messages }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error?.message || `对话接口 ${response.status}`);
  const text = payload.choices?.[0]?.message?.content;
  if (!text) throw new Error("对话接口没有返回正文");
  return text.trim();
}

function extractJson(raw) {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  const text = (fenced?.[1] ?? raw).trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("大纲不是 JSON");
  return JSON.parse(text.slice(start, end + 1));
}

function countCjk(text) {
  return (String(text || "").match(/[\u4e00-\u9fff]/g) || []).length;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function randomInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function slugify(title) {
  const cleaned = String(title).replace(/[\\/:*?"<>|\s]/g, "").slice(0, 24);
  return cleaned || `novel-${Date.now()}`;
}

function makeOutputDir(slug) {
  const preferred = path.join(process.env.NOVEL_OUT_DIR || path.join(root, "content", "generated"), slug);
  try {
    fs.mkdirSync(preferred, { recursive: true });
    return preferred;
  } catch (error) {
    if (!error || (error.code !== "EACCES" && error.code !== "EPERM")) throw error;
  }
  const fallback = path.join(os.homedir(), "dahuangshu-novels", slug);
  fs.mkdirSync(fallback, { recursive: true });
  console.log(`项目目录不可写，稿子改存到 ${fallback}`);
  return fallback;
}

function parseArgs(list) {
  const out = {};
  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    if (!item.startsWith("--")) continue;
    const key = item.slice(2);
    const next = list[i + 1];
    if (!next || next.startsWith("--")) out[key] = true;
    else {
      out[key] = next;
      i += 1;
    }
  }
  return out;
}

function loadEnv(file) {
  let text = "";
  try {
    text = fs.readFileSync(file, "utf8");
  } catch (error) {
    return error && error.code === "ENOENT" ? "missing" : "unreadable";
  }
  for (const line of text.split(/\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const index = trimmed.indexOf("=");
    const key = trimmed.slice(0, index).trim();
    if (!process.env[key]) process.env[key] = trimmed.slice(index + 1).trim();
  }
  return "ok";
}
