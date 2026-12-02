import { describe, expect, it } from "vitest";

import { cleanVisitPath, clientIp } from "@/lib/visits";

describe("访问统计", () => {
  it("只保留站内页面路径", () => {
    expect(cleanVisitPath("/works/12?from=home")).toBe("/works/12");
    expect(cleanVisitPath("/browse")).toBe("/browse");
    expect(cleanVisitPath("/ops/traffic")).toBe("");
    expect(cleanVisitPath("/api/visit")).toBe("");
    expect(cleanVisitPath("//evil.example")).toBe("");
    expect(cleanVisitPath("https://dahuangshu.vip/")).toBe("");
  });

  it("取代理传来的第一个客户端 IP", () => {
    const headers = new Headers({
      "x-forwarded-for": "203.0.113.8, 10.0.0.1",
      "x-real-ip": "198.51.100.2",
    });
    expect(clientIp((name) => headers.get(name))).toBe("203.0.113.8");
    expect(clientIp(() => null)).toBe("local");
  });
});