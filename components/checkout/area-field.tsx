"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { areasOf } from "@/lib/egypt-areas";

/** The last option in the list. Never submitted: the typed name is. */
const OTHER = "other";

interface AreaFieldProps {
  governorate: string;
  value: string;
  onChange: (area: string) => void;
  className: string;
}

/**
 * The city or area inside the chosen governorate, with a text box for one we don't list.
 * Give it `key={governorate}`, so a new governorate starts from a clean list.
 */
export function AreaField({ governorate, value, onChange, className }: AreaFieldProps) {
  const t = useTranslations("checkout");
  const locale = useLocale();
  const [typing, setTyping] = useState(false);

  const areas = areasOf(governorate, locale);
  // A saved area that is not in the list was typed on an earlier order.
  const other = typing || (value !== "" && !areas.some((a) => a.value === value));

  return (
    <>
      <select
        id="city"
        value={!governorate ? "" : other ? OTHER : value}
        onChange={(e) => {
          const picked = e.target.value;
          setTyping(picked === OTHER);
          onChange(picked === OTHER ? "" : picked);
        }}
        required
        disabled={!governorate}
        autoComplete="address-level2"
        className={`${className} disabled:cursor-not-allowed disabled:opacity-60`}
      >
        <option value="" disabled>
          {t(governorate ? "cityPlaceholder" : "cityNeedsGovernorate")}
        </option>
        {areas.map((area) => (
          <option key={area.value} value={area.value}>{area.label}</option>
        ))}
        <option value={OTHER}>{t("cityOther")}</option>
      </select>

      {governorate && other && (
        <input
          type="text"
          value={value}
          onChange={(e) => {
            setTyping(true); // stays open while the box is being emptied
            onChange(e.target.value);
          }}
          required
          minLength={2}
          maxLength={80}
          autoFocus={typing}
          aria-label={t("cityOtherLabel")}
          placeholder={t("cityOtherLabel")}
          className={`${className} mt-2`}
        />
      )}
    </>
  );
}
