import type { Kind } from "@/lib/types";

const INTIMATE = "阴茎|阴户|阴唇|阴蒂|乳尖|交合|抽插|插入|吮吸|含住";

/** 每个写了身体细节的章节配一段。只写酒、衣、灯的章节不配。已有插图的章节跳过。 */
export function pickPlateAnchors(markdown: string, limit = 8) {
  const text = markdown.replace(/\r\n/g, "\n");
  const headings = [...text.matchAll(/^##\s+.+$/gm)];
  const sections = headings.length
    ? headings.map((heading, index) => {
        const start = heading.index ?? 0;
        const end = index + 1 < headings.length ? (headings[index + 1].index ?? text.length) : text.length;
        return text.slice(start, end);
      })
    : [text];

  const picked: { text: string; at: number }[] = [];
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
    if (best) picked.push(best);
    if (picked.length >= limit) break;
  }
  return picked.sort((a, b) => a.at - b.at).map((item) => item.text);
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
