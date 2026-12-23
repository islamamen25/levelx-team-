/** What a customer reads when a rate limit refuses a form. */
export function rateLimitMessage(locale: string): string {
  return locale === "ar"
    ? "تم تجاوز الحد المسموح من المحاولات، يرجى الانتظار قليلاً ثم المحاولة مرة أخرى"
    : "Too many attempts. Please wait a little, then try again";
}
