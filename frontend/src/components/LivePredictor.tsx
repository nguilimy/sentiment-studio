import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, GitCompareArrows, Play } from "lucide-react";
import { AIProcessingIndicator } from "@/components/ui/ai-elements";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { PredictResponse, SentimentLabel } from "@/types/sentiment";

const SAMPLE_REVIEWS: Record<SentimentLabel, string> = {
  Positive:
    "Incredible tone and build quality! This guitar cable is dead quiet, feels super durable, and works flawlessly on stage. Best value I've found.",
  Neutral:
    "It's okay for the price. Does the basic job fine and arrived on time, nothing remarkable though and the plastic feels a bit light.",
  Negative:
    "Complete waste of money. Stopped working after two days, terrible buzzing noise, and customer support never replied. Do not buy this.",
};

const BAR_GRADIENTS: Record<string, string> = {
  Positive: "from-emerald-500 to-teal-400",
  Neutral: "from-amber-500 to-orange-400",
  Negative: "from-rose-500 to-pink-500",
};

function badgeVariant(label: string): "positive" | "neutral" | "negative" {
  if (label === "Positive") return "positive";
  if (label === "Neutral") return "neutral";
  return "negative";
}

interface LivePredictorProps {
  sessionId?: string;
  datasetName?: string;
}

export function LivePredictor({ sessionId, datasetName }: LivePredictorProps) {
  const [text, setText] = useState(SAMPLE_REVIEWS.Positive);
  const [engine, setEngine] = useState<"Both" | "Hybrid Ensemble" | "VADER Lexicon">("Both");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PredictResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handlePredict = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) {
      setError("Enter review text before running analysis.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, session_id: sessionId || null }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail || "Prediction failed.");
      }
      const data: PredictResponse = await res.json();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Prediction failed.");
    } finally {
      setLoading(false);
    }
  };

  const showMl = result && (engine === "Both" || engine === "Hybrid Ensemble");
  const showVader = result && (engine === "Both" || engine === "VADER Lexicon");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight">Live Sentiment Predictor</h2>
        <p className="text-xs text-muted-foreground">
          {datasetName ? (
            <>
              Evaluating with the active model for{" "}
              <code className="font-mono text-foreground">{datasetName}</code> and NLTK VADER.
            </>
          ) : (
            "Evaluating with the pretrained Hybrid TF-IDF Ensemble and NLTK VADER."
          )}
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-border bg-card/50 p-1">
          {(["Both", "Hybrid Ensemble", "VADER Lexicon"] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setEngine(opt)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer",
                engine === opt
                  ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {opt}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Presets:</span>
          {(["Positive", "Neutral", "Negative"] as SentimentLabel[]).map((lbl) => (
            <Button
              key={lbl}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setText(SAMPLE_REVIEWS[lbl])}
            >
              {lbl}
            </Button>
          ))}
        </div>
      </div>

      <Card elevated>
        <CardContent className="pt-5">
          <form onSubmit={handlePredict} className="space-y-3">
            <div className="rounded-2xl border border-border bg-background/60 transition-all focus-within:border-violet-500/60 focus-within:ring-4 focus-within:ring-violet-500/10">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={4}
                placeholder="Paste or type a review to classify..."
                className="w-full resize-y bg-transparent p-4 text-sm leading-relaxed outline-none"
              />
              <div className="flex items-center justify-between border-t border-border/60 px-4 py-2.5">
                <span className="text-xs text-muted-foreground tabular-nums">
                  {text.length.toLocaleString()} characters
                </span>
                <Button type="submit" size="sm" disabled={loading}>
                  <Play className="h-3.5 w-3.5" />
                  Analyze sentiment
                </Button>
              </div>
            </div>
            {error && <p className="text-xs text-rose-500">{error}</p>}
          </form>
        </CardContent>
      </Card>

      {loading && <AIProcessingIndicator label="Running dual-engine sentiment inference..." />}

      <AnimatePresence>
        {result && !loading && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-4"
          >
            {engine === "Both" && (
              <div
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm backdrop-blur-md",
                  result.ml.label === result.vader.label
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "border-border bg-card/70 text-foreground"
                )}
              >
                {result.ml.label === result.vader.label ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      Both engines agree: <strong>{result.ml.label}</strong>
                    </span>
                  </>
                ) : (
                  <>
                    <GitCompareArrows className="h-4 w-4 shrink-0 text-violet-400" />
                    <span>
                      Engines differ — Ensemble: <strong>{result.ml.label}</strong> · VADER:{" "}
                      <strong>{result.vader.label}</strong>
                    </span>
                  </>
                )}
              </div>
            )}

            <div className={cn("grid gap-4", engine === "Both" ? "lg:grid-cols-2" : "grid-cols-1")}>
              {showMl && (
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>Hybrid NLP Ensemble</CardTitle>
                      <Badge variant={badgeVariant(result.ml.label)}>
                        {result.ml.label} ·{" "}
                        {(Math.max(...Object.values(result.ml.probabilities)) * 100).toFixed(1)}%
                      </Badge>
                    </div>
                    <CardDescription>Calibrated LinearSVC + Logistic Regression</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2.5">
                      {Object.entries(result.ml.probabilities).map(([lbl, prob]) => (
                        <div key={lbl} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-medium">{lbl}</span>
                            <span className="tabular-nums text-muted-foreground">
                              {(prob * 100).toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.round(prob * 100)}%` }}
                              transition={{ duration: 0.55, ease: "easeOut" }}
                              className={cn(
                                "h-full rounded-full bg-gradient-to-r",
                                BAR_GRADIENTS[lbl] || "from-violet-500 to-indigo-500"
                              )}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <details className="rounded-xl border border-border/70 bg-muted/30 p-3 text-xs">
                      <summary className="cursor-pointer font-medium text-muted-foreground">
                        Preprocessed & lemmatized tokens
                      </summary>
                      <code className="mt-2 block break-words font-mono text-[11px] text-violet-600 dark:text-violet-300">
                        {result.ml.cleaned_text || "(empty after preprocessing)"}
                      </code>
                    </details>
                  </CardContent>
                </Card>
              )}

              {showVader && (
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>VADER Lexicon Baseline</CardTitle>
                      <Badge variant={badgeVariant(result.vader.label)}>
                        {result.vader.label} · Compound{" "}
                        {result.vader.scores.compound >= 0 ? "+" : ""}
                        {result.vader.scores.compound.toFixed(3)}
                      </Badge>
                    </div>
                    <CardDescription>Rule-based lexicon polarity breakdown</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {[
                      { label: "Positive", val: result.vader.scores.pos },
                      { label: "Neutral", val: result.vader.scores.neu },
                      { label: "Negative", val: result.vader.scores.neg },
                    ].map((item) => (
                      <div key={item.label} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium">{item.label}</span>
                          <span className="tabular-nums text-muted-foreground">
                            {(item.val * 100).toFixed(1)}%
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.round(item.val * 100)}%` }}
                            transition={{ duration: 0.55, ease: "easeOut" }}
                            className={cn("h-full rounded-full bg-gradient-to-r", BAR_GRADIENTS[item.label])}
                          />
                        </div>
                      </div>
                    ))}
                    <p className="pt-1 text-xs text-muted-foreground">
                      Compound ≥ +0.05 → Positive · ≤ −0.05 → Negative · between → Neutral
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
