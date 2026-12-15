"use client";

import { WARRANTY_MONTH_CHOICES, warrantyLabel } from "@/lib/warranty";

/**
 * A warranty period picker — the fixed periods in lib/warranty.ts plus an "empty"
 * choice. A value saved outside the dashboard (the table, an import) that isn't in the
 * list is still offered, so opening the form never changes it silently.
 */
export function WarrantySelect({
  value,
  onChange,
  emptyLabel,
  disabled,
  allowNone = false,
  id,
}: {
  value: number | null;
  onChange: (months: number | null) => void;
  emptyLabel: string;
  disabled?: boolean;
  /** Offer "No warranty" (0 months) — for a product, not for the store default. */
  allowNone?: boolean;
  id?: string;
}) {
  const choices: number[] = [...WARRANTY_MONTH_CHOICES];
  if (value != null && value !== 0 && !choices.includes(value)) choices.push(value);
  choices.sort((a, b) => a - b);
  return (
    <select
      id={id}
      value={value == null ? "" : String(value)}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
      className="h-9 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-[var(--color-ceramic)] focus:outline-none focus:ring-1 focus:ring-[var(--color-action)] disabled:cursor-not-allowed disabled:opacity-60"
    >
      <option value="">{emptyLabel}</option>
      {(allowNone || value === 0) && <option value="0">No warranty — hide the warranty row</option>}
      {choices.map((m) => (
        <option key={m} value={m}>{warrantyLabel(m)}</option>
      ))}
    </select>
  );
}
