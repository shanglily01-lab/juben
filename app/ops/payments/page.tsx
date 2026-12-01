import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { OpsFrame } from "@/components/OpsFrame";
import { getAdminUser } from "@/lib/auth";
import { listOpsLedger, listOpsPayOrders } from "@/lib/db";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "支付记录" };

function payKindLabel(kind: string) {
  if (kind === "topup") return "充值";
  if (kind === "unlock") return "解锁";
  if (kind === "buyout") return "买断";
  if (kind === "requirement") return "征稿";
  return kind;
}

function payStatusLabel(status: string) {
  if (status === "SUCCESS") return "已支付";
  if (status === "PROCESSING") return "待支付";
  return status;
}

export default async function OpsPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; tab?: string }>;
}) {
  const admin = await getAdminUser();
  if (!admin) redirect("/login?next=/ops/payments");
  const params = await searchParams;
  const status = params.status || "";
  const q = params.q || "";
  const tab = params.tab === "ledger" ? "ledger" : "orders";
  const orders = tab === "orders" ? listOpsPayOrders({ status, q, limit: 100 }) : [];
  const ledger = tab === "ledger" ? listOpsLedger({ q, limit: 100 }) : [];

  return (
    <OpsFrame current="payments" title="支付" intro="现金订单是充值和历史支付。金币流水包含解锁、买断、充值入账和签到。">
      <nav className="ops-nav" aria-label="支付分类">
        <a href={`/ops/payments?q=${encodeURIComponent(q)}`} aria-current={tab === "orders" ? "page" : undefined}>
          现金订单
        </a>
        <a
          href={`/ops/payments?tab=ledger&q=${encodeURIComponent(q)}`}
          aria-current={tab === "ledger" ? "page" : undefined}
        >
          金币流水
        </a>
      </nav>

      <form className="form desk-search" action="/ops/payments" method="get">
        {tab === "ledger" ? <input type="hidden" name="tab" value="ledger" /> : null}
        <label>
          搜索
          <input name="q" defaultValue={q} placeholder={tab === "ledger" ? "用户 / 事由" : "用户 / 单号 / 作品"} />
        </label>
        {tab === "orders" ? (
          <label>
            状态
            <select name="status" defaultValue={status}>
              <option value="">全部</option>
              <option value="SUCCESS">已支付</option>
              <option value="PROCESSING">待支付</option>
            </select>
          </label>
        ) : null}
        <button className="btn tiny" type="submit">
          筛选
        </button>
      </form>

      {tab === "orders" ? (
        orders.length === 0 ? (
          <p className="empty">没有订单。</p>
        ) : (
          <ul className="ops-work-list">
            {orders.map((order) => (
              <li className="ops-record" key={order.id}>
                <div className="ops-work-body">
                  <strong>
                    {order.username} · {payKindLabel(order.kind)} · ¥{(order.amountFen / 100).toFixed(2)}
                  </strong>
                  <small>
                    {payStatusLabel(order.status)} · {order.mchOrderNo}
                    {order.workTitle ? ` · ${order.workTitle}` : ""} · {formatDateTime(order.paidAt || order.createdAt)}
                  </small>
                </div>
              </li>
            ))}
          </ul>
        )
      ) : ledger.length === 0 ? (
        <p className="empty">没有流水。</p>
      ) : (
        <ul className="ops-work-list">
          {ledger.map((entry) => (
            <li className="ops-record" key={entry.id}>
              <div className="ops-work-body">
                <strong>
                  {entry.username} · {entry.delta > 0 ? `+${entry.delta}` : entry.delta} 金币
                </strong>
                <small>
                  {entry.reason} · {formatDateTime(entry.createdAt)}
                </small>
              </div>
            </li>
          ))}
        </ul>
      )}
    </OpsFrame>
  );
}
