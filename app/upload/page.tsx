import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { UploadForm } from "@/components/UploadForm";
import { getCurrentUser } from "@/lib/auth";
import { listByAuthor } from "@/lib/db";

export const metadata: Metadata = { title: "投稿" };

export default async function UploadPage({ searchParams }: { searchParams: Promise<{ work?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/upload");
  const params = await searchParams;
  const works = listByAuthor(user.id);
  const preset = Number(params.work);
  const presetId = works.some((work) => work.id === preset) ? preset : 0;

  return (
    <div className="wrap page">
      <p className="kicker">投稿</p>
      <h1>上传短剧 / 小说</h1>
      <p className="intro">
        可以一次传完一部，也可以只传新增章节，接到自己已有的那一部后面。提交后进入待审，管理员审核时生成封面、插图和评分，通过后才上架。
      </p>
      <ul className="rules upload-rules">
        <li>体裁：新开一部时选择短剧剧本或小说。续传沿用原来的体裁。</li>
        <li>格式：仅支持 .md / .markdown（也可用纯文本粘贴）。</li>
        <li>字数：一次至少 200 字；建议 400 字以上；一部上限 50 万字。</li>
        <li>文件：单个文件不超过 5MB；每人最多保存 50 部。</li>
        <li>短剧：请写清场次、人物、△动作和对白；小说：用二级标题分章。</li>
        <li>流程：提交后只有你和管理员看得到。审核脚本会打分，并按正文生成封面和插图。</li>
        <li>续传：已上架的作品追加章节后会先退出书库，等再次审核通过才恢复。</li>
      </ul>
      <UploadForm
        presetId={presetId}
        works={works.map((work) => ({
          id: work.id,
          title: work.title,
          status: work.status,
          kind: work.kind,
        }))}
      />
    </div>
  );
}
