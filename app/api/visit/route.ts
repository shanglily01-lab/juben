import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth";
import { recordPageVisit } from "@/lib/db";
import { cleanVisitPath, clientIp } from "@/lib/visits";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let body: { path?: unknown } = {};
  try {
    body = (await req.json()) as { path?: unknown };
  } catch {
    body = {};
  }
  const path = cleanVisitPath(body.path);
  if (!path) return NextResponse.json({ ok: false }, { status: 400 });
  const user = await getCurrentUser();
  recordPageVisit({
    ip: clientIp((name) => req.headers.get(name)),
    path,
    userId: user?.id,
  });
  return NextResponse.json({ ok: true });
}
