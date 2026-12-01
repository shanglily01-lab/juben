import { describe, expect, it } from "vitest";

import { ADMIN_USERNAME, findUserByLogin, getWorkDetail, listOpsViews, listWorks, recordWorkView } from "@/lib/db";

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
});
