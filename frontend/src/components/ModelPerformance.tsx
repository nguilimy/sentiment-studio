import React from "react";
import { motion } from "framer-motion";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AnimatedNumber } from "@/components/ui/ai-elements";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { AnalyzeResponse, SentimentLabel } from "@/types/sentiment";

function badgeVariant(label: string): "positive" | "neutral" | "negative" | "secondary" {
  if (label === "Positive") return "positive";
  if (label === "Neutral") return "neutral";
  if (label === "Negative") return "negative";
  return "secondary";
}

const FEATURE_BAR_COLORS: Record<SentimentLabel, string> = {
  Positive: "from-emerald-500 to-teal-400",
  Neutral: "from-amber-500 to-orange-400",
  Negative: "from-rose-500 to-pink-500",
};

interface ModelPerformanceProps {
  data: AnalyzeResponse;
}

export function ModelPerformance({ data }: ModelPerformanceProps) {
  const { metrics, summary, dataset_name } = data;
  const tooltipStyle = {
    borderRadius: "12px",
    fontSize: "12px",
    border: "1px solid var(--border)",
    backgroundColor: "var(--card)",
    color: "var(--foreground)",
  };

  if (!metrics) {
    const mlCols = Array.from(
      new Set(summary.vader_vs_ml.flatMap((r) => Object.keys(r).filter((k) => k !== "vader")))
    );
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">Model Performance</h2>
          <p className="text-xs text-muted-foreground">
            <code className="font-mono text-foreground">{dataset_name}</code> has no ground-truth
            labels, so hold-out accuracy and confusion matrix metrics are unavailable. Upload a
            labeled dataset (e.g., <code className="font-mono">overall</code>,{" "}
            <code className="font-mono">rating</code>, <code className="font-mono">stars</code>, or{" "}
            <code className="font-mono">sentiment</code>) to train and benchmark a custom model.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>ML vs. VADER Cross-Tabulation</CardTitle>
            <CardDescription>Agreement matrix across analyzed entries</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                  <tr>
                    <th className="px-3.5 py-2.5 font-medium">VADER \ ML</th>
                    {mlCols.map((c) => (
                      <th key={c} className="px-3.5 py-2.5 font-medium text-right">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border tabular-nums">
                  {summary.vader_vs_ml.map((row) => (
                    <tr key={String(row.vader)}>
                      <td className="px-3.5 py-2.5 font-medium">{String(row.vader)}</td>
                      {mlCols.map((c) => (
                        <td key={c} className="px-3.5 py-2.5 text-right">
                          {Number(row[c] ?? 0).toLocaleString()}
                        </td>
                      ))}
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

  const labels = metrics.labels;
  const maxCm = Math.max(1, ...metrics.confusion_matrix.flat());

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight">Model Performance</h2>
        <p className="text-xs text-muted-foreground">
          Trained & evaluated on <code className="font-mono text-foreground">{dataset_name}</code> ·{" "}
          {metrics.test_rows.toLocaleString()} stratified hold-out reviews
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-violet-500 to-indigo-500" />
          <p className="text-xs font-medium text-muted-foreground">Test Accuracy</p>
          <div className="mt-2 font-display text-3xl font-bold">
            <AnimatedNumber value={metrics.accuracy * 100} decimals={2} suffix="%" />
          </div>
        </Card>

        <Card className="p-5 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-emerald-500 to-teal-400" />
          <p className="text-xs font-medium text-muted-foreground">Weighted F1</p>
          <div className="mt-2 font-display text-3xl font-bold">
            <AnimatedNumber value={metrics.weighted_f1} decimals={4} />
          </div>
        </Card>

        <Card className="p-5 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-cyan-400 to-blue-500" />
          <p className="text-xs font-medium text-muted-foreground">Macro F1</p>
          <div className="mt-2 font-display text-3xl font-bold">
            <AnimatedNumber value={metrics.macro_f1} decimals={4} />
          </div>
        </Card>

        <Card className="p-5 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-amber-500 to-orange-400" />
          <p className="text-xs font-medium text-muted-foreground">Train / Test Split</p>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums">
            {metrics.train_rows.toLocaleString()} / {metrics.test_rows.toLocaleString()}
          </div>
        </Card>
      </div>

      {/* Benchmarks */}
      {metrics.benchmarks && metrics.benchmarks.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Model Benchmark Comparison</CardTitle>
              <CardDescription>Accuracy, Weighted F1, and Macro F1 on hold-out split</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.benchmarks} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                    <XAxis
                      type="number"
                      domain={[0, 1]}
                      tick={{ fontSize: 11 }}
                      stroke="var(--muted-foreground)"
                    />
                    <YAxis
                      dataKey="model"
                      type="category"
                      width={130}
                      tick={{ fontSize: 11 }}
                      stroke="var(--muted-foreground)"
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar dataKey="accuracy" name="Accuracy" fill="#8B5CF6" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="weighted_f1" name="Weighted F1" fill="#10B981" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="macro_f1" name="Macro F1" fill="#22D3EE" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Benchmark Scorecard</CardTitle>
              <CardDescription>Side-by-side hold-out metrics</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">Model</th>
                      <th className="px-3 py-2.5 font-medium text-right">Acc</th>
                      <th className="px-3 py-2.5 font-medium text-right">W-F1</th>
                      <th className="px-3 py-2.5 font-medium text-right">M-F1</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border tabular-nums">
                    {metrics.benchmarks.map((b) => (
                      <tr key={b.model}>
                        <td className="px-3 py-2.5 font-medium">{b.model}</td>
                        <td className="px-3 py-2.5 text-right">{b.accuracy.toFixed(4)}</td>
                        <td className="px-3 py-2.5 text-right">{b.weighted_f1.toFixed(4)}</td>
                        <td className="px-3 py-2.5 text-right">{b.macro_f1.toFixed(4)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Confusion matrix + Per-class report */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Confusion Matrix</CardTitle>
            <CardDescription>Actual (rows) vs. Predicted (columns)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full border-separate border-spacing-1.5 text-center text-xs">
                <thead>
                  <tr>
                    <th className="p-2 text-left text-muted-foreground font-medium">Actual \ Pred</th>
                    {labels.map((pred) => (
                      <th key={pred} className="p-2 font-medium text-muted-foreground">
                        {pred}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {labels.map((actual, i) => {
                    const rowSum = Math.max(
                      1,
                      metrics.confusion_matrix[i].reduce((a, b) => a + b, 0)
                    );
                    return (
                      <tr key={actual}>
                        <td className="p-2 text-left font-medium">{actual}</td>
                        {labels.map((pred, j) => {
                          const count = metrics.confusion_matrix[i][j];
                          const ratio = count / maxCm;
                          const rowPct = ((count / rowSum) * 100).toFixed(1);
                          return (
                            <td
                              key={pred}
                              title={`Actual ${actual} → Predicted ${pred}: ${count} (${rowPct}%)`}
                              className="rounded-xl border border-border p-3 font-semibold transition-transform hover:scale-[1.03]"
                              style={{
                                backgroundColor: `rgba(139, 92, 246, ${0.1 + ratio * 0.7})`,
                                color: ratio > 0.45 ? "#ffffff" : "inherit",
                              }}
                            >
                              <div>{count.toLocaleString()}</div>
                              <div className="text-[10px] font-normal opacity-80">{rowPct}%</div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Per-Class Report</CardTitle>
            <CardDescription>Precision, recall, F1-score, and support</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">Class</th>
                    <th className="px-3 py-2.5 font-medium text-right">Precision</th>
                    <th className="px-3 py-2.5 font-medium text-right">Recall</th>
                    <th className="px-3 py-2.5 font-medium text-right">F1-Score</th>
                    <th className="px-3 py-2.5 font-medium text-right">Support</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border tabular-nums">
                  {labels.map((lbl) => {
                    const row = metrics.classification_report[lbl];
                    if (!row) return null;
                    return (
                      <tr key={lbl}>
                        <td className="px-3 py-2.5">
                          <Badge variant={badgeVariant(lbl)}>{lbl}</Badge>
                        </td>
                        <td className="px-3 py-2.5 text-right">{row.precision.toFixed(3)}</td>
                        <td className="px-3 py-2.5 text-right">{row.recall.toFixed(3)}</td>
                        <td className="px-3 py-2.5 text-right font-semibold">
                          {row["f1-score"].toFixed(3)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-muted-foreground">
                          {row.support.toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Top predictive n-grams */}
      {metrics.top_features && (
        <div className="space-y-3">
          <h3 className="font-display text-sm font-semibold">Top Predictive N-grams</h3>
          <div className="grid gap-4 md:grid-cols-3">
            {labels.map((lbl) => {
              const feats = (metrics.top_features?.[lbl] ?? []).slice(0, 8);
              const maxW = Math.max(0.01, ...feats.map((f) => f.weight));
              return (
                <Card key={lbl}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <Badge variant={badgeVariant(lbl)}>{lbl}</Badge>
                      <span className="text-[11px] text-muted-foreground">LR weight</span>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2.5">
                    {feats.map((f) => (
                      <div key={f.term} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-mono">{f.term}</span>
                          <span className="tabular-nums text-muted-foreground">
                            {f.weight.toFixed(2)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.round((f.weight / maxW) * 100)}%` }}
                            transition={{ duration: 0.6, ease: "easeOut" }}
                            className={`h-full rounded-full bg-gradient-to-r ${FEATURE_BAR_COLORS[lbl]}`}
                          />
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
