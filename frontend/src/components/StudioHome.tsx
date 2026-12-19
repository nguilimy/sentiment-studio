import React, { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  PenLine,
  Sparkles,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AIProcessingIndicator, NeuralOrb } from "@/components/ui/ai-elements";
import { cn } from "@/lib/utils";
import type { PredictResponse, SentimentLabel } from "@/types/sentiment";

interface StudioHomeProps {
  onUploadFile: (file: File) => Promise<void>;
  onAnalyzeBatchText: (text: string) => Promise<void>;
  isLoading: boolean;
  error: string | null;
}

const SAMPLE_SINGLE =
  "Incredible tone and build quality! This guitar cable is dead quiet, feels super durable, and works flawlessly on stage. Best value I've found.";

const SAMPLE_BATCH = [
  "Incredible tone and build quality! Dead quiet on stage and worth every penny.",
  "It works fine for the price, nothing extraordinary though and the casing feels light.",
  "Complete waste of money. Stopped working after two days and support never replied.",
  "Really happy with the fast delivery and solid packaging. Sounds warm and balanced.",
].join("\n");

const ACCEPTED_FORMATS = [
  { ext: "JSON / JSONL", desc: "Arrays & lines" },
  { ext: "CSV", desc: "Tabular reviews" },
  { ext: "PDF", desc: "Extracted text" },
  { ext: "ODT / TXT", desc: "Docs & plain text" },
];

const BAR_COLORS: Record<string, string> = {
  Positive: "from-emerald-500 to-teal-400",
  Neutral: "from-amber-500 to-orange-400",
  Negative: "from-rose-500 to-pink-500",
};

function badgeVariant(label: SentimentLabel): "positive" | "neutral" | "negative" {
  if (label === "Positive") return "positive";
  if (label === "Neutral") return "neutral";
  return "negative";
}

