import fs from "node:fs";
import path from "node:path";

import { getWorkDetail } from "@/lib/db";
import { dataDir } from "@/lib/paths";

const TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

export async function GET(_request: Request, context: { params: Promise<{ workId: string; file: string }> }) {
  const { workId: rawId, file } = await context.params;
  const workId = Number(rawId);
  if (!Number.isInteger(workId) || workId <= 0) return new Response(null, { status: 404 });
  if (!/^\d{2}\.(png|jpg|jpeg|webp)$/i.test(file)) return new Response(null, { status: 404 });
  const work = getWorkDetail(workId);
  if (!work) return new Response(null, { status: 404 });

  const name = file.toLowerCase();
  const plate = path.join(dataDir(), "plates", String(workId), name);
  if (!fs.existsSync(plate)) return new Response(null, { status: 404 });
  const ext = name.slice(name.lastIndexOf(".") + 1);
  return new Response(new Uint8Array(fs.readFileSync(plate)), {
    headers: {
      "Content-Type": TYPES[ext] || "application/octet-stream",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
