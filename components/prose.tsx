import { Children, isValidElement, type ReactNode } from "react";
import type { Components } from "react-markdown";

import { isSpeechText } from "@/lib/book";

export function SceneImage({ src, alt }: { src?: string | Blob; alt?: string }) {
  if (typeof src !== "string" || !src) return null;
  return (
    <figure className="scene-plate">
      <img src={src} alt={alt || ""} />
      {alt ? <figcaption>{alt}</figcaption> : null}
    </figure>
  );
}

function onlyImage(children: ReactNode) {
  const nodes = Children.toArray(children).filter((child) => !(typeof child === "string" && child.trim() === ""));
  return nodes.length === 1 && isValidElement(nodes[0]) && nodes[0].type === SceneImage;
}

const SPOKEN = /(“[^”]*”|「[^」]*」|『[^』]*』)/g;

function nodeText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return nodeText(node.props.children);
  return "";
}

/** 段内对白着成重点，整段对白另由样式缩进区分。 */
function markSpoken(text: string) {
  const parts = text.split(SPOKEN);
  if (parts.length === 1) return text;
  return parts.map((part, index) =>
    part && /^[“「『]/.test(part) ? (
      <em className="said" key={index}>
        {part}
      </em>
    ) : (
      part
    ),
  );
}

export function ProseParagraph({ children }: { children?: ReactNode }) {
  if (onlyImage(children)) return <>{children}</>;
  return <p>{children}</p>;
}

export function BookParagraph({ children }: { children?: ReactNode }) {
  if (onlyImage(children)) return <>{children}</>;
  const speech = isSpeechText(nodeText(children));
  const marked = Children.map(children, (child) => (typeof child === "string" ? markSpoken(child) : child));
  return <p className={speech ? "is-speech" : undefined}>{marked}</p>;
}

export const proseMarkdownComponents = {
  img: SceneImage,
  p: ProseParagraph,
  a: ({ href, children }: { href?: string; children?: ReactNode }) =>
    href ? (
      <a href={href} rel="noreferrer noopener" target="_blank">
        {children}
      </a>
    ) : (
      <>{children}</>
    ),
} satisfies Components;

export const bookMarkdownComponents = {
  ...proseMarkdownComponents,
  p: BookParagraph,
} satisfies Components;
