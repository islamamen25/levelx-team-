import { connection } from "next/server";
import { SubscriberList } from "@/components/admin/subscriber-list";
import { getSubscribersAdmin } from "@/lib/queries/subscribers";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  return {
    title: locale === "ar" ? "المشتركون — LevelX" : "Subscribers — LevelX",
  };
}

export default async function SubscribersPage({ params }: Props) {
  // Reads cookies() for the admin session — must be dynamic, never cached.
  await connection();
  const { locale } = await params;
  const isAr = locale === "ar";

  const subscribers = await getSubscribersAdmin();

  return (
    <div className="min-h-screen bg-white pt-[6.5rem]">
      <div className="container-px mx-auto py-8 md:py-12">
        <div className="mb-8">
          <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-[var(--color-action)]">
            {isAr ? "لوحة التحكم" : "Admin"}
          </p>
          <h1
            className="text-[var(--color-ceramic)]"
            style={{ fontSize: "clamp(1.5rem, 3vw, 2.25rem)", fontWeight: 800 }}
          >
            {isAr ? "المشتركون بالإيميل" : "Email subscribers"}
          </h1>
          <p className="mt-1 text-sm text-[var(--color-slate)]">
            {isAr
              ? "الإيميلات المسجلة من خانة الاشتراك في الصفحة الرئيسية. لو عميل طلب إلغاء الاشتراك، امسح إيميله من هنا."
              : "Emails from the sign-up form on the home page. If someone asks to unsubscribe, delete their email here."}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          <SubscriberList initial={subscribers} locale={locale} />
        </div>
      </div>
    </div>
  );
}
