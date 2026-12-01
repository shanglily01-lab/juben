"use client";

import { useActionState, useState, type ChangeEvent } from "react";

import { uploadAction } from "@/lib/actions";
import { SubmitButton } from "@/components/SubmitButton";
import { countWords } from "@/lib/format";
import type { ActionState, Kind } from "@/lib/types";

const initial: ActionState = { error: "" };

export function UploadForm({
  works,
  presetId = 0,
}: {
  works: { id: number; title: string; status: string; kind: Kind }[];
  presetId?: number;
}) {
  const [state, formAction] = useActionState(uploadAction, initial);
  const [content, setContent] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileError, setFileError] = useState("");
  const [kind, setKind] = useState<Kind>("script");
  const [mode, setMode] = useState<"new" | "append">(presetId ? "append" : "new");
  const [workId, setWorkId] = useState(presetId ? String(presetId) : "");

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5_000_000) {
      setFileError("文件请小于 5MB");
      return;
    }
    if (!/\.(md|markdown|txt)$/i.test(file.name) && !/^text\//.test(file.type || "")) {
      setFileError("请上传 .md Markdown 文件");
      return;
    }
    setFileError("");
    setFileName(file.name);
    setContent(await file.text());
  }

  const selected = works.find((work) => String(work.id) === workId);
  const fileKind: Kind = mode === "append" && selected ? selected.kind : kind;
  const words = countWords(content);
  const tooShort = words > 0 && words < 200;
  const weak = words >= 200 && words < 400;
  const tooLong = words > 500000;

  return (
    <form className="form" action={formAction}>
      <fieldset className="kind-picker">
        <legend>怎么传</legend>
        <label className={`kind-option${mode === "new" ? " on" : ""}`}>
          <input type="radio" name="mode" value="new" checked={mode === "new"} onChange={() => setMode("new")} />
          <strong>新开一部</strong>
          <span>一次传完这一部</span>
        </label>
        <label className={`kind-option${mode === "append" ? " on" : ""}`}>
          <input
            type="radio"
            name="mode"
            value="append"
            checked={mode === "append"}
            onChange={() => setMode("append")}
            disabled={works.length === 0}
          />
          <strong>续传到已有作品</strong>
          <span>只上传新增的章节</span>
        </label>
      </fieldset>

      {mode === "append" ? (
        <label className="field">
          <span>续传到</span>
          <select name="workId" required value={workId} onChange={(event) => setWorkId(event.target.value)}>
            <option value="">选择自己的一部作品</option>
            {works.map((work) => (
              <option key={work.id} value={work.id}>
                {work.title}
                {work.status === "published" ? " · 已上架，续传后会重新待审" : work.status === "pending" ? " · 待审" : " · 未过"}
              </option>
            ))}
          </select>
          <p className="hint">已上架的作品续传后会先退出书库，等管理员再次审核通过才恢复。</p>
        </label>
      ) : null}

      {mode === "new" ? (
      <fieldset className="kind-picker">
        <legend>体裁</legend>
        <label className={`kind-option${kind === "script" ? " on" : ""}`}>
          <input
            type="radio"
            name="kind"
            value="script"
            checked={kind === "script"}
            onChange={() => setKind("script")}
          />
          <strong>短剧剧本</strong>
          <span>分场、对白、△动作</span>
        </label>
        <label className={`kind-option${kind === "novel" ? " on" : ""}`}>
          <input
            type="radio"
            name="kind"
            value="novel"
            checked={kind === "novel"}
            onChange={() => setKind("novel")}
          />
          <strong>小说</strong>
          <span>章节叙事、小说正文</span>
        </label>
      </fieldset>
      ) : null}

      <div className="field">
        <span>{fileKind === "novel" ? "小说文件" : "剧本文件"}（.md，≤5MB）</span>
        <label className="btn ghost file-btn">
          {fileName ? `已选：${fileName}` : "选择 .md 文件"}
          <input type="file" accept=".md,.markdown,text/markdown,text/plain" onChange={onFile} />
        </label>
        <p className="hint">
          {mode === "append"
            ? "只放新增章节。有二级标题就按标题分集；没有标题会自动补一集「续写」。"
            : fileKind === "novel"
            ? "建议用一级标题写书名，正文按章节组织。"
            : "建议文件内用一级标题写剧名；也可不写，交给 AI 从正文识别。"}
        </p>
      </div>

      <label className="field">
        <span>正文预览（可改）</span>
        <textarea
          name="content"
          required
          value={content}
          onChange={(event) => setContent(event.target.value)}
          placeholder={
            mode === "append"
              ? "续传的章节。\n\n## 第三集\n\n……"
              : fileKind === "novel"
              ? "选好文件后会显示在这里；也可以直接粘贴。\n\n示例：\n# 书名\n\n第一章 …"
              : "选好文件后会显示在这里；也可以直接粘贴。\n\n示例：\n# 剧名\n\n第一场 …\n△动作\n角色：对白"
          }
        />
        <p className={`hint${tooShort || tooLong ? " upload-warn" : ""}`}>
          当前 {words} 字
          {tooShort
            ? " · 至少 200 字才能送审"
            : weak
              ? " · 已可送审，建议再写到 400 字以上"
              : tooLong
                ? " · 已超过 50 万字上限，请删减后再提交"
                : words === 0
                  ? " · 200～500000 字 · 建议 400 字以上"
                  : " · 符合字数要求"}
        </p>
      </label>

      {fileError ? <p className="alert">{fileError}</p> : null}
      {state.error ? (
        <p className="alert" role="alert">
          {state.error}
        </p>
      ) : null}
      <SubmitButton idle="提交审核" pending="提交中…" />
    </form>
  );
}
