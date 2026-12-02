import fs from "node:fs";
import path from "node:path";

import { reviewWork } from "@/lib/ai";
import {
  coverPaths,
  createReviewCover,
  ensureSvgCover,
  generateSceneImage,
  getLastCoverError,
  hasAiCoverConfig,
  hasManualCover,
} from "@/lib/cover";
import { getWorkDetail, replaceWorkContent, updateWorkReview } from "@/lib/db";
import { countWords } from "@/lib/format";
import { dataDir } from "@/lib/paths";
import { imageExtension, insertPlateAfter, pickPlateAnchors, platePrompt } from "@/lib/plates";
import type { Review } from "@/lib/types";

function plateDir(workId: number) {
  return path.join(dataDir(), "plates", String(workId));
}

function explainImageError(raw: string) {
  const text = raw.replace(/\s+/g, " ").trim();
  if (/location is not supported/i.test(text)) {
    return "Google 拒绝了这台服务器所在地区，出图接口没有受理。";
  }
  return text.slice(0, 140);
}

function hasRasterCover(workId: number) {
  const { png, jpg, webp } = coverPaths(workId);
  return fs.existsSync(png) || fs.existsSync(jpg) || fs.existsSync(webp);
}

/**
 * 管理员审核一篇稿：打分、生成封面，并在写了身体细节的章节各插一张图。
 * 达到分数仍保持待审，由管理员决定上架；已上架的不会被退回书库。
 */
export async function runWorkReview(workId: number) {
  const work = getWorkDetail(workId);
  if (!work) return { ok: false as const, error: "找不到这篇" };

  const review = await reviewWork({
    title: work.title,
    kind: work.kind,
    category: work.category,
    summary: work.summary,
    content: work.content,
  });
  const status = review.decision === "reject"
    ? "rejected"
    : work.status === "published"
      ? "published"
      : "pending";

  const notes: string[] = [];
  const coverInput = {
    id: work.id,
    title: work.title,
    summary: work.summary,
    category: work.category,
    kind: work.kind,
    grade: review.grade,
    content: work.content,
  };

  let cover: "ai" | "template" | "kept" = "template";
  try {
    if (hasManualCover(work.id) || hasRasterCover(work.id)) {
      cover = "kept";
    } else if (!hasAiCoverConfig()) {
      ensureSvgCover(coverInput, true);
      notes.push("未配置出图，封面用的是站内模板。");
    } else {
      await createReviewCover(coverInput);
      cover = hasRasterCover(work.id) ? "ai" : "template";
      const coverError = getLastCoverError();
      notes.push(
        cover === "ai"
          ? "封面已按正文生成。"
          : coverError
            ? `封面没有生成：${explainImageError(coverError)} 已改用模板。`
            : "封面出图没有返回，暂用模板。",
      );
    }
  } catch (error) {
    console.error("[review] cover failed", workId, error instanceof Error ? error.message : error);
    notes.push("封面生成中断，分数仍然有效。");
  }

  let plates = 0;
  try {
    const anchors = pickPlateAnchors(work.content, 8);
    if (!hasAiCoverConfig()) {
      notes.push("未配置出图，插图留到配置后再生成。");
    } else if (anchors.length === 0) {
      notes.push("没有需要配图的香艳章节。已有插图的章节不会重复生成。");
    } else {
      const dir = plateDir(work.id);
      fs.mkdirSync(dir, { recursive: true });
      let content = work.content;
      let index = 1;
      for (const anchor of anchors) {
        const bytes = await generateSceneImage(
          platePrompt({
            excerpt: anchor.text,
            chapter: anchor.chapter,
            setting: anchor.setting,
            kind: work.kind,
            title: work.title,
            summary: work.summary,
            category: work.category,
            index,
          }),
        );
        if (!bytes) continue;
        const name = `${String(index).padStart(2, "0")}.${imageExtension(bytes)}`;
        fs.writeFileSync(path.join(dir, name), bytes);
        content = insertPlateAfter(content, anchor.text, `![场景](/user-plates/${work.id}/${name})`);
        index += 1;
        plates += 1;
      }
      if (content !== work.content) {
        replaceWorkContent(work.id, {
          title: work.title,
          kind: work.kind,
          category: work.category,
          summary: work.summary,
          content,
          wordCount: countWords(content),
        });
      }
      const plateError = getLastCoverError();
      notes.push(
        plates > 0
          ? `已按正文插入 ${plates} 张插图。`
          : plateError
            ? `插图没有生成：${explainImageError(plateError)}`
            : "插图接口没有返回图片。",
      );
    }
  } catch (error) {
    console.error("[review] plates failed", workId, error instanceof Error ? error.message : error);
    notes.push("插图生成中断。");
  }

  const saved: Review = {
    ...review,
    advice: [...notes, ...review.advice].filter(Boolean).slice(0, 3),
  };
  const updated = updateWorkReview(work.id, { review: saved, status });
  if (!updated.ok) return { ok: false as const, error: updated.error };

  return {
    ok: true as const,
    workId: work.id,
    title: work.title,
    status,
    score: saved.score,
    grade: saved.grade,
    cover,
    plates,
  };
}
