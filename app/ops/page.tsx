import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { OpsFrame } from "@/components/OpsFrame";
import { ReviewPendingNovels } from "@/components/ReviewPendingNovels";
import { getAdminUser } from "@/lib/auth";
import { listOpsWorks, opsOverview, opsTraffic } from "@/lib/db";
import { formatDateTime, kindLabel } from "@/lib/format";

export const metadata: Metadata = { title: "后台" };

export default async function OpsHomePage() {
  const admin = await getAdminUser();
  if (!admin) redirect("/login?next=/ops");
  const stats = opsOverview();
  const traffic = opsTraffic();
  const pending = listOpsWorks({ status: "pending", limit: 6 });
  const pendingNovels = listOpsWorks({ status: "pending", kind: "novel", limit: 500 })
    .filter((work) => work.score <= 0)
    .map((work) => ({ id: work.id, title: work.title }));
  const yuan = (stats.paidFen / 100).toFixed(2);

  return (
    <OpsFrame current="home" title="后台" intro="管理用户投稿、审批上架、支付订单、浏览记录和访问统计。">
      <div className="ops-stats">
        <a className="ops-stat" href="/ops/uploads">
          <strong>{stats.pending}</strong>
          <span>待审投稿</span>
        </a>
        <a className="ops-stat" href="/ops/works">
          <strong>{stats.works}</strong>
          <span>全部稿件</span>
        </a>
        <a className="ops-stat" href="/ops/users">
          <strong>{stats.users}</strong>
          <span>用户</span>
        </a>
        <a className="ops-stat" href="/ops/payments">
          <strong>{stats.paidOrders}</strong>
          <span>已支付 · ¥{yuan}</span>
        </a>
        <a className="ops-stat" href="/ops/payments?status=PROCESSING">
          <strong>{stats.processingOrders}</strong>
          <span>待支付订单</span>
        </a>
        <a className="ops-stat" href="/ops/views">
          <strong>{stats.views}</strong>
          <span>登录用户浏览</span>
        </a>
        <a className="ops-stat" href="/ops/traffic">
          <strong>{traffic.todayPv}</strong>
          <span>今日 PV · UV {traffic.todayUv}</span>
        </a>
      </div>

      <ReviewPendingNovels novels={pendingNovels} />

      <div className="section-title">
        <h2>待审</h2>
        <a href="/ops/uploads">全部审批</a>
      </div>
      {pending.length === 0 ? (
        <p className="empty">没有待审稿。</p>
      ) : (
        <ul className="ops-work-list">
          {pending.map((work) => (
            <li key={work.id}>
              <a className="ops-work-row" href={`/works/${work.id}`}>
                <span className="ops-work-body">
                  <strong>{work.title}</strong>
                  <small>
                    {work.author} · {kindLabel(work.kind)} · {work.score > 0 ? `${work.score.toFixed(1)} 分` : "未评分"} ·{" "}
                    {formatDateTime(work.createdAt)}
                  </small>
                </span>
                <span className="mine-menu-chev" aria-hidden>
                  ›
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </OpsFrame>
  );
}
