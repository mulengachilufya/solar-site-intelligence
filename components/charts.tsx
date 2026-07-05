"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MonthlyValue } from "@/lib/types";

// Chart mark colors — validated against the dark card surface (#141e29)
// for lightness band, chroma, CVD separation and 3:1 contrast.
export const MARK = {
  solar: "#bd7a12",
  water: "#3f8fd2",
  good: "#3da06b",
  bad: "#cf5a4e",
  neutral: "#71889c",
};

const AXIS = { fontSize: 10, fill: "#71889c" };
const GRID = "#243447";

const tooltipStyle = {
  contentStyle: {
    background: "#0f1720",
    border: "1px solid #33465c",
    borderRadius: 8,
    fontSize: 12,
    color: "#e6edf3",
  },
  labelStyle: { color: "#9db0c0" },
  cursor: { fill: "rgba(157,176,192,0.08)" },
} as const;

/** Monthly bar chart (single series — title carries identity, no legend). */
export function MonthlyBars({
  data,
  color = MARK.solar,
  unit,
  height = 180,
}: {
  data: MonthlyValue[];
  color?: string;
  unit: string;
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 6, right: 4, left: -18, bottom: 0 }} barCategoryGap="22%">
        <CartesianGrid stroke={GRID} strokeDasharray="0" vertical={false} />
        <XAxis dataKey="month" tick={AXIS} axisLine={{ stroke: GRID }} tickLine={false} interval={0} />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} width={46} />
        <Tooltip
          {...tooltipStyle}
          formatter={(v: number | string) => [`${v} ${unit}`, ""]}
          separator=""
        />
        <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} maxBarSize={26} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Monthly line chart (single series). */
export function MonthlyLine({
  data,
  color = MARK.neutral,
  unit,
  height = 180,
}: {
  data: MonthlyValue[];
  color?: string;
  unit: string;
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="month" tick={AXIS} axisLine={{ stroke: GRID }} tickLine={false} interval={0} />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} width={46} domain={["auto", "auto"]} />
        <Tooltip
          {...tooltipStyle}
          formatter={(v: number | string) => [`${v} ${unit}`, ""]}
          separator=""
        />
        <Line
          type="monotone"
          dataKey="value"
          stroke={color}
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4, strokeWidth: 2, stroke: "#141e29" }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** W→E elevation cross-section. */
export function ElevationProfile({
  data,
  height = 190,
}: {
  data: { distanceKm: number; elevation: number }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 6, right: 8, left: -8, bottom: 12 }}>
        <defs>
          <linearGradient id="elevFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#71889c" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#71889c" stopOpacity={0.04} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis
          dataKey="distanceKm"
          tick={AXIS}
          axisLine={{ stroke: GRID }}
          tickLine={false}
          label={{ value: "km (W → E)", position: "insideBottom", offset: -8, fontSize: 10, fill: "#71889c" }}
        />
        <YAxis
          tick={AXIS}
          axisLine={false}
          tickLine={false}
          width={52}
          domain={["auto", "auto"]}
          unit=" m"
        />
        <Tooltip
          {...tooltipStyle}
          formatter={(v: number | string) => [`${v} m`, ""]}
          labelFormatter={(l) => `${l} km from west edge`}
          separator=""
        />
        <Area
          type="monotone"
          dataKey="elevation"
          stroke="#9db0c0"
          strokeWidth={2}
          fill="url(#elevFill)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Horizontal score-breakdown bars: magnitude of one measure per component. */
export function BreakdownBars({
  data,
  height = 200,
}: {
  data: { label: string; score: number; weight: number }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 0, right: 34, left: 8, bottom: 0 }}
        barCategoryGap="30%"
      >
        <CartesianGrid stroke={GRID} horizontal={false} />
        <XAxis type="number" domain={[0, 100]} tick={AXIS} axisLine={false} tickLine={false} />
        <YAxis
          type="category"
          dataKey="label"
          tick={{ ...AXIS, fill: "#9db0c0", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          width={132}
        />
        <Tooltip
          {...tooltipStyle}
          formatter={(v: number | string, _n, entry) => [
            `${v}/100 · weight ${Math.round(((entry?.payload?.weight ?? 0) as number) * 100)}%`,
            "",
          ]}
          separator=""
        />
        <Bar dataKey="score" radius={[0, 4, 4, 0]} maxBarSize={14} label={{ position: "right", fontSize: 10, fill: "#9db0c0" }}>
          {data.map((d) => (
            <Cell
              key={d.label}
              fill={d.score >= 70 ? MARK.good : d.score >= 45 ? MARK.solar : MARK.bad}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
