import { listOpsWorks } from "../lib/db";
import { runWorkReview } from "../lib/review-pipeline";

const arg = process.argv[2] || "";
const only = Number(arg);
const ids = Number.isInteger(only) && only > 0
  ? [only]
  : listOpsWorks({
      status: "pending",
      kind: arg === "novels" ? "novel" : undefined,
      limit: 500,
    })
      .filter((work) => (arg === "novels" ? work.score <= 0 : true))
      .map((work) => work.id);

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
