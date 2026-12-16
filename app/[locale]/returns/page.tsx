import { PolicyPage, policyMetadata } from "@/components/layout/policy-page";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  return policyMetadata("returns", locale);
}

export default async function ReturnsPage({ params }: Props) {
  const { locale } = await params;
  return <PolicyPage id="returns" locale={locale} />;
}
