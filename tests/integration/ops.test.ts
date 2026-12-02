import { describe, expect, it } from "vitest";

import {
  ADMIN_USERNAME,
  findUserByLogin,
  getWorkDetail,
  listOpsPageVisits,
  listOpsTrafficDays,
  listOpsViews,
  listOpsVisitorIps,
  listWorks,
  opsTraffic,
  recordPageVisit,
  recordWorkView,
} from "@/lib/db";
import { shanghaiToday } from "@/lib/format";

describe("后台浏览记录", () => {
  it("登录阅读写入一条记录，半小时内重复打开不另记", () => {
    const user = findUserByLogin(ADMIN_USERNAME);
    const work = listWorks({ limit: 1 })[0];
    expect(user).toBeTruthy();
    expect(work).toBeTruthy();
    if (!user || !work) return;
    const beforeReads = getWorkDetail(work.id)?.read_count ?? 0;
    const count = () =>
      listOpsViews({ q: user.username }).filter((row) => row.userId === user.id && row.workId === work.id).length;
    const before = count();
    recordWorkView(work.id, user.id);
    recordWorkView(work.id, user.id);
    expect(count() - before).toBe(1);
    expect(getWorkDetail(work.id)?.read_count).toBe(beforeReads + 2);
  });

  it("按 IP 记 PV，同一路径两秒内不重复，当日 UV 按 IP 去重", () => {
    const stamp = Date.now() % 200;
    const ip = `10.8.${stamp}.11`;
    const other = `10.8.${stamp}.12`;
    const path = "/browse";
    const marked = `/hot-${stamp}`;
    const before = opsTraffic().todayPv;
    expect(recordPageVisit({ ip, path: marked })).toBe(true);
    expect(recordPageVisit({ ip, path: marked })).toBe(false);
    expect(recordPageVisit({ ip, path })).toBe(true);
    expect(recordPageVisit({ ip: other, path })).toBe(true);
    expect(opsTraffic().todayPv - before).toBeGreaterThanOrEqual(3);

    const visitors = listOpsVisitorIps({ q: `10.8.${stamp}.` });
    expect(visitors.map((row) => row.ip).sort()).toEqual([ip, other].sort());
    expect(visitors.find((row) => row.ip === ip)?.pv).toBe(2);

    const recent = listOpsPageVisits({ q: ip });
    expect(recent.length).toBe(2);
    expect(listOpsTrafficDays().some((day) => day.day === shanghaiToday() && day.pv >= 3)).toBe(true);
  });
});
