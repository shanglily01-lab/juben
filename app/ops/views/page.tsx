import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { OpsFrame } from "@/components/OpsFrame";
import { getAdminUser } from "@/lib/auth";
import { listOpsViews } from "@/lib/db";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "浏览记录" };

export default async function OpsViewsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const admin = await getAdminUser();
  if (!admin) redirect("/login?next=/ops/views");
  const params = await searchParams;
  const q = params.q || "";
  const views = listOpsViews({ q, limit: 150 });

  return (
    <OpsFrame
      current="views"
      title="浏览记录"
      intro="登录用户打开已上架作品时记下。同一个人三十分钟内反复打开同一篇，只保留一条。未登录的阅读只计入作品阅读数。"
    >
      <form className="form desk-search" action="/ops/views" method="get">
        <label>
          搜索
          <input name="q" defaultValue={q} placeholder="用户 / 作品" />
        </label>
        <button className="btn tiny" type="submit">
          筛选
        </button>
      </form>
      {views.length === 0 ? (
        <p className="empty">还没有浏览记录。</p>
      ) : (
        <ul className="ops-work-list">
          {views.map((view) => (
            <li className="ops-record" key={view.id}>
              <a className="ops-work-body" href={`/works/${view.workId}`}>
                <strong>
                  {view.username} 看了《{view.title}》
                </strong>
                <small>{formatDateTime(view.createdAt)}</small>
              </a>
            </li>
          ))}
        </ul>
      )}
    </OpsFrame>
  );
}
