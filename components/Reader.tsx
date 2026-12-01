"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { proseMarkdownComponents } from "@/components/prose";
import { safeMarkdownUrl } from "@/lib/format";

export function Reader({ markdown, cut }: { markdown: string; cut: boolean }) {
  return (
    <div className={cut ? "preview-wrap" : undefined}>
      <article className="reader">
        <ReactMarkdown remarkPlugins={[remarkGfm]} urlTransform={safeMarkdownUrl} components={proseMarkdownComponents}>
          {markdown}
        </ReactMarkdown>
      </article>
      {cut ? <div className="preview-fade" aria-hidden /> : null}
    </div>
  );
}
