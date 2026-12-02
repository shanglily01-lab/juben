import { beforeEach, describe, expect, it, vi } from "vitest";

import { getCurrentUser, setSession } from "@/lib/auth";
import {
  activateAction,
  adminDecideAction,
  adminReplaceContentAction,
  checkinAction,
  loginAction,
  logoutAction,
  registerAction,
  resendActivationAction,
  unlockAction,
  uploadAction,
} from "@/lib/actions";
import {
  ADMIN_USERNAME,
  findUserByEmail,
  findUserByLogin,
  getDb,
  getWorkDetail,
  hasUnlock,
  insertWork,
  listLedger,
  listWorks,
  rechargeCoins,
} from "@/lib/db";
import { countWords } from "@/lib/format";
import { latestOutboxLink } from "@/lib/mail";
import { unlockCoinsFromScore } from "@/lib/pricing";
import { readSeedWorks } from "@/lib/seed";
import type { ActionState } from "@/lib/types";

const { cookieJar } = vi.hoisted(() => ({ cookieJar: new Map<string, string>() }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get(name: string) {
      const value = cookieJar.get(name);
      return value ? { name, value } : undefined;
    },
    set(name: string, value: string) {
      cookieJar.set(name, value);
    },
    delete(name: string) {
      cookieJar.delete(name);
    },
  }),
  headers: async () => new Headers({ host: "127.0.0.1:3000", "x-forwarded-proto": "http" }),
}));

vi.mock("next/cache", () => ({
  revalidatePath: () => undefined,
}));

vi.mock("next/navigation", () => ({
  redirect(url: string): never {
    const error = new Error(`redirect ${url}`) as Error & { url: string };
    error.url = url;
    throw error;
  },
}));

const empty: ActionState = { error: "" };

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

async function redirectUrl(run: () => Promise<unknown>) {
  try {
    await run();
  } catch (error) {
    if (error instanceof Error && "url" in error && typeof error.url === "string") return error.url;
    throw error;
  }
  throw new Error("没有发生跳转");
}

function tokenFrom(link: string) {
  const token = new URL(link).searchParams.get("token");
  if (!token) throw new Error("激活信里没有链接");
  return token;
}

let serial = 0;

function identity(label: string) {
  serial += 1;
  const stamp = `${Date.now().toString(36)}${serial}`;
  return {
    username: `流${label}${stamp}`.slice(0, 16),
    email: `flow-${label}-${stamp}@example.com`,
    password: "demo1234",
  };
}

async function register(label: string, invite = "") {
  const user = identity(label);
  const url = await redirectUrl(() =>
    registerAction(empty, form({ username: user.username, email: user.email, password: user.password, invite, next: "/mine" })),
  );
  expect(url).toContain("sent=1");
  expect(url).toContain(encodeURIComponent(user.email));
  const link = latestOutboxLink(user.email);
  expect(link.startsWith("http://127.0.0.1:3000/activate?token=")).toBe(true);
  return { ...user, token: tokenFrom(link) };
}

async function activate(token: string) {
  const url = await redirectUrl(() => activateAction(empty, form({ token, next: "/mine" })));
  expect(url).toBe("/mine?activated=1");
  const current = await getCurrentUser();
  expect(current).toBeTruthy();
  return current!;
}

beforeEach(() => {
  cookieJar.clear();
});

