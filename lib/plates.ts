import { categoryName } from "@/lib/categories";
import { frameFor, intimateHits } from "@/lib/scene-brief";
import type { Kind } from "@/lib/types";

const INTIMATE = "阴茎|阴户|阴唇|阴蒂|乳尖|交合|抽插|插入|吮吸|含住";

export type PlateAnchor = {
  text: string;
  chapter: string;
  setting: string;
};

const PLATE_FRAMES = [
  "Medium-wide shot: the chapter's room, clothes, and weather stay visible around the two adults.",
  "Side view, so the named place and the pose can both be read.",
  "Keep this chapter's prop or garment in frame while the action happens.",
  "Show the furniture, light, and costume of this chapter before cropping in on the bodies.",
];

function chapterSetting(section: string, intimate: string) {
  const setup = section
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter((part) => part && !part.startsWith("#") && !part.startsWith("!") && part !== intimate && intimateHits(part) === 0);
  return setup.slice(0, 2).join("").replace(/\s+/g, " ").slice(0, 280);
}

/** 每个写了身体细节的章节配一段，并带上该集的地点和衣着。只写酒、衣、灯的章节不配。已有插图的章节跳过。 */
export function pickPlateAnchors(markdown: string, limit = 8): PlateAnchor[] {
  const text = markdown.replace(/\r\n/g, "\n");
  const headings = [...text.matchAll(/^##\s+.+$/gm)];
  const sections = headings.length
    ? headings.map((heading, index) => {
        const start = heading.index ?? 0;
        const end = index + 1 < headings.length ? (headings[index + 1].index ?? text.length) : text.length;
        return text.slice(start, end);
      })
    : [text];

  const picked: { text: string; at: number; chapter: string; setting: string }[] = [];
  let cursor = 0;
  for (const section of sections) {
    const sectionAt = text.indexOf(section, cursor);
    cursor = sectionAt + section.length;
    if (/!\[[^\]]*\]\(/.test(section) || !new RegExp(INTIMATE).test(section)) continue;
    let best: { text: string; score: number; at: number } | undefined;
    for (const part of section.split(/\n\s*\n/)) {
      const body = part.trim();
      if (body.length < 40 || body.startsWith("#") || body.startsWith("!")) continue;
      const hits = body.match(new RegExp(INTIMATE, "g"))?.length ?? 0;
      if (hits === 0) continue;
      const score = hits * 10 + Math.min(body.length, 400) / 200;
      const at = text.indexOf(body, sectionAt);
      if (!best || score > best.score) best = { text: body, score, at };
    }
    if (!best) continue;
    const chapter = section.split("\n").find((line) => /^##\s+/.test(line))?.replace(/^##\s+/, "").trim() ?? "";
    picked.push({ ...best, chapter, setting: chapterSetting(section, best.text) });
    if (picked.length >= limit) break;
  }
  return picked
    .sort((a, b) => a.at - b.at)
    .map((item) => ({ text: item.text, chapter: item.chapter, setting: item.setting }));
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

export function platePrompt(input: {
  excerpt: string;
  chapter: string;
  setting: string;
  kind: Kind;
  title: string;
  summary: string;
  category: string;
  index: number;
}) {
  const moment = input.excerpt.replace(/\s+/g, " ").slice(0, 320);
  const setting = input.setting.replace(/\s+/g, " ").slice(0, 280);
  const form = input.kind === "novel" ? "novel scene illustration" : "drama still";
  return [
    `Vertical ${form}. Adults only, every person clearly over 21. No minors. No text, no letters, no watermark.`,
    "Illustrate this chapter, not a generic bedroom. Draw the place, costume, weather, and objects named below, then this moment's action.",
    "Do not replace the setting with a canopy bed, candlelight, or a pose reused from another book.",
    `Composition: ${frameFor(`${input.title}:${input.chapter}:${input.index}`, PLATE_FRAMES)}`,
    `Book: ${input.title}. Genre: ${categoryName(input.category)}.`,
    `Premise: ${input.summary.replace(/\s+/g, " ").slice(0, 160)}`,
    input.chapter ? `Chapter: ${input.chapter}` : "",
    setting ? `Place and costume in this chapter: ${setting}` : "",
    `This moment: ${moment}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function imageExtension(bytes: Buffer) {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8) return "jpg";
  if (bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") {
    return "webp";
  }
  return "png";
}
