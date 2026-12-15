"use client";

import { useTranslations } from "next-intl";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Cell } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { RETURNS_DATA } from "@/lib/mock-dashboard";

const chartConfig: ChartConfig = {
  returnRate: { label: "Return Rate %", color: "var(--color-status-warning)" },
};

function getBarColor(rate: number) {
  if (rate >= 5) return "var(--color-status-danger)";
  if (rate >= 4) return "var(--color-status-warning)";
  return "var(--color-status-success)";
}

export function ReturnsChart() {
  const t = useTranslations("dashboard");

  return (
    <div className="rounded-2xl border border-[var(--color-iron)] bg-white p-5 shadow-sm">
      <h3 className="mb-4 text-sm font-bold text-[var(--color-ceramic)]">{t("charts.returns")}</h3>
      <div dir="ltr">
        <ChartContainer config={chartConfig} className="h-[260px] w-full">
          <BarChart data={RETURNS_DATA} layout="vertical" margin={{ top: 5, right: 20, left: 80, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-subtle)" horizontal={false} />
            <XAxis
              type="number"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: "var(--color-text-muted)" }}
              tickFormatter={(v) => `${v}%`}
            />
            <YAxis
              dataKey="name"
              type="category"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fill: "var(--color-text-muted)" }}
              width={75}
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar dataKey="returnRate" radius={[0, 4, 4, 0]}>
              {RETURNS_DATA.map((entry, i) => (
                <Cell key={i} fill={getBarColor(entry.returnRate)} />
              ))}
            </Bar>
          </BarChart>
        </ChartContainer>
      </div>
    </div>
  );
}
