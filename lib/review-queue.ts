import { revalidatePath } from "next/cache";

import { getWorkDetail } from "@/lib/db";
import { runWorkReview } from "@/lib/review-pipeline";

export type ReviewJobState = "wait" | "run" | "done" | "fail";

export type ReviewJob = {
  id: number;
  title: string;
  state: ReviewJobState;
  error?: string;
  score?: number;
  grade?: string;
  plates?: number;
  status?: "published" | "rejected" | "pending";
};

const jobs: ReviewJob[] = [];
let pumping = false;

export function reviewQueueSnapshot() {
  return {
    running: pumping || jobs.some((job) => job.state === "wait" || job.state === "run"),
    jobs: jobs.map((job) => ({ ...job })),
  };
}

export function enqueueReviews(workIds: number[]) {
  const queued: number[] = [];
  for (const raw of workIds) {
    const id = Number(raw);
    if (!Number.isInteger(id) || id <= 0) continue;
    const current = jobs.find((job) => job.id === id && (job.state === "wait" || job.state === "run"));
    if (current) {
      queued.push(id);
      continue;
    }
    const work = getWorkDetail(id);
    if (!work || (work.kind !== "novel" && work.kind !== "script") || work.status !== "pending") continue;
    const previous = jobs.findIndex((job) => job.id === id);
    const job: ReviewJob = { id, title: work.title, state: "wait" };
    if (previous >= 0) jobs.splice(previous, 1, job);
    else jobs.push(job);
    queued.push(id);
  }
  void pump();
  return queued;
}

async function pump() {
  if (pumping) return;
  pumping = true;
  try {
    for (;;) {
      const job = jobs.find((item) => item.state === "wait");
      if (!job) break;
      job.state = "run";
      try {
        const result = await runWorkReview(job.id);
        if (result.ok) {
          job.state = "done";
          job.score = result.score;
          job.grade = result.grade;
          job.plates = result.plates;
          job.status = result.status === "rejected" ? "rejected" : "published";
          job.error = undefined;
        } else {
          job.state = "fail";
          job.error = result.error;
        }
      } catch (error) {
        job.state = "fail";
        job.error = error instanceof Error ? error.message : "审核中断";
      }
      try {
        revalidatePath(`/works/${job.id}`);
        revalidatePath("/ops");
        revalidatePath("/ops/uploads");
        revalidatePath("/ops/works");
        revalidatePath("/");
        revalidatePath("/browse");
      } catch {
        /* 后台任务离开请求后，刷新失败不影响下一本 */
      }
    }
  } finally {
    pumping = false;
    if (jobs.some((job) => job.state === "wait")) void pump();
  }
}
