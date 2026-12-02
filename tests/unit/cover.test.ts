import { afterEach, describe, expect, it } from "vitest";

import { imageConfig, promptFor, renderCoverSvg } from "@/lib/cover";

describe("剧情封面", () => {
  const original = { ...process.env };
  afterEach(() => {
    for (const key of Object.keys(process.env)) {
      if (!(key in original)) delete process.env[key];
    }
    Object.assign(process.env, original);
  });

  it("把标题和简介画进海报，并转义标记", () => {
    const svg = renderCoverSvg({
      title: "末班夜车<雪>",
      summary: "末班车只剩雪，和一节空车厢。",
      category: "suspense",
      kind: "script",
      grade: "甲",
    });
    expect(svg.startsWith("<?xml")).toBe(true);
    expect(svg).toContain("<title>末班夜车&lt;雪&gt;</title>");
    expect(svg).toContain("末班车只剩雪");
    expect(svg).not.toContain("<script");
  });

  it("封面提示按主剧情组织，并禁止画面上的文字", () => {
    const prompt = promptFor({
      id: 1,
      title: "末班夜车",
      summary: "暴雪夜，末班车上只剩两个人。",
      category: "suspense",
      kind: "script",
      grade: "甲",
      content: "车门关上。她发现对面座位的男人手里握着一把钥匙。",
    });
    expect(prompt).toContain("No text");
    expect(prompt).toContain("暴雪夜");
    expect(prompt).toContain("钥匙");
    expect(prompt).toContain("Do not use a generic candlelit bed");
  });

  it("封面画面跟这一篇的地点衣着走，不拿身体清单当主场景", () => {
    const silk = promptFor({
      id: 2,
      title: "锦帐劫",
      summary: "女掌柜在临安绸庄和仇家之子周旋。",
      category: "history",
      kind: "novel",
      grade: "乙",
      content:
        "她含住他的阴茎，乳尖抵着他的胸口。临安绸庄门口，她穿着石青褙子，把染血锦帕扔上青骢马的鞍。",
    });
    const train = promptFor({
      id: 3,
      title: "末班夜车",
      summary: "暴雪夜，末班车上只剩两个人。",
      category: "suspense",
      kind: "script",
      grade: "甲",
      content: "车门关上。她发现对面座位的男人手里握着一把钥匙。",
    });
    expect(silk).toContain("绸庄");
    expect(silk).toContain("褙子");
    expect(silk).not.toContain("阴茎");
    expect(train).toContain("钥匙");
    expect(silk).not.toBe(train);
  });

  it("模型名带 gemini 时走 Google 出图配置", () => {
    process.env.AI_API_KEY = "test";
    process.env.AI_IMAGE_MODEL = "gemini-nano-banana-2.1";
    delete process.env.AI_IMAGE_PROVIDER;
    delete process.env.AI_IMAGE_BASE_URL;
    delete process.env.AI_BASE_URL;
    delete process.env.AI_IMAGE_SIZE;
    const config = imageConfig();
    expect(config.useGemini).toBe(true);
    expect(config.size).toBe("2:3");
  });

  it("只配了 Gemini 审稿时默认补齐出图模型", () => {
    process.env.AI_API_KEY = "test";
    process.env.AI_MODEL = "gemini-3.8-flash";
    delete process.env.AI_IMAGE_MODEL;
    delete process.env.AI_IMAGE_PROVIDER;
    delete process.env.AI_IMAGE_BASE_URL;
    delete process.env.AI_BASE_URL;
    const config = imageConfig();
    expect(config.useGemini).toBe(true);
    expect(config.model).toBe("gemini-nano-banana-2.1");
  });
});
