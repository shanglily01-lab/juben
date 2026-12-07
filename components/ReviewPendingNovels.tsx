"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Novel = { id: number; title: string };

export function ReviewPendingNovels({ novels }: { novels: Novel[] }) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);
  const [lines, setLines] = useState<string[]>([]);

  const empty = novels.length === 0;

  async function reviewAll() {
    if (running || empty) return;
    setRunning(true);
    setDone(0);
    const next: string[] = [];
    setLines([`开始审核 ${novels.length} 部`]);
    for (let index = 0; index < novels.length; index += 1) {
      const novel = novels[index];
      setLines([`正在审核 ${index + 1}/${novels.length} 《${novel.title}》`, ...next]);
      try {
        const response = await fetch("/api/ops/review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ workId: novel.id }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.ok) {
          next.unshift(`《${novel.title}》没有完成：${data.error || response.status}`);
        } else {
          next.unshift(`《${data.title || novel.title}》${Number(data.score).toFixed(1)} 分 · ${data.grade} · 插图 ${data.plates ?? 0}`);
        }
      } catch (error) {
        next.unshift(`《${novel.title}》没有完成：${error instanceof Error ? error.message : "网络中断"}`);
      }
      setDone(index + 1);
      setLines([`已处理 ${index + 1}/${novels.length}`, ...next]);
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
            ? "当前没有待审小说。有待审小说时，这个按钮会一次打分、出封面和插图，完了仍待审。"
            : "待审小说都会列入，不论有没有分数。一部一部打分、出封面和插图，完了仍待审，由你决定上架。"}
        </p>
      )}
    </div>
  );
}
