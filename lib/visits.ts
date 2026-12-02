/** 只统计站内页面。后台、接口和静态资源不计入。 */
export function cleanVisitPath(raw: unknown) {
  if (typeof raw !== "string") return "";
  const path = raw.split("?")[0]?.split("#")[0]?.trim() ?? "";
  if (!path.startsWith("/") || path.startsWith("//") || path.length > 180) return "";
  if (path.includes("..")) return "";
  if (path.startsWith("/ops") || path.startsWith("/api") || path.startsWith("/_next")) return "";
  return path;
}

function normalizeIp(raw: string) {
  let ip = raw.trim();
  if (!ip || ip.length > 64) return "";
  if (ip.startsWith("::ffff:")) ip = ip.slice(7);
  const v4port = ip.match(/^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/);
  if (v4port) ip = v4port[1];
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts.every((part) => part >= 0 && part <= 255)) return ip;
    return "";
  }
  if (/^[0-9a-f:]+$/i.test(ip) && ip.includes(":")) return ip.toLowerCase();
  return "";
}

/** 优先取代理传来的客户端地址。没有地址时记为 local，避免把所有人合成一个空值。 */
export function clientIp(get: (name: string) => string | null) {
  const forwarded = get("x-forwarded-for");
  const candidates = [forwarded?.split(",")[0]?.trim() ?? "", get("x-real-ip")?.trim() ?? ""];
  for (const candidate of candidates) {
    const ip = normalizeIp(candidate);
    if (ip) return ip;
  }
  return "local";
}
