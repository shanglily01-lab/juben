import type { ReactNode } from "react";

const LINKS = [
  ["home", "/ops", "总览"],
  ["uploads", "/ops/uploads", "投稿审批"],
  ["payments", "/ops/payments", "支付"],
  ["views", "/ops/views", "浏览记录"],
  ["traffic", "/ops/traffic", "访问统计"],
  ["users", "/ops/users", "用户"],
  ["works", "/ops/works", "全部稿件"],
] as const;

export type OpsSection = (typeof LINKS)[number][0];

export function OpsFrame({
  current,
  title,
  intro,
  children,
}: {
  current: OpsSection;
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <div className="wrap page">
      <p className="kicker">后台</p>
      <h1>{title}</h1>
      {intro ? <p className="intro">{intro}</p> : null}
      <nav className="ops-nav" aria-label="后台">
        {LINKS.map(([id, href, label]) => (
          <a key={id} href={href} aria-current={current === id ? "page" : undefined}>
            {label}
          </a>
        ))}
      </nav>
      {children}
    </div>
  );
}
