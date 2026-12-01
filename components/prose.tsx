import { Children, isValidElement, type ReactNode } from "react";
import type { Components } from "react-markdown";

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

export function ProseParagraph({ children }: { children?: ReactNode }) {
  if (onlyImage(children)) return <>{children}</>;
  return <p>{children}</p>;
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
