import { describe, expect, it } from "vitest";

import { insertPlateAfter, mergeContinuedMarkdown, pickPlateAnchors } from "@/lib/plates";

const scene = "灯下她把酒盏递到他唇边，衣带还系着，门已经闩上。".repeat(3);

describe("续传与插图锚点", () => {
  it("续传去掉书名，没有章节标题时补一集", () => {
    const merged = mergeContinuedMarkdown("# 旧书\n\n## 第一集\n\n旧正文。", `# 旧书\n\n${scene}`);
    expect(merged).toContain("## 第一集");
    expect(merged).toContain("## 续写");
    expect(merged.match(/^# 旧书/gm)).toHaveLength(1);
  });

  it("续传保留新的二级标题", () => {
    const merged = mergeContinuedMarkdown("# 旧书\n\n## 第一集\n\n旧正文。", `## 第二集\n\n${scene}`);
    expect(merged).toContain("## 第二集");
    expect(merged).not.toContain("## 续写");
  });

  it("挑两段互不相邻的正文，已有插图则跳过", () => {
    const markdown = ["开篇很短。", scene, "过渡。".repeat(20), `${scene}夜里窗还开着。`].join("\n\n");
    const anchors = pickPlateAnchors(markdown, 2);
    expect(anchors.length).toBeGreaterThan(0);
    expect(anchors.length).toBeLessThanOrEqual(2);
    expect(pickPlateAnchors(`${markdown}\n\n![场景](/user-plates/1/01.png)`)).toEqual([]);
  });

  it("插图插在对应段落后面", () => {
    const next = insertPlateAfter(`甲\n\n${scene}\n\n乙`, scene, "![场景](/user-plates/1/01.png)");
    expect(next.indexOf(scene)).toBeLessThan(next.indexOf("![场景]"));
    expect(next.trimEnd().endsWith("乙")).toBe(true);
  });
});
