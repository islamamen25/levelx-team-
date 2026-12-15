import { Fragment } from "react";

/**
 * A product name with each parenthesised model code isolated in <bdi>.
 *
 * In an Arabic name such as «شاحن موفي Speedport 45 المزدوج بتقنية GaN (20077-A)» the
 * Unicode bidi algorithm reorders the code's digits, hyphen and brackets against the
 * right-to-left text around it — the code can come out as "(A-20077)" with its brackets
 * flipped. <bdi> lays the group out on its own, in its own direction (here left to
 * right, from the "A"), so it reads exactly as written. A bracket group with no Latin
 * letter or digit, such as «(أسود)», is left alone.
 *
 * Use it inside the element that already sets dir="auto" on the name.
 */
const CODE_GROUP = /\([^()]*[A-Za-z0-9][^()]*\)/g;

export function BidiName({ text }: { text: string }) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(CODE_GROUP)) {
    const at = m.index ?? 0;
    if (at > last) parts.push(text.slice(last, at));
    parts.push(<bdi key={at}>{m[0]}</bdi>);
    last = at + m[0].length;
  }
  if (parts.length === 0) return text;
  if (last < text.length) parts.push(text.slice(last));
  return <Fragment>{parts}</Fragment>;
}
