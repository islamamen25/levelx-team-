"use client";

import { useState } from "react";
import { Check, Copy, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";
import type { SubscriberRow } from "@/lib/queries/subscribers";

export function SubscriberList({ initial, locale }: { initial: SubscriberRow[]; locale: string }) {
  const isAr = locale === "ar";
  const [rows, setRows]         = useState(initial);
  const [copied, setCopied]     = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [error, setError]       = useState<string | null>(null);

  const copyAll = async () => {
    setError(null);
    try {
      // One per line: pastes into a spreadsheet column or an email tool's import box.
      await navigator.clipboard.writeText(rows.map((r) => r.email).join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(isAr ? "المتصفح منع النسخ. جرّب مرة تانية." : "The browser blocked copying. Try again.");
    }
  };

  const remove = async (row: SubscriberRow) => {
    const question = isAr ? `تمسح ${row.email} نهائيًا؟` : `Delete ${row.email} for good?`;
    if (!window.confirm(question)) return;

    setDeleting(row.id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/subscribers?id=${row.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setRows((list) => list.filter((r) => r.id !== row.id));
    } catch {
      setError(isAr ? "المسح ما تمّش. جرّب مرة تانية." : "Not deleted. Try again.");
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div>
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-[var(--color-ceramic)]">
          {isAr ? `عدد المشتركين: ${rows.length}` : `Subscribers: ${rows.length}`}
        </h2>
        <Button type="button" variant="outline" onClick={copyAll} disabled={rows.length === 0}>
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? (isAr ? "اتنسخت" : "Copied") : (isAr ? "نسخ كل الإيميلات" : "Copy all emails")}
        </Button>
      </div>

      {error && <p role="alert" className="mb-4 text-sm text-status-danger">{error}</p>}

      {rows.length === 0 ? (
        <p className="py-10 text-center text-sm text-[var(--color-slate)]">
          {isAr ? "لسه محدش اشترك." : "No subscribers yet."}
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-start">{isAr ? "الإيميل" : "Email"}</TableHead>
              <TableHead className="text-start">{isAr ? "لغة الموقع" : "Site language"}</TableHead>
              <TableHead className="text-start">{isAr ? "تاريخ الاشتراك" : "Signed up"}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="font-medium text-[var(--color-ceramic)]"><bdi>{row.email}</bdi></TableCell>
                <TableCell>{row.locale === "ar" ? (isAr ? "عربي" : "Arabic") : (isAr ? "إنجليزي" : "English")}</TableCell>
                <TableCell>{formatDateTime(row.created_at, locale)}</TableCell>
                <TableCell className="text-end">
                  <button
                    type="button"
                    onClick={() => remove(row)}
                    disabled={deleting !== null}
                    aria-label={isAr ? `مسح ${row.email}` : `Delete ${row.email}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--color-slate)] transition hover:bg-red-50 hover:text-red-500 disabled:opacity-50"
                  >
                    {deleting === row.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  </button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
