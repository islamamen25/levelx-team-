"use client";

import { useState, useCallback, useTransition } from "react";
import { Loader2, Save, CheckCircle2, AlertCircle, Palette, LayoutGrid, Truck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ThemeEditor, type ThemeConfig } from "@/components/admin/theme-editor";
import { SectionManager, type PageSection } from "@/components/admin/section-manager";
import { DeliveryEditor } from "@/components/admin/delivery-editor";
import { WarrantySelect } from "@/components/admin/warranty-select";
import type { DeliveryConfig } from "@/lib/delivery";

// ── Types ─────────────────────────────────────────────────────────────────────
interface StoreConfig {
  theme:    ThemeConfig;
  layout:   PageSection[];
  delivery: DeliveryConfig;
  /** Store default warranty in months; undefined ⇒ migration 0011 not applied yet. */
  warrantyMonths?: number | null;
}

type SaveStatus = "idle" | "saving" | "saved" | "error";

// ── Component ─────────────────────────────────────────────────────────────────
export function BuilderClient({ initial }: { initial: StoreConfig }) {
  const [config, setConfig]     = useState<StoreConfig>(initial);
  const [status, setStatus]     = useState<SaveStatus>("idle");
  const [isDirty, setIsDirty]   = useState(false);
  const [, startTransition]     = useTransition();

  const updateLayout = useCallback((layout: PageSection[]) => {
    setConfig((c) => ({ ...c, layout }));
    setIsDirty(true);
    setStatus("idle");
  }, []);

  const ar = useLocale() === "ar";
  const tNav = useTranslations("nav");
  const updateTheme = useCallback((patch: Partial<ThemeConfig>) => {
    setConfig((c) => ({ ...c, theme: { ...c.theme, ...patch } }));
    setIsDirty(true);
    setStatus("idle");
  }, []);

  const updateDelivery = useCallback((delivery: DeliveryConfig) => {
    setConfig((c) => ({ ...c, delivery }));
    setIsDirty(true);
    setStatus("idle");
  }, []);

  // The default-warranty column arrives with migration 0011. Until then the control is
  // shown disabled and the save leaves the key out, so it can't fail the whole save.
  const warrantyReady = initial.warrantyMonths !== undefined;
  const updateWarranty = useCallback((warrantyMonths: number | null) => {
    setConfig((c) => ({ ...c, warrantyMonths }));
    setIsDirty(true);
    setStatus("idle");
  }, []);

  const save = async () => {
    setStatus("saving");
    try {
      const res = await fetch("/api/admin/store-config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          theme: config.theme,
          layout: config.layout,
          delivery: config.delivery,
          ...(warrantyReady ? { warranty_months: config.warrantyMonths ?? null } : {}),
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      setStatus("saved");
      setIsDirty(false);
      startTransition(() => {
        setTimeout(() => setStatus("idle"), 3000);
      });
    } catch {
      setStatus("error");
    }
  };

  const StatusIcon = () => {
    if (status === "saving") return <Loader2 className="h-4 w-4 animate-spin" />;
    if (status === "saved")  return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
    if (status === "error")  return <AlertCircle className="h-4 w-4 text-red-500" />;
    return null;
  };

  return (
    <div className="space-y-6">
      {/* ── Save Bar ── */}
      <div className={[
        "flex items-center justify-between rounded-2xl border px-5 py-3.5 transition-all",
        isDirty
          ? "bg-amber-50 border-amber-200"
          : status === "saved"
            ? "bg-emerald-50 border-emerald-200"
            : "bg-white border-gray-100",
      ].join(" ")}>
        <div className="flex items-center gap-2.5">
          <StatusIcon />
          <span className="text-sm font-semibold text-[var(--color-ceramic)]">
            {status === "saving" && "Saving changes…"}
            {status === "saved"  && "All changes saved to Supabase ✓"}
            {status === "error"  && "Save failed — please try again"}
            {status === "idle" && isDirty  && "You have unsaved changes"}
            {status === "idle" && !isDirty && "Storefront configuration"}
          </span>
        </div>
        <Button
          onClick={save}
          disabled={status === "saving" || (!isDirty && status !== "error")}
          className={[
            "h-9 px-5 text-sm font-semibold transition-all",
            isDirty || status === "error"
              ? "bg-[var(--color-ceramic)] text-white hover:bg-[var(--color-ceramic)]/90"
              : "bg-gray-100 text-gray-400 cursor-not-allowed",
          ].join(" ")}>
          {status === "saving" ? (
            <><Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />Saving…</>
          ) : (
            <><Save className="h-3.5 w-3.5 mr-2" />Save Changes</>
          )}
        </Button>
      </div>

      {/* ── Bento Grid: Theme + Sections ── */}
      <Tabs defaultValue="theme">
        <TabsList className="mb-6 bg-[var(--color-obsidian)] rounded-xl p-1 h-auto gap-1">
          <TabsTrigger value="theme"
            className="flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold
              data-active:bg-white data-active:shadow-sm data-active:text-[var(--color-ceramic)]
              text-[var(--color-slate)]">
            <Palette className="h-4 w-4" />
            Theme Settings
          </TabsTrigger>
          <TabsTrigger value="sections"
            className="flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold
              data-active:bg-white data-active:shadow-sm data-active:text-[var(--color-ceramic)]
              text-[var(--color-slate)]">
            <LayoutGrid className="h-4 w-4" />
            Section Manager
            <span className="ml-1 rounded-full bg-[var(--color-action)] px-2 py-0.5 text-[10px] font-bold text-white">
              {config.layout.filter((s) => s.visible).length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="delivery"
            className="flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold
              data-active:bg-white data-active:shadow-sm data-active:text-[var(--color-ceramic)]
              text-[var(--color-slate)]">
            <Truck className="h-4 w-4" />
            Delivery &amp; warranty
          </TabsTrigger>
        </TabsList>

        {/* ── Theme Settings Tab ── */}
        <TabsContent value="theme">
          <div className="mb-4 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-[var(--color-ceramic)]">
              {ar ? "المثال المكتوب في خانة البحث" : "Search bar example"}
            </h2>
            <p className="mb-4 mt-0.5 text-xs text-[var(--color-slate)]">
              {ar
                ? "الكلام اللي العميل بيشوفه في خانة البحث قبل ما يكتب. اكتب ماركات أو منتجات عندك فعلًا. لو سبتها فاضية هيظهر النص الأساسي."
                : "What customers see in the search bar before they type. Name brands or products you really sell. Empty: the built-in text."}
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {([
                ["search_hint_ar", ar ? "في الموقع العربي" : "Arabic site", "rtl", "ابحث عن أنكر، باور بانك..."],
                ["search_hint_en", ar ? "في الموقع الإنجليزي" : "English site", "ltr", "Search for Anker, power bank..."],
              ] as const).map(([key, label, dir, example]) => (
                <div key={key} className="space-y-1.5">
                  <label htmlFor={key} className="text-xs font-semibold text-[var(--color-ceramic)]">{label}</label>
                  <Input
                    id={key}
                    dir={dir}
                    maxLength={60}
                    placeholder={key.endsWith(ar ? "ar" : "en") ? tNav("searchPlaceholder") : example}
                    value={config.theme[key] ?? ""}
                    onChange={(e) => updateTheme({ [key]: e.target.value })}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="mb-6">
              <h2 className="text-base font-bold text-[var(--color-ceramic)]">Theme & Brand Colours</h2>
              <p className="text-xs text-[var(--color-slate)] mt-0.5">
                The brand colours are fixed. This tab shows them for reference.
              </p>
            </div>
            <ThemeEditor />
          </div>
        </TabsContent>

        {/* ── Section Manager Tab ── */}
        <TabsContent value="sections">
          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="mb-6">
              <h2 className="text-base font-bold text-[var(--color-ceramic)]">Home Page Sections</h2>
              <p className="text-xs text-[var(--color-slate)] mt-0.5">
                Reorder with arrows, toggle visibility with the eye icon, or add custom sections.
              </p>
            </div>
            <SectionManager value={config.layout} onChange={updateLayout} />
          </div>
        </TabsContent>

        {/* ── Delivery Tab ── */}
        <TabsContent value="delivery">
          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="mb-6">
              <h2 className="text-base font-bold text-[var(--color-ceramic)]">Delivery Fees</h2>
              <p className="text-xs text-[var(--color-slate)] mt-0.5">
                Set a store-wide rule and optional per-governorate prices. Applied at checkout instantly after saving.
              </p>
            </div>
            <DeliveryEditor value={config.delivery} onChange={updateDelivery} />
          </div>

          <div className="mt-4 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="mb-4">
              <h2 className="text-base font-bold text-[var(--color-ceramic)]">Default warranty</h2>
              <p className="text-xs text-[var(--color-slate)] mt-0.5">
                Shown on the product page of every product that has no warranty of its own. Set a
                product&apos;s own period in Catalog → product → Basic info → Warranty, or in the
                <code className="mx-1 rounded bg-gray-50 px-1 font-mono text-[11px]">warranty_months</code>
                column of the products table (12 = 1 year).
              </p>
            </div>
            <div className="max-w-xs space-y-1.5">
              <label htmlFor="default-warranty" className="text-xs font-semibold text-[var(--color-ceramic)]">
                Default period
              </label>
              <WarrantySelect
                id="default-warranty"
                value={config.warrantyMonths ?? null}
                onChange={updateWarranty}
                emptyLabel="No default"
                disabled={!warrantyReady}
              />
              <p className="text-[11px] leading-snug text-[var(--color-slate)]">
                {warrantyReady
                  ? "No default: a product without its own period shows \"Warranty on most devices\" with no length."
                  : "Needs a database update (migration 0011) before it can be saved."}
              </p>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* ── Bento Preview Cards ── */}
      <div className="grid grid-cols-3 gap-4">
        {/* Colour tokens summary */}
        <div className="col-span-1 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
          <p className="text-xs font-bold text-[var(--color-ceramic)] mb-3">Active Tokens</p>
          <div className="space-y-2">
            {(["primary", "secondary", "accent", "surface"] as const).map((key) => (
              <div key={key} className="flex items-center gap-2.5">
                <div className="h-5 w-5 rounded-md ring-1 ring-black/10 shrink-0"
                  style={{ backgroundColor: config.theme[key] }} />
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-semibold text-[var(--color-ceramic)] capitalize">{key}</p>
                  <p className="text-[10px] font-mono text-[var(--color-slate)]">{config.theme[key]}</p>
                </div>
              </div>
            ))}
            <div className="flex items-center gap-2.5 pt-1">
              <div className="h-5 w-5 rounded-md bg-gray-100 shrink-0 flex items-center justify-center">
                <div className="h-3 w-3 border-2 border-gray-400" style={{ borderRadius: config.theme.radius }} />
              </div>
              <div>
                <p className="text-[10px] font-semibold text-[var(--color-ceramic)]">Radius</p>
                <p className="text-[10px] font-mono text-[var(--color-slate)]">{config.theme.radius}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Section order summary */}
        <div className="col-span-2 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
          <p className="text-xs font-bold text-[var(--color-ceramic)] mb-3">Page Layout Preview</p>
          <div className="space-y-1.5">
            {[...config.layout]
              .sort((a, b) => a.order - b.order)
              .map((section, idx) => (
                <div key={section.id}
                  className={[
                    "flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-xs",
                    section.visible
                      ? "bg-[var(--color-obsidian)]"
                      : "opacity-40",
                  ].join(" ")}>
                  <span className="w-4 text-center text-[10px] font-bold text-gray-300">{idx + 1}</span>
                  <div className="h-3 flex-1 rounded-sm"
                    style={{ backgroundColor: section.visible ? config.theme.primary + "30" : "#e5e7eb" }} />
                  <span className="font-medium text-[var(--color-ceramic)] w-28 truncate">{section.label}</span>
                  <span className={`text-[10px] font-semibold ${section.visible ? "text-emerald-500" : "text-gray-300"}`}>
                    {section.visible ? "●" : "○"}
                  </span>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}