export function StudioHome({
  onUploadFile,
  onAnalyzeBatchText,
  isLoading,
  error,
}: StudioHomeProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const [mode, setMode] = useState<"write" | "upload">("write");
  const [isDragging, setIsDragging] = useState(false);
  const [text, setText] = useState(SAMPLE_SINGLE);
  const [quickLoading, setQuickLoading] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickResult, setQuickResult] = useState<{
    analyzedText: string;
    data: PredictResponse;
  } | null>(null);

  const lineCount = text.split(/\r?\n/).filter((l) => l.trim()).length;

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || isLoading) return;
    await onUploadFile(files[0]);
  };

  const handleQuickAnalyze = async () => {
    if (!text.trim()) {
      setQuickError("Enter text to analyze.");
      return;
    }
    if (lineCount > 1) {
      await onAnalyzeBatchText(text);
      return;
    }

    setQuickLoading(true);
    setQuickError(null);
    try {
      const res = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail || "Analysis failed.");
      }
      const data: PredictResponse = await res.json();
      setQuickResult({ analyzedText: text, data });
    } catch (err) {
      setQuickError(err instanceof Error ? err.message : "Analysis failed.");
    } finally {
      setQuickLoading(false);
    }
  };

  const activeError = error || quickError;
  const topProb = quickResult
    ? Math.max(...Object.values(quickResult.data.ml.probabilities)) * 100
    : 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12 space-y-10">
      {/* ── Hero Section ─────────────────────────────────────────────────── */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center"
      >
        <div className="max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/25 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-700 dark:text-violet-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Intelligence meets emotion</span>
          </div>

          <h1 className="font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl sm:leading-[1.08]">
            Understand the emotion behind{" "}
            <span className="bg-gradient-to-r from-violet-400 via-indigo-400 to-cyan-400 bg-clip-text text-transparent">
              every word.
            </span>
          </h1>

          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Analyze individual statements or entire datasets across{" "}
            <span className="font-medium text-foreground">JSON, CSV, PDF, ODT, and TXT</span>{" "}
            with a Hybrid TF-IDF Ensemble and NLTK VADER lexicon engine.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              size="lg"
              onClick={() => {
                setMode("write");
                setTimeout(() => editorRef.current?.focus(), 50);
              }}
            >
              <PenLine className="h-4 w-4" />
              Start analyzing
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={() => setMode("upload")}
            >
              <Upload className="h-4 w-4" />
              Upload dataset
            </Button>
          </div>
        </div>

        <div className="hidden lg:flex items-center justify-center pr-4">
          <NeuralOrb />
        </div>
      </motion.section>

      {/* ── AI Analysis Workspace Centerpiece ────────────────────────────── */}
      <motion.section
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, delay: 0.08, ease: "easeOut" }}
      >
        <Card elevated className="overflow-hidden">
          {/* Workspace Header */}
          <div className="flex flex-col gap-3 border-b border-border/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" />
              <span className="font-display text-sm font-semibold">AI Analysis Workspace</span>
              <span className="hidden sm:inline text-xs text-muted-foreground">
                · {mode === "write" ? "Single or multi-line batch" : "Automatic schema detection"}
              </span>
            </div>

            <div className="inline-flex rounded-xl border border-border bg-background/50 p-1">
              <button
                type="button"
                onClick={() => setMode("write")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer",
                  mode === "write"
                    ? "bg-gradient-to-r from-violet-600/90 to-indigo-600/90 text-white shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <PenLine className="h-3.5 w-3.5" />
                Write & Analyze
              </button>
              <button
                type="button"
                onClick={() => setMode("upload")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer",
                  mode === "upload"
                    ? "bg-gradient-to-r from-violet-600/90 to-indigo-600/90 text-white shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Upload className="h-3.5 w-3.5" />
                Upload Dataset
              </button>
            </div>
          </div>

          <CardContent className="p-5 sm:p-6">
            <AnimatePresence mode="wait">
              {mode === "write" ? (
                <motion.div
                  key="write-mode"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">
                      Analyze one statement instantly, or enter multiple lines for full batch analytics.
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setText(SAMPLE_SINGLE)}
                        className="rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                      >
                        Single sample
                      </button>
                      <button
                        type="button"
                        onClick={() => setText(SAMPLE_BATCH)}
                        className="rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                      >
                        Batch sample (4 lines)
                      </button>
                    </div>
                  </div>

                  <div className="relative rounded-2xl border border-border bg-background/60 transition-all focus-within:border-violet-500/60 focus-within:ring-4 focus-within:ring-violet-500/10">
                    <textarea
                      ref={editorRef}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      rows={5}
                      placeholder="Write or paste text here to decode its emotional tone..."
                      className="w-full resize-y bg-transparent p-4 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/60 outline-none sm:text-[15px]"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-4 py-2.5 text-xs text-muted-foreground">
                      <div className="flex items-center gap-3 tabular-nums">
                        <span>{text.length.toLocaleString()} chars</span>
                        <span>·</span>
                        <span>
                          {lineCount} {lineCount === 1 ? "line" : "lines"}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {lineCount === 1 && text.trim() && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isLoading || quickLoading}
                            onClick={() => void onAnalyzeBatchText(text)}
                          >
                            Open full workspace
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          disabled={isLoading || quickLoading || !text.trim()}
                          onClick={() => void handleQuickAnalyze()}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {lineCount > 1 ? `Analyze ${lineCount} lines` : "Analyze emotion"}
                        </Button>
                      </div>
                    </div>
                  </div>

                  {(quickLoading || isLoading) && (
                    <AIProcessingIndicator
                      label={
                        isLoading
                          ? "Processing batch & building analytics..."
                          : "Decoding emotional polarity..."
                      }
                    />
                  )}

                  {/* Sophisticated Animated Result Composition */}
                  <AnimatePresence>
                    {quickResult && !quickLoading && !isLoading && (
                      <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.35, ease: "easeOut" }}
                        className="rounded-2xl border border-border bg-background/55 p-5 space-y-5"
                      >
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                          <div className="space-y-1">
                            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                              Primary Prediction
                            </span>
                            <div className="flex items-center gap-3">
                              <Badge
                                variant={badgeVariant(quickResult.data.ml.label)}
                                className="px-3 py-1 text-sm font-semibold"
                              >
                                {quickResult.data.ml.label}
                              </Badge>
                              <span className="text-2xl font-bold font-display tabular-nums">
                                {topProb.toFixed(1)}%
                              </span>
                              <span className="text-xs text-muted-foreground">confidence</span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <Badge variant="outline">
                              VADER: {quickResult.data.vader.label} (
                              {quickResult.data.vader.scores.compound >= 0 ? "+" : ""}
                              {quickResult.data.vader.scores.compound.toFixed(3)})
                            </Badge>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => void onAnalyzeBatchText(quickResult.analyzedText)}
                            >
                              Explore in Analytics
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>

                        {/* Probability Distribution Bars */}
                        <div className="grid gap-3 sm:grid-cols-3">
                          {(["Positive", "Neutral", "Negative"] as SentimentLabel[]).map((lbl) => {
                            const p = (quickResult.data.ml.probabilities[lbl] ?? 0) * 100;
                            return (
                              <div
                                key={lbl}
                                className="rounded-xl border border-border/70 bg-card/50 p-3 space-y-2"
                              >
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-medium">{lbl}</span>
                                  <span className="tabular-nums font-semibold">{p.toFixed(1)}%</span>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                  <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: `${Math.round(p)}%` }}
                                    transition={{ duration: 0.6, ease: "easeOut" }}
                                    className={cn("h-full rounded-full bg-gradient-to-r", BAR_COLORS[lbl])}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Original Analyzed Text & Tokens */}
                        <div className="grid gap-3 md:grid-cols-2">
                          <div className="rounded-xl border border-border/60 bg-muted/25 p-3.5 space-y-1.5">
                            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                              Analyzed Text
                            </span>
                            <p className="text-xs leading-relaxed text-foreground/90">
                              {quickResult.analyzedText}
                            </p>
                          </div>
                          <div className="rounded-xl border border-border/60 bg-muted/25 p-3.5 space-y-1.5">
                            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                              Lemmatized Model Tokens
                            </span>
                            <code className="block break-words font-mono text-[11px] text-violet-600 dark:text-violet-300">
                              {quickResult.data.ml.cleaned_text || "(empty after preprocessing)"}
                            </code>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              ) : (
                <motion.div
                  key="upload-mode"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-4"
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => !isLoading && inputRef.current?.click()}
                    onKeyDown={(e) => {
                      if ((e.key === "Enter" || e.key === " ") && !isLoading) {
                        e.preventDefault();
                        inputRef.current?.click();
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (!isLoading) setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      void handleFiles(e.dataTransfer.files);
                    }}
                    className={cn(
                      "group flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 text-center transition-all cursor-pointer",
                      isDragging
                        ? "border-violet-500 bg-violet-500/10 ring-4 ring-violet-500/15"
                        : "border-border bg-background/40 hover:border-violet-500/40 hover:bg-background/70",
                      isLoading && "pointer-events-none"
                    )}
                  >
                    <input
                      ref={inputRef}
                      type="file"
                      accept=".json,.jsonl,.csv,.pdf,.odt,.txt,.md"
                      className="hidden"
                      onChange={(e) => {
                        void handleFiles(e.target.files);
                        e.target.value = "";
                      }}
                    />

                    {isLoading ? (
                      <AIProcessingIndicator label="Validating schema & scoring uploaded dataset..." />
                    ) : (
                      <div className="flex flex-col items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-card shadow-sm transition-transform group-hover:scale-105 group-hover:border-violet-500/40">
                          <FileSpreadsheet className="h-5 w-5 text-violet-500" />
                        </div>
                        <div className="space-y-1">
                          <p className="text-sm font-medium">
                            Drop your dataset here, or{" "}
                            <span className="text-violet-600 underline underline-offset-4 dark:text-violet-400">
                              browse files
                            </span>
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Auto-detects review text & rating columns · Rejects non-text files
                          </p>
                        </div>
                        <Button type="button" variant="outline" size="sm" className="mt-1">
                          Select file
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {ACCEPTED_FORMATS.map((f) => (
                      <div
                        key={f.ext}
                        className="flex items-center justify-between rounded-xl border border-border/80 bg-background/40 px-3 py-2 text-xs"
                      >
                        <span className="font-mono font-medium">{f.ext}</span>
                        <span className="text-[11px] text-muted-foreground">{f.desc}</span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {activeError && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{activeError}</span>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.section>

      {/* ── Architectural Highlights ─────────────────────────────────────── */}
      <section className="grid gap-4 sm:grid-cols-3">
        {[
          {
            title: "Multi-Format Ingestion",
            desc: "Processes JSON, JSONL, CSV, PDF, ODT, plain text, and live written input with automatic schema validation.",
            icon: CheckCircle2,
            accent: "text-emerald-400",
          },
          {
            title: "Hybrid Ensemble + VADER",
            desc: "Combines Word (1–3) + Char (3–5) TF-IDF features with Calibrated LinearSVC and Logistic Regression.",
            icon: Sparkles,
            accent: "text-violet-400",
          },
          {
            title: "Real-Time Diagnostics",
            desc: "Interactive sentiment distributions, confidence trends, confusion matrices, and one-click CSV/JSON export.",
            icon: ArrowRight,
            accent: "text-cyan-400",
          },
        ].map((item) => (
          <Card key={item.title} className="p-5 space-y-2">
            <item.icon className={cn("h-4 w-4", item.accent)} />
            <h3 className="font-display text-sm font-semibold">{item.title}</h3>
            <p className="text-xs leading-relaxed text-muted-foreground">{item.desc}</p>
          </Card>
        ))}
      </section>
    </div>
  );
}
