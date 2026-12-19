import React, { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import {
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { AnalyzeResponse, SentimentLabel } from "@/types/sentiment";

const SENTIMENT_COLORS: Record<SentimentLabel, string> = {
  Positive: "#059669",
  Neutral: "#D97706",
  Negative: "#DC2626",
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

  const toggleSentiment = (label: SentimentLabel) => {
    setSelectedSentiments((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const filteredRows = useMemo(() => {
    const active = selectedSentiments.length > 0 ? selectedSentiments : ["Positive", "Neutral", "Negative"];
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (!active.includes(r.predicted_sentiment)) return false;
      if (q && !r.review_text.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, search, selectedSentiments]);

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

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Sentiment results</h2>
        <p className="text-xs text-muted-foreground">
          Dataset: <code className="font-mono">{dataset_name}</code> · Review column:{" "}
          <code className="font-mono">{schema.text_col}</code>
        </p>
      </div>

      {/* Primary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Total reviews</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">
              {summary.total_rows.toLocaleString()}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Positive share</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">{summary.positive_share}%</div>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {summary.positive_count.toLocaleString()} reviews
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Negative share</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">{summary.negative_share}%</div>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {summary.negative_count.toLocaleString()} reviews
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription>ML / VADER agreement</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">{summary.agreement}%</div>
            <p className="mt-0.5 text-xs text-muted-foreground">Cross-engine concordance</p>
          </CardContent>
        </Card>
      </div>

      {/* Secondary KPIs */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Mean confidence</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">{summary.mean_confidence}%</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Neutral share</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">{summary.neutral_share}%</div>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {summary.neutral_count.toLocaleString()} reviews
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription>
              {metrics ? "Hold-out accuracy" : "Mean VADER compound"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">
              {metrics
                ? `${(metrics.accuracy * 100).toFixed(2)}%`
                : `${summary.mean_vader_compound >= 0 ? "+" : ""}${summary.mean_vader_compound.toFixed(3)}`}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Predicted sentiment mix</CardTitle>
            <CardDescription>Distribution across Hybrid Ensemble predictions</CardDescription>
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
                    innerRadius={62}
                    outerRadius={94}
                    paddingAngle={2}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.sentiment} fill={SENTIMENT_COLORS[entry.sentiment]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: "8px",
                      fontSize: "12px",
                      border: "1px solid var(--border)",
                      backgroundColor: "var(--card)",
                      color: "var(--foreground)",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex items-center justify-center gap-5 text-xs">
              {pieData.map((entry) => (
                <div key={entry.sentiment} className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: SENTIMENT_COLORS[entry.sentiment] }}
                  />
                  <span className="text-muted-foreground">{entry.sentiment}</span>
                  <span className="font-medium tabular-nums">{entry.count.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              {summary.rating_distribution ? "Rating distribution" : "Confidence distribution"}
            </CardTitle>
            <CardDescription>
              {summary.rating_distribution
                ? "Star rating breakdown colored by sentiment polarity"
                : "Model probability confidence bins across scored reviews"}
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
                    <Tooltip
                      contentStyle={{
                        borderRadius: "8px",
                        fontSize: "12px",
                        border: "1px solid var(--border)",
                        backgroundColor: "var(--card)",
                        color: "var(--foreground)",
                      }}
                    />
                    <Bar dataKey="count" radius={[5, 5, 0, 0]}>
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
                    <Tooltip
                      contentStyle={{
                        borderRadius: "8px",
                        fontSize: "12px",
                        border: "1px solid var(--border)",
                        backgroundColor: "var(--card)",
                        color: "var(--foreground)",
                      }}
                    />
                    <Bar dataKey="Positive" stackId="a" fill={SENTIMENT_COLORS.Positive} />
                    <Bar dataKey="Neutral" stackId="a" fill={SENTIMENT_COLORS.Neutral} />
                    <Bar dataKey="Negative" stackId="a" fill={SENTIMENT_COLORS.Negative} radius={[4, 4, 0, 0]} />
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Export bar */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold">Export scored dataset</h3>
            <p className="text-xs text-muted-foreground">
              Download every row annotated with ML sentiment, confidence score, and VADER scores.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="h-3.5 w-3.5" />
              Download CSV
            </Button>
            <Button variant="outline" size="sm" onClick={exportJson}>
              <Download className="h-3.5 w-3.5" />
              Download JSON
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Scored reviews explorer */}
      <Card>
        <CardHeader>
          <CardTitle>Scored reviews explorer</CardTitle>
          <CardDescription>
            Showing {Math.min(pageSize, filteredRows.length).toLocaleString()} of{" "}
            {filteredRows.length.toLocaleString()} matching reviews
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
                placeholder="Filter reviews by keyword..."
                className="h-9 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring"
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
                      "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {lbl}
                  </button>
                );
              })}

              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="h-8 rounded-md border border-border bg-card px-2 text-xs text-foreground outline-none"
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

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5 font-medium">Review text</th>
                  {rows.some((r) => r.actual_label !== null) && (
                    <th className="px-3 py-2.5 font-medium">Actual</th>
                  )}
                  <th className="px-3 py-2.5 font-medium">ML sentiment</th>
                  <th className="px-3 py-2.5 font-medium">Confidence</th>
                  <th className="px-3 py-2.5 font-medium">VADER</th>
                  <th className="px-3 py-2.5 font-medium text-right">Words</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredRows.slice(0, pageSize).map((row) => (
                  <tr key={row.id} className="hover:bg-muted/30">
                    <td className="max-w-md px-3 py-2.5 text-foreground">
                      <p className="line-clamp-2 leading-relaxed">{row.review_text}</p>
                    </td>
                    {rows.some((r) => r.actual_label !== null) && (
                      <td className="whitespace-nowrap px-3 py-2.5">
                        {row.actual_label ? (
                          <Badge variant={sentimentBadgeVariant(row.actual_label)}>
                            {row.actual_label}
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </td>
                    )}
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <Badge variant={sentimentBadgeVariant(row.predicted_sentiment)}>
                        {row.predicted_sentiment}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${Math.round(row.confidence * 100)}%` }}
                          />
                        </div>
                        <span>{(row.confidence * 100).toFixed(0)}%</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">
                      <span className="text-muted-foreground">
                        {row.vader_sentiment} ({row.vader_compound >= 0 ? "+" : ""}
                        {row.vader_compound.toFixed(2)})
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                      {row.words}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
