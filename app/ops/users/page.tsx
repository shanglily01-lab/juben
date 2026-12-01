import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { OpsFrame } from "@/components/OpsFrame";
import { getAdminUser } from "@/lib/auth";
import { listOpsUsers } from "@/lib/db";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "用户" };

export default async function OpsUsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const admin = await getAdminUser();
  if (!admin) redirect("/login?next=/ops/users");
  const params = await searchParams;
  const q = params.q || "";
  const users = listOpsUsers({ q, limit: 100 });

  return (
    <OpsFrame current="users" title="用户" intro="查看账号、金币、投稿和浏览次数。支付和浏览可以按用户名继续筛。">
      <form className="form desk-search" action="/ops/users" method="get">
        <label>
          搜索
          <input name="q" defaultValue={q} placeholder="用户名 / 邮箱" />
        </label>
        <button className="btn tiny" type="submit">
          筛选
        </button>
      </form>
      {users.length === 0 ? (
        <p className="empty">没有用户。</p>
      ) : (
        <ul className="ops-work-list">
          {users.map((user) => (
            <li className="ops-record" key={user.id}>
              <div className="ops-work-body">
                <strong>
                  {user.username}
                  {user.verified ? "" : " · 未激活"}
                </strong>
                <small>
                  {user.email} · {user.coins} 金币 · 投稿 {user.works}
                  {user.pending ? `（待审 ${user.pending}）` : ""} · 浏览 {user.views} · {formatDate(user.createdAt)} 注册
                </small>
              </div>
              <div className="ops-actions">
                <a className="btn tiny" href={`/ops/payments?q=${encodeURIComponent(user.username)}`}>
                  支付
                </a>
                <a className="btn tiny" href={`/ops/views?q=${encodeURIComponent(user.username)}`}>
                  浏览
                </a>
                <a className="btn tiny" href={`/ops/uploads?status=&q=${encodeURIComponent(user.username)}`}>
                  稿件
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </OpsFrame>
  );
}
