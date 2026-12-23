"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createSupabasePublicClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { authLimiter, checkRateLimit } from "@/lib/rate-limit";
import { rateLimitMessage } from "@/lib/rate-limit-message";
import { sanitizeNextPath } from "@/lib/safe-redirect";

export type AuthActionState = {
  error?: string;
  /** Sign-up only: Supabase returned no session, meaning email confirmation
   *  is required before the account can sign in. */
  needsConfirmation?: boolean;
};

const messages = {
  en: {
    invalidCredentials: "Invalid email or password",
    emailNotConfirmed: "Please confirm your email first — check your inbox for the link",
    passwordMismatch: "Passwords do not match",
    passwordTooShort: "Password must be at least 8 characters",
    emailInUse: "An account with this email already exists",
    generic: "Something went wrong — please try again",
    resetFailed: "Could not send the link — check the email, or try later (send limit may be reached)",
  },
  ar: {
    invalidCredentials: "بيانات الدخول غير صحيحة",
    emailNotConfirmed: "يرجى تأكيد بريدك الإلكتروني أولاً — تفقّد بريدك الوارد",
    passwordMismatch: "كلمتا المرور غير متطابقتين",
    passwordTooShort: "كلمة المرور يجب ألا تقل عن 8 أحرف",
    emailInUse: "يوجد حساب بهذا البريد الإلكتروني بالفعل",
    generic: "حدث خطأ ما — حاول مرة أخرى",
    resetFailed: "تعذّر إرسال الرابط — تأكد من البريد أو حاول لاحقاً (قد يكون حد الإرسال قد استُنفد)",
  },
} as const;

function t(locale: string, key: keyof typeof messages.en) {
  return (locale === "ar" ? messages.ar : messages.en)[key];
}

/** The form's language. Checked, because it becomes part of the redirect path. */
function formLocale(formData: FormData): "ar" | "en" {
  return formData.get("locale") === "ar" ? "ar" : "en";
}

// Reconstructs the deployment origin from request headers rather than
// hardcoding it — Server Actions have no `window`, and this needs to work for
// both localhost dev and the Vercel production domain without an env var.
async function currentOrigin() {
  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? "https";
  const host = h.get("x-forwarded-host") ?? h.get("host");
  return `${proto}://${host}`;
}

const signInSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export async function signInAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const locale = formLocale(formData);
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: t(locale, "invalidCredentials") };
  }

  const { success } = await checkRateLimit(authLimiter, { scope: "signin" });
  if (!success) return { error: rateLimitMessage(locale) };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) {
    const notConfirmed = error?.message.toLowerCase().includes("not confirmed");
    return { error: t(locale, notConfirmed ? "emailNotConfirmed" : "invalidCredentials") };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .single();

  const next = sanitizeNextPath(String(formData.get("next") ?? ""), `/${locale}`);
  redirect(profile?.role === "admin" ? `/${locale}/dashboard` : next);
}

// role is never accepted from the form — every sign-up becomes 'user' (the
// storefront customer role in profiles.role_check) via the handle_new_user()
// trigger (supabase/migrations/0009_customer_signup_profile.sql). Only an
// existing admin editing the row directly can promote an account.
const signUpSchema = z
  .object({
    fullName: z.string().trim().min(1).max(200),
    email: z.string().trim().email(),
    password: z.string().min(8),
    confirmPassword: z.string().min(1),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
  });

export async function signUpAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const locale = formLocale(formData);
  const parsed = signUpSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    const passwordTooShort = parsed.error.issues.some((i) => i.path[0] === "password");
    return {
      error: passwordTooShort
        ? t(locale, "passwordTooShort")
        : t(locale, "passwordMismatch"),
    };
  }

  const { success } = await checkRateLimit(authLimiter, { scope: "signup" });
  if (!success) return { error: rateLimitMessage(locale) };

  const { fullName, email, password } = parsed.data;
  const origin = await currentOrigin();
  const next = sanitizeNextPath(String(formData.get("next") ?? ""), `/${locale}`);

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: `${origin}/api/auth/callback?flow=signup&next=${encodeURIComponent(next)}`,
    },
  });

  if (error) {
    return {
      error: error.message.toLowerCase().includes("already registered")
        ? t(locale, "emailInUse")
        : t(locale, "generic"),
    };
  }

  // Supabase returns no session when email confirmation is required — the
  // account exists (handle_new_user() already gave it a profiles row) but
  // can't sign in until the link is followed.
  if (!data.session) {
    return { needsConfirmation: true };
  }

  redirect(next);
}

/**
 * Emails a password-reset link. Uses the public client on purpose, not the cookie one: that
 * one sends a PKCE link, which only opens in the browser that asked for it, and
 * reset-password-form.tsx expects the token in the URL.
 */
export async function requestPasswordResetAction(
  locale: "ar" | "en",
  email: string,
): Promise<AuthActionState> {
  const parsed = z.object({ locale: z.enum(["ar", "en"]), email: z.string().trim().email() })
    .safeParse({ locale, email });
  if (!parsed.success) return { error: t(locale, "resetFailed") };

  const { success } = await checkRateLimit(authLimiter, { scope: "reset" });
  if (!success) return { error: rateLimitMessage(locale) };

  const { error } = await createSupabasePublicClient().auth.resetPasswordForEmail(
    parsed.data.email,
    // Our own reset page rather than the project's Site URL, so the link lands somewhere
    // that can set a new password.
    { redirectTo: `${await currentOrigin()}/${parsed.data.locale}/reset-password` },
  );
  return error ? { error: t(locale, "resetFailed") } : {};
}

export async function signOutAction(locale: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect(`/${locale}`);
}
