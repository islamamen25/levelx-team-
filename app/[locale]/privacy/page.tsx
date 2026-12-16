import { PolicyPage, policyMetadata } from "@/components/layout/policy-page";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  return policyMetadata("privacy", locale);
}

export default async function PrivacyPage({ params }: Props) {
  const { locale } = await params;
  return <PolicyPage id="privacy" locale={locale} />;
}
