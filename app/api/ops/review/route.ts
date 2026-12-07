import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { getAdminUser } from "@/lib/auth";
import { runWorkReview } from "@/lib/review-pipeline";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(req: Request) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ ok: false, error: "需要管理员账号" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const workId = Number(body.workId);
  if (!Number.isInteger(workId) || workId <= 0) {
    return NextResponse.json({ ok: false, error: "找不到这篇" }, { status: 400 });
  }

  const result = await runWorkReview(workId);
  if (!result.ok) return NextResponse.json(result, { status: 400 });

  revalidatePath(`/works/${workId}`);
  revalidatePath("/ops");
  revalidatePath("/ops/uploads");
  revalidatePath("/ops/works");
  revalidatePath("/");
  revalidatePath("/browse");
  return NextResponse.json(result);
}
