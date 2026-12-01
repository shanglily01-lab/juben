import type { Kind } from "@/lib/types";

const SCENE = /吻|唇|衣|带|灯|酒|床|怀|肩|夜|窗|门|袖|发|腰|喘|乳|裸/;

/** 从正文里挑最多两段适合配图的段落。已有插图时不再挑，避免重复插入。 */
export function pickPlateAnchors(markdown: string, limit = 2) {
  if (/!\[[^\]]*\]\(/.test(markdown)) return [];
  const parts = markdown.split(/\n\s*\n/);
  const candidates = parts
    .map((part, index) => ({ text: part.trim(), index }))
    .filter((part) => part.text.length >= 40 && !part.text.startsWith("#") && !part.text.startsWith("!"));
  const ranked = candidates
    .map((part) => ({
      ...part,
      score: (SCENE.test(part.text) ? 3 : 0) + Math.min(part.text.length, 400) / 200,
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index);

  const picked: typeof ranked = [];
  for (const item of ranked) {
    if (picked.some((chosen) => Math.abs(chosen.index - item.index) < 2)) continue;
    picked.push(item);
    if (picked.length >= limit) break;
  }
  return picked.sort((a, b) => a.index - b.index).map((item) => item.text);
}

export function insertPlateAfter(markdown: string, anchor: string, image: string) {
  const at = markdown.indexOf(anchor);
  if (at < 0) return markdown;
  const end = at + anchor.length;
  return `${markdown.slice(0, end)}\n\n${image}\n${markdown.slice(end)}`;
}

/** 续传时去掉文件开头的书名，没有章节标题就补一集。 */
export function mergeContinuedMarkdown(existing: string, addition: string) {
  const base = existing.replace(/\s+$/, "");
  let extra = addition.replace(/^\uFEFF/, "").trim().replace(/^#(?!#)\s+[^\n]+\n+/, "").trim();
  if (!extra) return base;
  if (!/^##\s/m.test(extra)) {
    extra = `## 续写\n\n${extra}`;
  }
  return `${base}\n\n${extra}\n`;
}

export function platePrompt(excerpt: string, kind: Kind) {
  const scene = excerpt.replace(/\s+/g, " ").slice(0, 360);
  const form = kind === "novel" ? "literary novel scene illustration" : "cinematic drama still";
  return [
    `Vertical ${form}, adults only, every person clearly over 21, no minors, no text, no letters, no watermark.`,
    "Match the costume, room, and action in this moment.",
    scene,
  ].join(" ");
}

export function imageExtension(bytes: Buffer) {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8) return "jpg";
  if (bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") {
    return "webp";
  }
  return "png";
}
