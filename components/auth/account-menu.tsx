"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { User } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { signOutAction } from "@/lib/auth-actions";

interface Props {
  email: string;
  locale: string;
}

/** Small popover for the signed-in state: email, the customer's orders, sign out. */
export function AccountMenu({ email, locale }: Props) {
  const t = useTranslations("auth");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    // On phones the menu hangs from the header, 16px from the screen edge: hung from the
    // button, which sits mid-row, its 256px ran off a 320px screen.
    <div className="md:relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={t("myAccount")}
        aria-expanded={open}
        title={t("myAccount")}
        className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-action)]/10 text-[var(--color-action)] transition-colors hover:bg-[var(--color-action)]/20"
      >
        <User className="h-[18px] w-[18px]" strokeWidth={2} />
      </button>

      {open && (
        <div
          dir="auto"
          className="absolute end-4 top-13 z-50 w-64 md:end-0 md:top-11 rounded-xl border border-[var(--color-iron)] bg-white p-3 shadow-lg"
        >
          <p className="truncate px-2 py-1 text-xs text-[var(--color-slate)]">
            {t("signedInAs", { email })}
          </p>
          <Link
            href="/orders"
            locale={locale as "en" | "ar"}
            onClick={() => setOpen(false)}
            className="mt-1 block rounded-lg px-2 py-2 text-start text-sm font-semibold text-[var(--color-ceramic)] hover:bg-[var(--color-graphite)]"
          >
            {t("myOrders")}
          </Link>
          <form action={signOutAction.bind(null, locale)}>
            <button
              type="submit"
              className="w-full rounded-lg px-2 py-2 text-start text-sm font-semibold text-[var(--color-ceramic)] hover:bg-[var(--color-graphite)]"
            >
              {t("signOut")}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