describe("注册登录整条链路", () => {
  it("格式不对或邀请码不存在时停在表单上", async () => {
    expect((await registerAction(empty, form({ username: "读者甲", email: "bad", password: "demo1234" }))).error).toBe(
      "邮箱格式不对",
    );
    expect((await registerAction(empty, form({ username: "读者甲", email: "a@b.c", password: "short" }))).error).toBe(
      "密码至少 8 位",
    );
    expect(
      (await registerAction(empty, form({ username: "读者甲", email: "a@b.c", password: "x".repeat(73) }))).error,
    ).toBe("密码最多 72 位");
    expect(
      (await registerAction(empty, form({ username: "读者甲", email: "a@b.co", password: "demo1234", invite: "ab" }))).error,
    ).toBe("邀请码只含字母和数字");
    expect(
      (
        await registerAction(
          empty,
          form({ username: "读者甲", email: "a@b.co", password: "demo1234", invite: "NOTEXIST" }),
        )
      ).error,
    ).toBe("邀请码不存在");
  });

  it("激活前不能登录，激活后金币入账并能再次登录", async () => {
    const user = await register("甲");
    expect(await getCurrentUser()).toBeNull();
    const pending = await redirectUrl(() =>
      loginAction(empty, form({ login: user.email, password: user.password, next: "/mine" })),
    );
    expect(pending).toContain("pending=1");
    expect(await getCurrentUser()).toBeNull();

    const current = await activate(user.token);
    expect(current.coins).toBe(20);
    expect(current.username).toBe(user.username);

    await redirectUrl(() => logoutAction());
    expect(await getCurrentUser()).toBeNull();
    expect((await loginAction(empty, form({ login: user.username, password: "wrong-pass" }))).error).toBe(
      "账号或密码不对",
    );
    const back = await redirectUrl(() =>
      loginAction(empty, form({ login: user.username, password: user.password, next: "/wallet" })),
    );
    expect(back).toBe("/wallet");
    expect((await getCurrentUser())?.id).toBe(current.id);
  });

  it("重发后旧链接失效，已激活的邮箱不能再发", async () => {
    const user = await register("乙");
    expect((await resendActivationAction(empty, form({ email: user.email }))).error).toContain("刚刚发过");
    const row = findUserByEmail(user.email);
    getDb()
      .prepare("UPDATE email_tokens SET created_at = ? WHERE user_id = ?")
      .run("2000-01-01T00:00:00.000Z", row?.id);
    const resent = await redirectUrl(() => resendActivationAction(empty, form({ email: user.email, next: "/mine" })));
    expect(resent).toContain("resent=1");
    expect((await activateAction(empty, form({ token: user.token }))).error).toContain("不能用");
    await activate(tokenFrom(latestOutboxLink(user.email)));
    expect((await resendActivationAction(empty, form({ email: user.email }))).error).toBe("这个邮箱已经激活，直接登录");
  });

  it("邀请奖励要等被邀请人激活才入账", async () => {
    const inviter = await register("丙");
    const inviterUser = await activate(inviter.token);
    const code = getDb().prepare("SELECT invite_code FROM users WHERE id = ?").get(inviterUser.id) as {
      invite_code: string;
    };
    cookieJar.clear();
    const invitee = await register("丁", code.invite_code);
    expect((await getCurrentUser())?.coins ?? 0).toBe(0);
    expect(findUserByEmail(inviter.email)?.coins).toBe(20);
    const inviteeUser = await activate(invitee.token);
    expect(inviteeUser.coins).toBe(30);
    expect(findUserByEmail(inviter.email)?.coins).toBe(35);
    expect(listLedger(inviterUser.id).some((entry) => entry.reason === `邀请奖励 · ${invitee.username}`)).toBe(true);
    expect(listLedger(inviteeUser.id).map((entry) => entry.reason)).toEqual(expect.arrayContaining(["注册赠送", "接受邀请"]));
  });
});

