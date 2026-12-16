import { getPolicy, type PolicyId } from "@/lib/policies";

/** One policy, title and text. The text itself lives in lib/policies.ts. */
export function PolicyPage({ id, locale }: { id: PolicyId; locale: string }) {
  const { title, body } = getPolicy(id, locale);

  return (
    <div className="min-h-screen bg-white pt-[6.5rem]">
      <article className="container-px mx-auto py-8 md:py-12">
        <h1
          className="mb-6 text-ceramic"
          style={{ fontSize: "clamp(1.6rem, 3vw, 2.25rem)", fontWeight: 800, letterSpacing: "-0.015em" }}
        >
          {title}
        </h1>
        <p className="max-w-2xl whitespace-pre-line text-sm leading-relaxed text-text-secondary md:text-base">
          {body.trim()}
        </p>
      </article>
    </div>
  );
}
