import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { OpsFrame } from "@/components/OpsFrame";
import { getAdminUser } from "@/lib/auth";
import { listOpsPageVisits, listOpsTrafficDays, listOpsVisitorIps, opsTraffic } from "@/lib/db";
import { formatDateTime, shortDay } from "@/lib/format";

export const metadata: Metadata = { title: "访问统计" };

export default async function OpsTrafficPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const admin = await getAdminUser();
  if (!admin) redirect("/login?next=/ops/traffic");
  const params = await searchParams;
  const q = params.q || "";
  const traffic = opsTraffic();
  const days = listOpsTrafficDays(30);
  const ips = listOpsVisitorIps({ q, limit: 100 });
  const visits = listOpsPageVisits({ q, limit: 150 });

  return (
    <OpsFrame
      current="traffic"
      title="访问统计"
      intro="每次打开站内页面记一次 PV。同一个 IP 在同一天只算一个 UV。后台页面不计入。"
    >
      <div className="ops-stats">
        <div className="ops-stat">
          <strong>{traffic.todayPv}</strong>
          <span>今日 PV</span>
        </div>
        <div className="ops-stat">
          <strong>{traffic.todayUv}</strong>
          <span>今日 UV</span>
        </div>
        <div className="ops-stat">
          <strong>{traffic.weekPv}</strong>
          <span>近 7 日 PV</span>
        </div>
        <div className="ops-stat">
          <strong>{traffic.weekUv}</strong>
          <span>近 7 日 UV</span>
        </div>
        <div className="ops-stat">
          <strong>{traffic.totalPv}</strong>
          <span>累计 PV</span>
        </div>
      </div>

      <div className="section-title">
        <h2>按日</h2>
      </div>
      {days.length === 0 ? (
        <p className="empty">还没有访问。</p>
      ) : (
        <ul className="ops-work-list">
          {days.map((day) => (
            <li className="ops-record" key={day.day}>
              <div className="ops-work-body">
                <strong>{shortDay(day.day)}</strong>
                <small>
                  PV {day.pv} · UV {day.uv}
                </small>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form className="form ops-search" action="/ops/traffic" method="get">
        <label>
          搜索 IP 或路径
          <input name="q" defaultValue={q} placeholder="例如 1.2.3.4 或 /works" />
        </label>
        <button className="btn tiny" type="submit">
          筛选
        </button>
      </form>

      <div className="section-title">
        <h2>来访 IP</h2>
      </div>
      {ips.length === 0 ? (
        <p className="empty">没有匹配的 IP。</p>
      ) : (
        <ul className="ops-work-list">
          {ips.map((row) => (
            <li className="ops-record ops-visit" key={row.ip}>
              <div className="ops-work-body">
                <strong>{row.ip}</strong>
                <small>
                  PV {row.pv} · {row.days} 天
                  {row.username ? ` · ${row.username}` : ""}
                  {row.lastPath ? ` · 最近 ${row.lastPath}` : ""} · {formatDateTime(row.lastAt)}
                </small>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="section-title">
        <h2>最近访问</h2>
      </div>
      {visits.length === 0 ? (
        <p className="empty">没有匹配的访问。</p>
      ) : (
        <ul className="ops-work-list">
          {visits.map((visit) => (
            <li className="ops-record ops-visit" key={visit.id}>
              <div className="ops-work-body">
                <strong>
                  {visit.ip}
                  {visit.username ? ` · ${visit.username}` : " · 访客"}
                </strong>
                <small>
                  {visit.path} · {formatDateTime(visit.createdAt)}
                </small>
              </div>
            </li>
          ))}
        </ul>
      )}
    </OpsFrame>
  );
}
