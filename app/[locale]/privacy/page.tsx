import { PolicyPage } from "@/components/layout/policy-page";
import { getPolicy } from "@/lib/policies";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  return { title: `${getPolicy("privacy", locale).title} — LevelX` };
}

export default async function PrivacyPage({ params }: Props) {
  const { locale } = await params;
  return <PolicyPage id="privacy" locale={locale} />;
}
