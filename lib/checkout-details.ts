import type { User } from "@supabase/supabase-js";
import { isGovernorate } from "@/lib/egypt-governorates";
import { normalizeEgyptMobile } from "@/lib/phone";

/** What checkout asks for and a signed-in customer should only type once. */
export interface CheckoutDetails {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  governorate: string;
}

export const EMPTY_DETAILS: CheckoutDetails = {
  firstName: "", lastName: "", email: "", phone: "", address: "", city: "", governorate: "",
};

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/**
 * Checkout details kept with the customer's account, from their last order. A new account
 * has only the name and email given at sign-up.
 *
 * They live in Supabase Auth's user_metadata, which the customer can edit freely: good for
 * filling in a form, never for deciding what someone is allowed to do.
 */
export function savedDetails(user: Pick<User, "email" | "user_metadata">): CheckoutDetails {
  const meta = user.user_metadata ?? {};
  const saved: Record<string, unknown> =
    meta.delivery && typeof meta.delivery === "object" ? meta.delivery : {};
  const [first = "", ...rest] = (text(meta.full_name) || text(meta.name)).split(/\s+/);
  const governorate = text(saved.governorate);

  return {
    firstName:   text(saved.first_name) || first,
    lastName:    text(saved.last_name) || rest.join(" "),
    email:       user.email ?? "",
    phone:       normalizeEgyptMobile(text(saved.phone)) ?? "",
    address:     text(saved.address),
    city:        text(saved.city),
    governorate: isGovernorate(governorate) ? governorate : "",
  };
}

/** The `data` for supabase.auth.updateUser(): merged into user_metadata, read above. */
export function toMetadata(details: CheckoutDetails) {
  return {
    delivery: {
      first_name:  details.firstName.trim(),
      last_name:   details.lastName.trim(),
      phone:       details.phone,
      address:     details.address.trim(),
      city:        details.city.trim(),
      governorate: details.governorate,
    },
  };
}

/** Fills only what is still empty, so nothing the customer already typed is replaced. */
export function fillBlanks(typed: CheckoutDetails, saved: CheckoutDetails): CheckoutDetails {
  const merged = { ...typed };
  for (const key of Object.keys(saved) as (keyof CheckoutDetails)[]) {
    merged[key] = typed[key] || saved[key];
  }
  // The saved address is in the saved governorate, no use in another one.
  if (merged.governorate !== saved.governorate) {
    merged.city = typed.city;
    merged.address = typed.address;
  }
  return merged;
}
