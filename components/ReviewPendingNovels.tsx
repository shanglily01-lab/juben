"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Novel = { id: number; title: string };

type Job = {
  id: number;
  title: string;
  state: "wait" | "run" | "done" | "fail";
  error?: string;
  score?: number;
  grade?: string;
  plates?: number;
};

function lineFor(job: Job) {
  if (job.state === "run") return `正在审核《${job.title}》，后面的会接着审`;
  if (job.state === "wait") return `《${job.title}》排队中`;
  if (job.state === "fail") return `《${job.title}》没有完成：${job.error || "审核中断"}`;
  return `《${job.title}》${Number(job.score).toFixed(1)} 分 · ${job.grade} · 插图 ${job.plates ?? 0}`;
}

export function ReviewPendingNovels({ novels }: { novels: Novel[] }) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);
  const [lines, setLines] = useState<string[]>([]);

  const empty = novels.length === 0;

  async function reviewAll() {
    if (running || empty) return;
    const ids = novels.map((novel) => novel.id);
    setRunning(true);
    setDone(0);
    setLines([`已交给服务器，共 ${ids.length} 部。关掉页面也会继续审。`]);
    try {
      const response = await fetch("/api/ops/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workIds: ids }),
      });
      const started = await response.json().catch(() => ({}));
      if (!response.ok || !started.ok) {
        setLines([started.error || "没有开始审核"]);
        setRunning(false);
        return;
      }
      for (;;) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        const status = await fetch("/api/ops/review");
        const data = await status.json().catch(() => ({}));
        const jobs = ((data.jobs || []) as Job[]).filter((job) => ids.includes(job.id));
        const finished = jobs.filter((job) => job.state === "done" || job.state === "fail");
        setDone(finished.length);
        setLines(jobs.map(lineFor));
        if (!status.ok || !data.ok) {
          setLines((current) => [`进度暂时读不到：${data.error || status.status}`, ...current]);
          continue;
        }
        if (jobs.length === 0) {
          setLines(["服务器上没有这批任务。"]);
          break;
        }
        if (finished.length === jobs.length) break;
      }
    } catch (error) {
      setLines([error instanceof Error ? error.message : "网络中断。服务器若已接单，会继续审完。"]);
    }
    setRunning(false);
    router.refresh();
  }

  return (
    <div className="ops-review-batch">
      <button className="btn solid" type="button" disabled={running || empty} onClick={reviewAll}>
        {empty ? "一键审核待审小说" : running ? `审核中 ${done}/${novels.length}` : `一键审核 ${novels.length} 部待审小说`}
      </button>
      {lines.length > 0 ? (
        <ul className="ops-review-log">
          {lines.map((line, index) => (
            <li key={`${index}-${line}`}>{line}</li>
          ))}
        </ul>
      ) : (
        <p className="hint">
          {empty
            ? "当前没有待审小说。"
            : "点一次会把待审小说全部排上队。每一本都打分、出封面和插图，审完仍待审。"}
        </p>
      )}
    </div>
  );
}
