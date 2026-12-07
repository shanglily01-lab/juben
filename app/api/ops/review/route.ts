import { NextResponse } from "next/server";

import { getAdminUser } from "@/lib/auth";
import { enqueueReviews, reviewQueueSnapshot } from "@/lib/review-queue";

export const runtime = "nodejs";

export async function GET() {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ ok: false, error: "需要管理员账号" }, { status: 401 });
  return NextResponse.json({ ok: true, ...reviewQueueSnapshot() });
}

export async function POST(req: Request) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ ok: false, error: "需要管理员账号" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const fromList = Array.isArray(body.workIds) ? body.workIds : [];
  const single = body.workId == null ? [] : [body.workId];
  const queued = enqueueReviews([...fromList, ...single]);
  if (queued.length === 0) {
    return NextResponse.json({ ok: false, error: "没有可审核的待审小说" }, { status: 400 });
  }
  return NextResponse.json({ ok: true, queued, ...reviewQueueSnapshot() });
}
