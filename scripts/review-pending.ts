import { listOpsWorks } from "../lib/db";
import { runWorkReview } from "../lib/review-pipeline";

const only = Number(process.argv[2] || "");
const ids = Number.isInteger(only) && only > 0
  ? [only]
  : listOpsWorks({ status: "pending", limit: 40 }).map((work) => work.id);

if (ids.length === 0) {
  console.log("没有待审稿件。");
  process.exit(0);
}

let failed = 0;
for (const id of ids) {
  const result = await runWorkReview(id);
  console.log(JSON.stringify(result));
  if (!result.ok) failed += 1;
}
if (failed > 0) process.exitCode = 1;
