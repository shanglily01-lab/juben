import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { OpsFrame } from "@/components/OpsFrame";
import { ReviewPendingNovels } from "@/components/ReviewPendingNovels";
import { adminDecideFormAction } from "@/lib/actions";
import { getAdminUser } from "@/lib/auth";
import { listOpsWorks } from "@/lib/db";
import { formatDateTime, kindLabel } from "@/lib/format";

export const metadata: Metadata = { title: "投稿审批" };

export default async function OpsUploadsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; ok?: string; error?: string }>;
}) {
  const admin = await getAdminUser();
  if (!admin) redirect("/login?next=/ops/uploads");
  const params = await searchParams;
  const status = params.status || "pending";
  const q = params.q || "";
  const items = listOpsWorks({ q, status, limit: 120 });
  const pendingNovels = listOpsWorks({ status: "pending", kind: "novel", limit: 500 })
    .filter((work) => work.score <= 0)
    .map((work) => ({ id: work.id, title: work.title }));
  const back = `/ops/uploads?status=${encodeURIComponent(status)}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <OpsFrame
      current="uploads"
      title="投稿审批"
      intro="待审小说可以一次跑完评分、封面和插图。跑完仍待审，确认后再上架或退回。"
    >
      {params.ok === "1" ? <p className="note">审批已保存。</p> : null}
      {params.error ? <p className="alert">{params.error}</p> : null}
      <ReviewPendingNovels novels={pendingNovels} />

      <form className="form desk-search" action="/ops/uploads" method="get">
        <label>
          搜索
          <input name="q" defaultValue={q} placeholder="标题 / 简介 / 作者" />
        </label>
        <label>
          状态
          <select name="status" defaultValue={status}>
            <option value="pending">待审</option>
            <option value="published">已上架</option>
            <option value="rejected">未过</option>
            <option value="">全部</option>
          </select>
        </label>
        <button className="btn tiny" type="submit">
          筛选
        </button>
      </form>

      {items.length === 0 ? (
        <p className="empty">没有稿件。</p>
      ) : (
        <ul className="ops-work-list">
          {items.map((work) => (
            <li className="ops-record" key={work.id}>
              <a className="ops-work-body" href={`/works/${work.id}`}>
                <strong>{work.title}</strong>
                <small>
                  {work.author} · {kindLabel(work.kind)} ·{" "}
                  {work.status === "published" ? "已上架" : work.status === "pending" ? "待审" : "未过"} ·{" "}
                  {work.score > 0 ? `${work.score.toFixed(1)} 分 · ${work.grade}` : "未评分"} · {work.wordCount} 字 ·{" "}
                  {formatDateTime(work.createdAt)}
                </small>
              </a>
              {work.status === "pending" ? (
                <div className="ops-actions">
                  {work.score >= 5 ? (
                    <form action={adminDecideFormAction}>
                      <input type="hidden" name="workId" value={work.id} />
                      <input type="hidden" name="decision" value="publish" />
                      <input type="hidden" name="next" value={back} />
                      <button className="btn tiny solid" type="submit">
                        上架
                      </button>
                    </form>
                  ) : (
                    <a className="btn tiny" href={`/works/${work.id}`}>
                      去评分
                    </a>
                  )}
                  <form action={adminDecideFormAction}>
                    <input type="hidden" name="workId" value={work.id} />
                    <input type="hidden" name="decision" value="reject" />
                    <input type="hidden" name="next" value={back} />
                    <button className="btn tiny" type="submit">
                      退回
                    </button>
                  </form>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </OpsFrame>
  );
}
