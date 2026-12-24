/** Word matching for product search, in Arabic and English. Used by the search bar
    (lib/queries/search.ts) and by the shopping assistant (lib/queries/chat-search.ts). */

const STOP_WORDS = new Set(
  ("the and for with under over below best cheap cheapest good need want buy have you any show find price egp " +
    "عايز عاوز عايزه محتاج محتاجه ممكن عندك عندكم فيه في من علي عن مع تحت اقل ارخص احسن افضل كويس سعر جنيه حاجه")
    .split(" "),
);

/** Words that mean the same, each mapped to one spelling. Many products have no Arabic name, so
    an Arabic word is mapped to the English one. Written as toWords() leaves them: ا for أ,
    and no ه / ات / s at the end of a longer word. */
const ALIASES: Record<string, string> = {
  headphone: "earbud", headset: "earbud", earphone: "earbud", cover: "case",
  شاحن: "charger", شواحن: "charger", كابل: "cable", كوابل: "cable", وصل: "cable",
  جراب: "case", كفر: "case", باور: "power", بانك: "bank",
  // Brands
  انكر: "anker", جويروم: "joyroom", لينيس: "lenyes", ماكسكو: "maxco", موفي: "mophie",
  رافباور: "ravpower", ريتشي: "recci", بيسوس: "baseus", سامسونج: "samsung", شاومي: "xiaomi", ابل: "apple",
};

/** Lower case, one spelling per Arabic letter, no "the", no plural ending. "Type-C" and
    "USB-C" become one word: the same thing, and "c" alone is too short to be kept. */
export function toWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[\u064b-\u0652\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\b(?:usb|type)[\s-]*c\b|تايب[\s-]*سي/g, " usbc ")
    // Names people write as one word or two.
    .replace(/\bps\s*[45]\b|\bplay\s*station\b|بلاي\s*ستيشن|بي\s*اس\s*[45]/g, " playstation ")
    .replace(/يو\s*جرين/g, " ugreen ")
    .replace(/اي?س\s*فاست/g, " acefast ")
    .split(/[^\p{L}\p{N}.]+/u)
    .map((w) => w.replace(/^\.+|\.+$/g, "").replace(/^(ال|لل)(?=.{3})/, ""))
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w))
    .map((w) => (w.length > 3 ? w.replace(/(?<=[a-z])s$|ات$|ه$/, "") : w))
    .map((w) => ALIASES[w] ?? w);
}

/** Best matches first; equal ones by `tie`, or in the order given. A rare word ("earbuds")
    counts for more than a common one ("wireless"). */
export function rankByWords<T extends { words: string[] }>(
  entries: T[],
  query: string,
  tie: (a: T, b: T) => number = () => 0,
): T[] {
  const scores = new Map<T, number>();
  for (const word of new Set(toWords(query))) {
    const hits = entries.filter((e) => e.words.some((w) => w.startsWith(word)));
    for (const e of hits) scores.set(e, (scores.get(e) ?? 0) + Math.log(1 + entries.length / hits.length));
  }
  const best = Math.max(0, ...scores.values());
  // From `entries`, not from `scores`: that one is in the order the words matched.
  return entries
    .filter((e) => (scores.get(e) ?? 0) > 0 && scores.get(e)! >= best * 0.6) // drop those that only share a common word
    .sort((a, b) => scores.get(b)! - scores.get(a)! || tie(a, b));
}