describe("签到、充值、解锁、投稿", () => {
  it("登录后才能签到，同一天第二次被拒绝", async () => {
    expect((await checkinAction(empty)).error).toBe("请先登录");
    const user = await register("戊");
    await activate(user.token);
    expect(await redirectUrl(() => checkinAction(empty))).toBe("/checkin?ok=1");
    expect((await getCurrentUser())?.coins).toBe(22);
    expect((await checkinAction(empty)).error).toBe("今天已经签过了");
    expect((await getCurrentUser())?.coins).toBe(22);
  });

  it("金币不够时解锁失败，充值后能解开，同一篇不重复扣", async () => {
    const user = await register("己");
    const current = await activate(user.token);
    const paid = listWorks({})
      .filter((work) => work.price > 0)
      .map((work) => {
        const detail = getWorkDetail(work.id)!;
        return {
          id: work.id,
          coins: unlockCoinsFromScore(detail.score, Math.max(1, detail.episode_count || 1)),
        };
      })
      .sort((left, right) => left.coins - right.coins);
    const free = listWorks({}).find((work) => work.price === 0);
    expect(paid.length).toBeGreaterThanOrEqual(2);
    expect(free).toBeTruthy();
    if (!free || paid.length < 2) return;
    const [first, second] = paid;
    expect((await unlockAction(empty, form({ workId: String(free.id) }))).error).toBe("这篇是免费的");
    expect((await unlockAction(empty, form({ workId: String(first.id) }))).error).toBe("金币不够，先去充值");

    rechargeCoins(current.id, first.coins, "测试充值");
    expect(await redirectUrl(() => unlockAction(empty, form({ workId: String(first.id) })))).toBe(
      `/works/${first.id}`,
    );
    const afterFirst = (await getCurrentUser())?.coins ?? 0;
    expect(afterFirst).toBe(20);
    expect((await unlockAction(empty, form({ workId: String(second.id) }))).error).toBe("金币不够，先去充值");
    expect(await redirectUrl(() => unlockAction(empty, form({ workId: String(first.id) })))).toBe(
      `/works/${first.id}`,
    );
    expect((await getCurrentUser())?.coins).toBe(afterFirst);

    rechargeCoins(current.id, second.coins, "测试充值");
    expect(await redirectUrl(() => unlockAction(empty, form({ workId: String(second.id) })))).toBe(
      `/works/${second.id}`,
    );
  });

  it("太短的稿不能入库，够字数的稿进入待审", async () => {
    const user = await register("庚");
    const current = await activate(user.token);
    const tooShort = await uploadAction(empty, form({ content: "只有几个字。" }));
    expect(tooShort.error).toContain("至少 200 字");

    const script = readSeedWorks().find((work) => work.kind === "script");
    expect(script).toBeTruthy();
    if (!script) return;
    expect((await uploadAction(empty, form({ content: script.content, kind: "script" }))).error).toBe(
      "现在只收小说",
    );
    const uploaded = await redirectUrl(() => uploadAction(empty, form({ content: script.content })));
    const workId = Number(uploaded.replace("/works/", ""));
    const detail = getWorkDetail(workId);
    expect(detail?.status).toBe("pending");
    expect(detail?.grade).toBe("待审");
    expect(detail?.author_id).toBe(current.id);
    expect(detail?.title.length).toBeGreaterThanOrEqual(2);
    expect(detail?.summary.length).toBeGreaterThanOrEqual(10);
    expect((await unlockAction(empty, form({ workId: String(workId) }))).error).toBe("这是你自己的稿件");

    for (let index = 0; index < 49; index += 1) {
      insertWork({
        title: `占位${index}`,
        kind: "script",
        category: "urban",
        summary: "占位稿，不送审。",
        content: "占位",
        authorId: current.id,
        price: 0,
        review: {
          score: 5,
          grade: "未过",
          decision: "reject",
          source: "local",
          summary: "占位",
          advice: [],
          dimensions: { plot: 5, character: 5, pacing: 5, language: 5, completeness: 5 },
        },
        wordCount: countWords("占位"),
      });
    }
    expect((await uploadAction(empty, form({ content: script.content }))).error).toBe(
      "每人最多保存 50 篇稿件",
    );
  });

  it("管理员可以重新上传正文，购买记录和评分还在", async () => {
    const author = await register("辛");
    const authorUser = await activate(author.token);
    const script = readSeedWorks().find((work) => work.kind === "script");
    expect(script).toBeTruthy();
    if (!script) return;
    const uploaded = await redirectUrl(() =>
      uploadAction(empty, form({ content: script.content, kind: "novel" })),
    );
    const workId = Number(uploaded.replace("/works/", ""));
    getDb().prepare("UPDATE works SET price = 1, status = 'published' WHERE id = ?").run(workId);
    const before = getWorkDetail(workId);
    expect(before).toBeTruthy();
    if (!before) return;

    await redirectUrl(() => logoutAction());
    const buyer = await register("壬");
    const buyerUser = await activate(buyer.token);
    const coins = unlockCoinsFromScore(before.score, Math.max(1, before.episode_count || 1));
    rechargeCoins(buyerUser.id, coins, "测试充值");
    expect(await redirectUrl(() => unlockAction(empty, form({ workId: String(workId) })))).toBe(
      `/works/${workId}`,
    );

    const scene = "夜色里有人敲门，她站在门后没有动。".repeat(20);
    const revised = `# 改稿后的剧名\n\n## 第一集\n\n${scene}\n\n## 第二集\n\n${scene}`;
    expect(
      (await adminReplaceContentAction(empty, form({ workId: String(workId), content: revised, kind: "script" })))
        .error,
    ).toBe("需要管理员账号");

    const admin = findUserByLogin(ADMIN_USERNAME);
    expect(admin).toBeTruthy();
    if (!admin) return;
    await setSession(admin.id);
    expect((await adminReplaceContentAction(empty, form({ workId: "0", content: revised }))).error).toBe(
      "找不到这篇",
    );
    expect(
      (await adminReplaceContentAction(empty, form({ workId: String(workId), content: "太短了。", kind: "script" })))
        .error,
    ).toContain("至少 200 字");

    expect(
      await redirectUrl(() =>
        adminReplaceContentAction(empty, form({ workId: String(workId), content: revised, kind: "script" })),
      ),
    ).toBe(`/works/${workId}?replaced=1`);

    const after = getWorkDetail(workId);
    expect(after?.title).toBe("改稿后的剧名");
    expect(after?.content).toContain("她站在门后没有动");
    expect(after?.kind).toBe("script");
    expect(after?.episode_count).toBe(3);
    expect(after?.word_count).toBeGreaterThanOrEqual(200);
    expect(after?.author_id).toBe(authorUser.id);
    expect(after?.score).toBe(before.score);
    expect(after?.price).toBe(1);
    expect(after?.status).toBe(before.status);
    expect(hasUnlock(buyerUser.id, workId)).toBe(true);
  });

  it("续传接到自己的作品上，别人不能续", async () => {
    const author = await register("续");
    await activate(author.token);
    const script = readSeedWorks().find((work) => work.kind === "script");
    expect(script).toBeTruthy();
    if (!script) return;
    const uploaded = await redirectUrl(() =>
      uploadAction(empty, form({ content: script.content, kind: "novel" })),
    );
    const workId = Number(uploaded.replace("/works/", ""));
    const before = getWorkDetail(workId);
    const extra = `## 续集\n\n${"夜里她把灯拨亮，衣带还系着，酒还温着。".repeat(20)}`;
    expect(await redirectUrl(() => uploadAction(empty, form({ content: extra, workId: String(workId) })))).toBe(
      `/works/${workId}`,
    );
    const after = getWorkDetail(workId);
    expect(after?.status).toBe("pending");
    expect(after?.title).toBe(before?.title);
    expect(after?.content).toContain("## 续集");
    expect(after?.episode_count).toBeGreaterThan(before?.episode_count || 0);

    await redirectUrl(() => logoutAction());
    const other = await register("旁");
    await activate(other.token);
    expect((await uploadAction(empty, form({ content: extra, workId: String(workId) }))).error).toBe(
      "只能续传自己的作品",
    );
  });

  it("管理员把评过分的待审稿上架，没评分的不能上架", async () => {
    const author = await register("审");
    const authorUser = await activate(author.token);
    const review = {
      score: 7.2,
      grade: "乙上",
      decision: "approve" as const,
      source: "local" as const,
      summary: "已评分",
      advice: [] as string[],
      dimensions: { plot: 7.2, character: 7.2, pacing: 7.2, language: 7.2, completeness: 7.2 },
    };
    const id = insertWork({
      title: "待审样本",
      kind: "novel",
      category: "urban",
      summary: "一段足够长的简介用来占位。",
      content: "正文。".repeat(40),
      authorId: authorUser.id,
      price: 0,
      review,
      wordCount: 80,
      status: "pending",
    });
    const unscored = insertWork({
      title: "未评分样本",
      kind: "novel",
      category: "urban",
      summary: "一段足够长的简介用来占位。",
      content: "正文。".repeat(40),
      authorId: authorUser.id,
      price: 0,
      review: { ...review, score: 0, grade: "待审" },
      wordCount: 80,
      status: "pending",
    });
    expect((await adminDecideAction(empty, form({ workId: String(id), decision: "publish" }))).error).toBe(
      "需要管理员账号",
    );
    const admin = findUserByLogin(ADMIN_USERNAME);
    expect(admin).toBeTruthy();
    if (!admin) return;
    await setSession(admin.id);
    expect(await redirectUrl(() => adminDecideAction(empty, form({ workId: String(unscored), decision: "publish" })))).toContain(
      "error=",
    );
    expect(getWorkDetail(unscored)?.status).toBe("pending");
    expect(await redirectUrl(() => adminDecideAction(empty, form({ workId: String(id), decision: "publish" })))).toContain(
      "ok=1",
    );
    expect(getWorkDetail(id)?.status).toBe("published");
  });
});
