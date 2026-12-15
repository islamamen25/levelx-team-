/**
 * The text of the policy pages, /returns and /privacy.
 *
 * To publish a policy, replace the [bracketed] line between the two ` marks with your
 * text. Line breaks and empty lines show on the page exactly as they are here. Do not
 * use the ` character inside the text.
 */

export type PolicyId = "returns" | "privacy";

interface Policy {
  title: string;
  body: string;
}

export const POLICIES: Record<PolicyId, Record<"ar" | "en", Policy>> = {
  returns: {
    ar: {
      title: "سياسة الإرجاع",
      body: `
[نص سياسة الإرجاع يوضع هنا]
`,
    },
    en: {
      title: "Returns policy",
      body: `
[Returns policy text goes here]
`,
    },
  },

  privacy: {
    ar: {
      title: "سياسة الخصوصية",
      body: `
[نص سياسة الخصوصية يوضع هنا]
`,
    },
    en: {
      title: "Privacy policy",
      body: `
[Privacy policy text goes here]
`,
    },
  },
};

export function getPolicy(id: PolicyId, locale: string): Policy {
  return POLICIES[id][locale === "ar" ? "ar" : "en"];
}
