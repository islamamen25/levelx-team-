import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SUPPORT_EMAIL, SUPPORT_PHONE } from "@/lib/contact";

export type PolicyId = "returns" | "privacy";

/** In `body`, a string is a paragraph and a list of strings is a bulleted list. */
interface PolicySection {
  title: string;
  body: (string | string[])[];
}

const CONTACT_LINK = "text-text-primary underline underline-offset-4";

export async function policyMetadata(id: PolicyId, locale: string): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: `policies.${id}` });
  return { title: `${t("title")} — LevelX`, description: t("intro") };
}

/** One policy page. The text is in messages/*.json under "policies". */
export async function PolicyPage({ id, locale }: { id: PolicyId; locale: string }) {
  const [t, tc] = await Promise.all([
    getTranslations({ locale, namespace: `policies.${id}` }),
    getTranslations({ locale, namespace: "policies.contact" }),
  ]);
  const sections = t.raw("sections") as PolicySection[];

  return (
    <div className="min-h-screen bg-white pt-[6.5rem]">
      <article className="container-px mx-auto py-8 md:py-12">
        <div className="max-w-2xl text-sm leading-relaxed text-text-secondary md:text-base md:leading-relaxed">
          <h1
            className="text-ceramic"
            style={{ fontSize: "clamp(1.6rem, 3vw, 2.25rem)", fontWeight: 800, letterSpacing: "-0.015em" }}
          >
            {t("title")}
          </h1>
          <p className="mt-2 text-sm text-text-muted">{t("updated")}</p>
          <p className="mt-6">{t("intro")}</p>

          {sections.map(({ title, body }) => (
            <section key={title} className="mt-8">
              <PolicyHeading>{title}</PolicyHeading>
              {body.map((block, i) =>
                typeof block === "string" ? (
                  <p key={i} className="mt-3">{block}</p>
                ) : (
                  <ul key={i} className="mt-3 list-disc space-y-2 ps-5">
                    {block.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                ),
              )}
            </section>
          ))}

          <section className="mt-8">
            <PolicyHeading>{tc("title")}</PolicyHeading>
            <ul className="mt-3 space-y-2">
              <li>
                {tc("email")}:{" "}
                <a href={`mailto:${SUPPORT_EMAIL}`} dir="ltr" className={CONTACT_LINK}>{SUPPORT_EMAIL}</a>
              </li>
              <li>
                {tc("mobile")}:{" "}
                <a href={`tel:+2${SUPPORT_PHONE}`} dir="ltr" className={CONTACT_LINK}>{SUPPORT_PHONE}</a>
              </li>
              <li>{tc("address")}: {tc("addressValue")}</li>
            </ul>
          </section>
        </div>
      </article>
    </div>
  );
}

function PolicyHeading({ children }: { children: React.ReactNode }) {
  return <h2 className="text-lg font-bold text-ceramic md:text-xl">{children}</h2>;
}
