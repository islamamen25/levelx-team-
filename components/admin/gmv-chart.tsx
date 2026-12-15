"use client";

import { useTranslations } from "next-intl";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Line } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { MONTHLY_DATA } from "@/lib/mock-dashboard";

const chartConfig: ChartConfig = {
  revenue: { label: "Revenue", color: "var(--color-action)" },
  target:  { label: "Target",  color: "var(--color-border-strong)" },
};

export function GmvChart() {
  const t = useTranslations("dashboard");

  return (
    <div className="rounded-2xl border border-[var(--color-iron)] bg-white p-5 shadow-sm">
      <h3 className="mb-4 text-sm font-bold text-[var(--color-ceramic)]">{t("charts.gmv")}</h3>
      <div dir="ltr">
        <ChartContainer config={chartConfig} className="h-[260px] w-full">
          <AreaChart data={MONTHLY_DATA} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-subtle)" vertical={false} />
            <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--color-text-muted)" }} />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: "var(--color-text-muted)" }}
              tickFormatter={(v) => `${(v / 1000).toFixed(0)}k EGP`}
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            {/* Flat fill, no gradient (brand rule, 2026-12-14). */}
            <Area
              dataKey="revenue"
              type="monotone"
              fill="var(--color-action)"
              fillOpacity={0.06}
              stroke="var(--color-action)"
              strokeWidth={2}
            />
            <Line
              dataKey="target"
              type="monotone"
              stroke="var(--color-border-strong)"
              strokeWidth={1.5}
              strokeDasharray="5 5"
              dot={false}
            />
          </AreaChart>
        </ChartContainer>
      </div>
    </div>
  );
}
