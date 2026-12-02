#!/usr/bin/env node
/**
 * 批量写成人向小说。不在本地出图。
 *
 * 人物必须写明 21 岁以上。集数在 30～80 之间由脚本随机，每集至少 1000 字。
 * 题材从历史、现代、武侠、悬疑等素材里自选，立意要新，主题是成人情色。
 * 香艳集先写酒、衣、眼神和半推半就，再写动作、姿势和声音。
 * 交合要写清阴茎、阴户、乳房，以及含、吃、吮。
 * 四场分别写满：前面抱着进入、从后面进入、坐在怀里进入、侧身进入。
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
  { key: "front", label: "前面抱着进入", mark: /抱|搂|正面|面对面|胸贴|环住/ },
  { key: "behind", label: "从后面进入", mark: /后面|身后|背对|从后/ },
  { key: "lap", label: "坐在怀里进入", mark: /怀里|跨坐|坐上/ },
  { key: "side", label: "侧身进入", mark: /侧身|侧躺|侧过|一侧/ },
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
  let gaps = [];
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const draft = await writeEpisode(outline, episode, previousTail, gaps);
    const count = countCjk(draft);
    gaps = missingIntimate(draft, episode);
    if (betterDraft(draft, body, episode)) body = draft;
    if (count >= 1000 && gaps.length === 0) break;
    const reason = [
      count < 1000 ? `只有 ${count} 字` : "",
      gaps.length ? `缺 ${gaps.join("、")}` : "",
    ].filter(Boolean).join("，");
    console.log(`  第 ${episode.n} 集${reason}，重写（${attempt}/3）`);
  }
  gaps = missingIntimate(body, episode);
  if (countCjk(body) < 1000) {
    console.error(`第 ${episode.n} 集三次都不足 1000 字，停止。`);
    process.exit(1);
  }
  if (gaps.length > 0) {
    console.log(`  第 ${episode.n} 集仍缺 ${gaps.join("、")}，留下最完整的一稿继续。`);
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
        "自己选一个题材写成人情色小说大纲。素材可以是历史、现代、武侠、悬疑等，立意要新，不要套著名故事的原班人马。主题是成人情色，情节为情欲服务。",
        `共 ${count} 集。每集都要能写成 1000 字以上。`,
        "JSON 字段：title，summary（80字内），setting（你选定的时代、地点、衣着），woman{name,age}，man{name,age}，episodes。",
        "episodes 每项：n，title，beat（这一集发生什么），sensual（布尔），position（可空）。",
        `这几集必须 sensual=true，并分别承担一个姿势，细节要够写满一整场：${slots.map((slot) => `第${slot.n}集=${slot.label}`).join("；")}。`,
        "香艳集必须是两人独处、双方都愿意。beat 里先写酒、宽衣、眼神和害羞的停顿，再进入指定姿势。打斗、夜袭、劫持写在别的集，不要写成强迫。其余集推进人物和关系，不要集集都是床戏。",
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

async function writeEpisode(book, episode, previousTail, gaps) {
  const intimate = episode.sensual
    ? [
        "这一集是香艳场。下面每一层都要写成看得见的细节，不能跳过，不能用隐语代替身体：",
        "1. 先写酒：谁斟、酒气和温度。再写衣服的层次、布料和解开的手感。再写眼神停在哪里。再写害羞的停顿：她可以脸红、顿住、偏过头，然后自己靠近。这是愿意，不是被逼。要细、要慢。",
        "2. 然后才写交合。动作要连续：谁的手在哪、身体怎么摆、进到哪里、怎么抽送。男女的姿势不能只点名，要写清重量、深浅和停顿。",
        "3. 声音要详尽：喘息、出声、哼叫，以及肉体和水声。不要只用“一声呻吟”带过。",
        "4. 身体必须直接写出这些词，并写它们当下的状态：阴茎、阴户、阴唇、乳房、乳尖。还要写含、吃、吮，嘴落在哪里、含到哪里、吮出什么声音。",
        `5. ${poseBrief(episode.position)}`,
        "两个人都是愿意的成年人。若这一集的情节里有打斗或夜袭，先把危险写完，交合放在两人已经安全之后。不要写未成年，不要写强迫。",
        gaps?.length ? `上一稿漏了：${gaps.join("、")}。这一稿必须补上。` : "",
      ].filter(Boolean).join("\n")
    : "这一集以情节和人物为主。可以有欲念和余温，但不要再铺一整场床戏。";
  const raw = await chat([
    {
      role: "system",
      content: "你是成人情色小说作者。只写这一集正文，不要写标题，不要写解说。角色都是已经写明年龄的成年人。香艳场要细腻、详尽，直接写身体、动作、姿势和声音。",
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

function poseBrief(position) {
  const detail = {
    "前面抱着进入": "这一集是面对面的姿势。写出他抱着或搂着她，胸贴着胸，她的腿盘在哪里，他的手臂托在哪里。阴茎从正面进入阴户，进多少、停在哪里、怎么抽送，都要看见。",
    "从后面进入": "这一集的姿势是从后面进入。写清谁背对谁，腰、臀和膝怎么摆，他的手按在腰上还是握住乳房。阴茎从后方进入阴户，进出的深浅、相贴的声音要写清。",
    "坐在怀里进入": "这一集的姿势是女子坐在他怀里进入。写清她如何跨坐、手扶在哪里、自己往下坐到什么程度，他的手臂如何托着她。乳房在他眼前，要写含和吮。阴茎被她坐进阴户，起落和床榻的响声要写清。",
    "侧身进入": "这一集的姿势是侧身进入。两人侧躺面对面，写清哪条腿抬起、手臂从哪里揽住。阴茎从侧面进入阴户，贴着的呼吸、细碎的声音和进到哪里要写清。",
  };
  return detail[position] || "进入方式由这一集的情节决定，但姿势必须写清谁的手在哪、身体怎么摆、进到哪里。";
}

function missingIntimate(body, episode) {
  if (!episode.sensual) return [];
  const text = String(body || "");
  const pose = positions.find((item) => item.label === episode.position);
  const checks = [
    ["酒", /酒/],
    ["衣", /衣/],
    ["眼神", /眼神|目光|眼里|眼中|眼睛|对视/],
    ["半推半就", /半推半就|害羞|脸红|偏过|迟疑|顿住|顿了|停住|不肯立刻|又靠|依偎/],
    ["阴茎", /阴茎/],
    ["阴户", /阴户/],
    ["乳房", /乳房/],
    ["含或吃", /含|吃|舔/],
    ["吮", /吮|吸|舔|含着|含住/],
    ["声音", /喘|叫|哼|啊/],
    [episode.position || "姿势", pose?.mark || /进入/],
  ];
  return checks.filter(([, pattern]) => !pattern.test(text)).map(([name]) => name);
}

function betterDraft(next, current, episode) {
  if (!current) return true;
  const nextCount = countCjk(next);
  const currentCount = countCjk(current);
  const nextMissing = missingIntimate(next, episode).length;
  const currentMissing = missingIntimate(current, episode).length;
  if (nextCount >= 1000 && currentCount < 1000) return true;
  if (nextCount < 1000 && currentCount >= 1000) return false;
  if (nextMissing !== currentMissing) return nextMissing < currentMissing;
  return nextCount > currentCount;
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
