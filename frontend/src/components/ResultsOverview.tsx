import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, Eye, Search, X } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AnimatedNumber } from "@/components/ui/ai-elements";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { AnalyzeResponse, ScoredRow, SentimentLabel } from "@/types/sentiment";

const SENTIMENT_COLORS: Record<SentimentLabel, string> = {
  Positive: "#10B981",
  Neutral: "#F59E0B",
  Negative: "#F43F5E",
};

function sentimentBadgeVariant(label: string): "positive" | "neutral" | "negative" | "secondary" {
  if (label === "Positive") return "positive";
  if (label === "Neutral") return "neutral";
  if (label === "Negative") return "negative";
  return "secondary";
}

interface ResultsOverviewProps {
  data: AnalyzeResponse;
}

export function ResultsOverview({ data }: ResultsOverviewProps) {
  const { summary, metrics, rows, dataset_name, schema } = data;
  const [search, setSearch] = useState("");
  const [selectedSentiments, setSelectedSentiments] = useState<SentimentLabel[]>([
    "Positive",
    "Neutral",
    "Negative",
  ]);
  const [pageSize, setPageSize] = useState(15);
  const [inspectedRow, setInspectedRow] = useState<ScoredRow | null>(null);

  const toggleSentiment = (label: SentimentLabel) => {
    setSelectedSentiments((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const filteredRows = useMemo(() => {
    const active =
      selectedSentiments.length > 0 ? selectedSentiments : ["Positive", "Neutral", "Negative"];
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (!active.includes(r.predicted_sentiment)) return false;
      if (q && !r.review_text.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, search, selectedSentiments]);

  // Real trend series across review buckets (downsampled up to 30 points for smooth line/area chart)
  const trendSeries = useMemo(() => {
    if (rows.length === 0) return [];
    const bucketCount = Math.min(24, rows.length);
    const step = Math.max(1, Math.floor(rows.length / bucketCount));
    const points = [];
    for (let i = 0; i < rows.length; i += step) {
      const slice = rows.slice(i, i + step);
      const avgConf =
        (slice.reduce((acc, r) => acc + r.confidence, 0) / slice.length) * 100;
      const avgVader =
        ((slice.reduce((acc, r) => acc + r.vader_compound, 0) / slice.length + 1) / 2) * 100;
      points.push({
        index: `#${i + 1}`,
        confidence: Number(avgConf.toFixed(1)),
        vaderIndex: Number(avgVader.toFixed(1)),
      });
    }
    return points;
  }, [rows]);

  const exportCsv = () => {
    const headers = [
      "id",
      "review_text",
      ...(rows.some((r) => r.actual_label !== null) ? ["actual_label"] : []),
      "predicted_sentiment",
      "confidence",
      "vader_sentiment",
      "vader_compound",
      "words",
    ];
    const escape = (v: unknown) => {
      const s = v === null || v === undefined ? "" : String(v);
      return `"${s.replace(/"/g, '""')}"`;
    };
    const csvLines = [
      headers.join(","),
      ...rows.map((r) => headers.map((h) => escape(r[h as keyof typeof r])).join(",")),
    ];
    const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `scored_${dataset_name.replace(/\.[^.]+$/, "")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(rows, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `scored_${dataset_name.replace(/\.[^.]+$/, "")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const pieData = summary.sentiment_mix.filter((d) => d.count > 0);
  const tooltipStyle = {
    borderRadius: "12px",
    fontSize: "12px",
    border: "1px solid var(--border)",
    backgroundColor: "var(--card)",
    color: "var(--foreground)",
    boxShadow: "0 12px 30px -8px rgba(0,0,0,0.45)",
  };

  return (
    <div className="space-y-6">
      {/* Header + Export */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">Analytics Overview</h2>
          <p className="text-xs text-muted-foreground">
            Source: <code className="font-mono text-foreground">{dataset_name}</code> · Column:{" "}
            <code className="font-mono text-foreground">{schema.text_col}</code>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
          <Button variant="outline" size="sm" onClick={exportJson}>
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </Button>
        </div>
      </div>

      {/* Primary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-violet-500 to-indigo-500" />
          <p className="text-xs font-medium text-muted-foreground">Total Analyzed</p>
          <div className="mt-2 font-display text-3xl font-bold">
            <AnimatedNumber value={summary.total_rows} />
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">Validated entries</p>
        </Card>

        <Card className="p-5 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-emerald-500 to-teal-400" />
          <p className="text-xs font-medium text-muted-foreground">Positive Share</p>
          <div className="mt-2 font-display text-3xl font-bold text-emerald-500">
            <AnimatedNumber value={summary.positive_share} decimals={1} suffix="%" />
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
            {summary.positive_count.toLocaleString()} positive
          </p>
        </Card>

        <Card className="p-5 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-rose-500 to-pink-500" />
          <p className="text-xs font-medium text-muted-foreground">Negative Share</p>
          <div className="mt-2 font-display text-3xl font-bold text-rose-500">
            <AnimatedNumber value={summary.negative_share} decimals={1} suffix="%" />
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
            {summary.negative_count.toLocaleString()} negative
          </p>
        </Card>

        <Card className="p-5 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-cyan-400 to-blue-500" />
          <p className="text-xs font-medium text-muted-foreground">
            {metrics ? "Hold-out Accuracy" : "ML / VADER Agreement"}
          </p>
          <div className="mt-2 font-display text-3xl font-bold">
            <AnimatedNumber
              value={metrics ? metrics.accuracy * 100 : summary.agreement}
              decimals={1}
              suffix="%"
            />
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
            Mean confidence {summary.mean_confidence}%
          </p>
        </Card>
      </div>

      {/* Visualizations Grid */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Donut Chart */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Sentiment Polarity Mix</CardTitle>
            <CardDescription>Hybrid Ensemble classification breakdown</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="count"
                    nameKey="sentiment"
                    cx="50%"
                    cy="50%"
                    innerRadius={64}
                    outerRadius={94}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.sentiment} fill={SENTIMENT_COLORS[entry.sentiment]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-xs">
              {pieData.map((entry) => (
                <div key={entry.sentiment} className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: SENTIMENT_COLORS[entry.sentiment] }}
                  />
                  <span className="text-muted-foreground">{entry.sentiment}</span>
                  <span className="font-semibold tabular-nums">{entry.count.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Rating or Confidence Distribution */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>
              {summary.rating_distribution ? "Star Rating Breakdown" : "Confidence Distribution"}
            </CardTitle>
            <CardDescription>
              {summary.rating_distribution
                ? "Ground-truth ratings mapped to sentiment polarity"
                : "Probability confidence histogram across analyzed entries"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                {summary.rating_distribution ? (
                  <BarChart data={summary.rating_distribution}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="rating" tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                    <YAxis tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {summary.rating_distribution.map((entry) => (
                        <Cell key={entry.rating} fill={SENTIMENT_COLORS[entry.polarity]} />
                      ))}
                    </Bar>
                  </BarChart>
                ) : (
                  <BarChart data={summary.confidence_histogram}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="bin" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                    <YAxis tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="Positive" stackId="a" fill={SENTIMENT_COLORS.Positive} />
                    <Bar dataKey="Neutral" stackId="a" fill={SENTIMENT_COLORS.Neutral} />
                    <Bar
                      dataKey="Negative"
                      stackId="a"
                      fill={SENTIMENT_COLORS.Negative}
                      radius={[5, 5, 0, 0]}
                    />
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Smooth Trend Line / Area Chart across dataset sequence */}
      {trendSeries.length > 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Confidence & Lexicon Trajectory</CardTitle>
            <CardDescription>
              Model confidence (%) vs. normalized VADER polarity across sequential segments
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendSeries}>
                  <defs>
                    <linearGradient id="confGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="vaderGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22D3EE" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#22D3EE" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="index" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey="confidence"
                    name="Model Confidence (%)"
                    stroke="#8B5CF6"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#confGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="vaderIndex"
                    name="VADER Polarity Index"
                    stroke="#22D3EE"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#vaderGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Scored Reviews Explorer */}
      <Card>
        <CardHeader>
          <CardTitle>Scored Reviews Explorer</CardTitle>
          <CardDescription>
            Showing {Math.min(pageSize, filteredRows.length).toLocaleString()} of{" "}
            {filteredRows.length.toLocaleString()} matching entries
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search reviews by keyword..."
                className="h-9 w-full rounded-xl border border-border bg-background/60 pl-9 pr-3 text-sm outline-none focus:border-violet-500/60 focus:ring-2 focus:ring-violet-500/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(["Positive", "Neutral", "Negative"] as SentimentLabel[]).map((lbl) => {
                const active = selectedSentiments.includes(lbl);
                return (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => toggleSentiment(lbl)}
                    className={cn(
                      "rounded-lg border px-2.5 py-1 text-xs font-medium transition-all cursor-pointer",
                      active
                        ? "border-violet-500/50 bg-violet-500/15 text-foreground"
                        : "border-border bg-transparent text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {lbl}
                  </button>
                );
              })}

              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="h-8 rounded-lg border border-border bg-card px-2.5 text-xs text-foreground outline-none"
                aria-label="Preview rows"
              >
                {[10, 15, 25, 50].map((n) => (
                  <option key={n} value={n}>
                    {n} rows
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Review Text</th>
                  {rows.some((r) => r.actual_label !== null) && (
                    <th className="px-3.5 py-2.5 font-medium">Actual</th>
                  )}
                  <th className="px-3.5 py-2.5 font-medium">ML Sentiment</th>
                  <th className="px-3.5 py-2.5 font-medium">Confidence</th>
                  <th className="px-3.5 py-2.5 font-medium">VADER</th>
                  <th className="px-3.5 py-2.5 font-medium text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filteredRows.slice(0, pageSize).map((row) => (
                  <tr key={row.id} className="hover:bg-accent/40 transition-colors">
                    <td className="max-w-md px-3.5 py-2.5 text-foreground">
                      <p className="line-clamp-2 leading-relaxed">{row.review_text}</p>
                    </td>
                    {rows.some((r) => r.actual_label !== null) && (
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        {row.actual_label ? (
                          <Badge variant={sentimentBadgeVariant(row.actual_label)}>
                            {row.actual_label}
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </td>
                    )}
                    <td className="whitespace-nowrap px-3.5 py-2.5">
                      <Badge variant={sentimentBadgeVariant(row.predicted_sentiment)}>
                        {row.predicted_sentiment}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 tabular-nums">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-violet-500 to-indigo-400"
                            style={{ width: `${Math.round(row.confidence * 100)}%` }}
                          />
                        </div>
                        <span>{(row.confidence * 100).toFixed(0)}%</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 tabular-nums text-muted-foreground">
                      {row.vader_sentiment} ({row.vader_compound >= 0 ? "+" : ""}
                      {row.vader_compound.toFixed(2)})
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setInspectedRow(row)}
                        className="h-7 px-2"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Animated Modal for Full Row Inspection */}
      <AnimatePresence>
        {inspectedRow && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setInspectedRow(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-panel-elevated w-full max-w-lg rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Badge variant={sentimentBadgeVariant(inspectedRow.predicted_sentiment)}>
                    {inspectedRow.predicted_sentiment}
                  </Badge>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {(inspectedRow.confidence * 100).toFixed(1)}% confidence
                  </span>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setInspectedRow(null)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-sm leading-relaxed text-foreground">{inspectedRow.review_text}</p>
              <div className="flex flex-wrap gap-3 border-t border-border pt-3 text-xs text-muted-foreground tabular-nums">
                <span>VADER: {inspectedRow.vader_sentiment}</span>
                <span>·</span>
                <span>
                  Compound: {inspectedRow.vader_compound >= 0 ? "+" : ""}
                  {inspectedRow.vader_compound.toFixed(3)}
                </span>
                <span>·</span>
                <span>{inspectedRow.words} words</span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
