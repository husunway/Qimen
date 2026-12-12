import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { toEnglish } from "@/lib/english";
import { useLang } from "@/lib/i18n";

const TEXT_PROPS = ["title", "aria-label", "placeholder", "alt"] as const;

/** 把一棵 JSX 里的文字（子节点和 title 等属性）里的中文术语换成英文 */
export function englishTree(node: ReactNode): ReactNode {
  if (typeof node === "string") return toEnglish(node);
  if (Array.isArray(node)) return Children.map(node, englishTree);
  if (!isValidElement(node)) return node;
  const props = node.props as Record<string, unknown>;
  const next: Record<string, unknown> = {};
  if (props.children !== undefined) next.children = englishTree(props.children as ReactNode);
  for (const k of TEXT_PROPS) if (typeof props[k] === "string") next[k] = toEnglish(props[k] as string);
  return cloneElement(node as ReactElement<Record<string, unknown>>, next);
}

/**
 * 英文版的课文：英文课文里注了中文术语（对照版照原样显示），英文版用这里去掉中文。
 * 只处理直接写在 JSX 里的文字；子组件自己渲染的文字（如 Table）要在子组件里处理。
 */
export function EnglishOnly({ children }: { children: ReactNode }) {
  return useLang() === "en" ? englishTree(children) : children;
}
