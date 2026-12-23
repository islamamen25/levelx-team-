"use client";

import { useState } from "react";
import { requestPasswordResetAction } from "@/lib/auth-actions";

interface Props {
  locale: string;
}

export function ForgotPassword({ locale }: Props) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "sent" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");

    // Sent by the server, where the number of attempts is limited.
    const { error } = await requestPasswordResetAction(locale === "ar" ? "ar" : "en", email)
      .catch(() => ({
        error: locale === "ar" ? "حدث خطأ ما — حاول مرة أخرى" : "Something went wrong — please try again",
      }));

    if (error) {
      setStatus("error");
      setErrorMsg(error);
      return;
    }

    setStatus("sent");
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-4 text-center text-xs font-semibold text-[var(--color-slate)] underline-offset-2 hover:text-[var(--color-action)] hover:underline"
      >
        {locale === "ar" ? "نسيت كلمة المرور؟" : "Forgot your password?"}
      </button>
    );
  }

  if (status === "sent") {
    return (
      <p className="mt-4 rounded-lg bg-bg-card px-3 py-2 text-sm text-status-success">
        {locale === "ar"
          ? "تم إرسال رابط إعادة التعيين — تفقّد بريدك."
          : "Reset link sent — check your inbox."}
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-5 border-t border-[var(--color-iron)] pt-4">
      <label
        htmlFor="reset-email"
        className="mb-1 block text-sm font-semibold text-[var(--color-ceramic)]"
      >
        {locale === "ar" ? "أرسل رابط إعادة التعيين إلى" : "Send a reset link to"}
      </label>
      <div className="flex gap-2">
        <input
          id="reset-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={locale === "ar" ? "بريدك الإلكتروني" : "your email"}
          className="min-w-0 flex-1 rounded-xl border border-[var(--color-iron)] px-3 py-2 text-sm text-[var(--color-ceramic)] focus:border-[var(--color-action)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={status === "loading"}
          className="shrink-0 rounded-xl bg-[var(--color-ceramic)] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
        >
          {status === "loading"
            ? (locale === "ar" ? "..." : "...")
            : (locale === "ar" ? "إرسال" : "Send")}
        </button>
      </div>
      {status === "error" && (
        <p className="mt-2 text-xs text-status-danger">{errorMsg}</p>
      )}
    </form>
  );
}
