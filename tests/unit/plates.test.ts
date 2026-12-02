import { describe, expect, it } from "vitest";

import { insertPlateAfter, mergeContinuedMarkdown, pickPlateAnchors, platePrompt } from "@/lib/plates";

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

  it("只在写了身体细节的章节配图，酒和衣的章节不配", () => {
    const intimate = "她含住他的阴茎，乳尖抵着他的胸口，阴户已经湿了，他又往里抽插。".repeat(2);
    const markdown = [
      "## 第一集 · 温酒",
      "",
      scene,
      "",
      "## 第二集 · 交合",
      "",
      intimate,
      "",
      "## 第三集 · 分别",
      "",
      scene,
    ].join("\n");
    const anchors = pickPlateAnchors(markdown);
    expect(anchors.map((item) => item.text)).toEqual([intimate]);
    expect(anchors[0]?.chapter).toContain("交合");
  });

  it("已有插图的香艳章节跳过，另一集仍然配", () => {
    const first = "她含住他的阴茎，乳尖抵着他的胸口，阴户已经湿了，他又往里抽插。".repeat(2);
    const second = "她再次含住他的阴茎，乳尖被他吮吸，阴户吞进了一次深入的抽插。".repeat(2);
    const markdown = ["## 第一集", "", first, "", "![场景](/user-plates/1/01.png)", "", "## 第二集", "", second].join("\n");
    expect(pickPlateAnchors(markdown).map((item) => item.text)).toEqual([second]);
  });

  it("插图提示用这一集的地点和衣着，不退回同一张床", () => {
    const setting = "临安绸庄的机房里只点一盏灯，她身上还是石青褙子，机杼旁堆着缠枝莲纹的妆花缎。";
    const intimate = "她含住他的阴茎，乳尖抵着他的胸口，阴户已经湿了，他又往里抽插。".repeat(2);
    const markdown = ["## 第4集 · 夜织", "", setting, "", intimate].join("\n");
    const anchor = pickPlateAnchors(markdown)[0];
    expect(anchor?.setting).toContain("绸庄");
    expect(anchor?.setting).toContain("褙子");
    const prompt = platePrompt({
      excerpt: anchor?.text ?? "",
      chapter: anchor?.chapter ?? "",
      setting: anchor?.setting ?? "",
      kind: "novel",
      title: "锦帐劫",
      summary: "女掌柜在临安绸庄和仇家之子周旋。",
      category: "history",
      index: 1,
    });
    expect(prompt).toContain("绸庄");
    expect(prompt).toContain("褙子");
    expect(prompt).toContain("夜织");
    expect(prompt).toContain("Do not replace the setting");
  });

  it("插图插在对应段落后面", () => {
    const next = insertPlateAfter(`甲\n\n${scene}\n\n乙`, scene, "![场景](/user-plates/1/01.png)");
    expect(next.indexOf(scene)).toBeLessThan(next.indexOf("![场景]"));
    expect(next.trimEnd().endsWith("乙")).toBe(true);
  });
});
