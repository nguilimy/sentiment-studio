import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  Eraser,
  FileSpreadsheet,
  PenLine,
  Sparkles,
  Upload,
} from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { AIProcessingIndicator, NeuralOrb } from "@/components/ui/ai-elements";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  { ext: "CSV", desc: "Tabular data" },
  { ext: "PDF", desc: "Document text" },
  { ext: "ODT / TXT", desc: "Docs & text" },
];

const SENTIMENT_HEX: Record<SentimentLabel, string> = {
  Positive: "#10B981",
  Neutral: "#F59E0B",
  Negative: "#F43F5E",
};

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

  const resultPieData = quickResult
    ? (["Positive", "Neutral", "Negative"] as SentimentLabel[]).map((lbl) => ({
        name: lbl,
        value: Number(((quickResult.data.ml.probabilities[lbl] ?? 0) * 100).toFixed(1)),
      }))
    : [];

  return (
    <div className="mx-auto max-w-5xl px-2 py-6 sm:py-10 space-y-10">
      {/* ── Visionary Hero Introduction ──────────────────────────────────── */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: "easeOut" }}
        className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center"
      >
        <div className="max-w-2xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full glass-surface px-3.5 py-1.5 text-xs font-medium text-violet-600 dark:text-violet-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Intelligence meets emotion</span>
          </div>

          <h1 className="font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl sm:leading-[1.08]">
            Every word tells a story.{" "}
            <span className="bg-gradient-to-r from-violet-400 via-indigo-400 to-cyan-400 bg-clip-text text-transparent">
              Discover its sentiment.
            </span>
          </h1>

          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Transform language into intelligence with advanced AI-powered sentiment analysis.
            Analyze single statements or upload{" "}
            <span className="font-medium text-foreground">JSON, CSV, PDF, ODT, and TXT</span>{" "}
            datasets seamlessly.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              size="lg"
              onClick={() => {
                setMode("write");
                setTimeout(() => editorRef.current?.focus(), 60);
              }}
            >
              <PenLine className="h-4 w-4" />
              Analyze Text
            </Button>
            <Button variant="outline" size="lg" onClick={() => setMode("upload")}>
              <Upload className="h-4 w-4" />
              Upload Dataset
            </Button>
          </div>
        </div>

        <div className="hidden lg:flex items-center justify-center pr-4">
          <NeuralOrb />
        </div>
      </motion.section>

      {/* ── Glassmorphic AI Analysis Workspace Centerpiece ───────────────── */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.08, ease: "easeOut" }}
      >
        <Card elevated className="overflow-hidden">
          {/* Workspace Header */}
          <div className="flex flex-col gap-3 border-b border-border/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399]" />
              <span className="font-display text-sm font-semibold">AI Analysis Environment</span>
              <span className="hidden sm:inline text-xs text-muted-foreground">
                · {mode === "write" ? "Live inference or batch" : "Schema-validated ingestion"}
              </span>
            </div>

            <div className="inline-flex rounded-xl glass-inset p-1">
              <button
                type="button"
                onClick={() => setMode("write")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer",
                  mode === "write"
                    ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm"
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
                    ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Upload className="h-3.5 w-3.5" />
                Upload File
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
                  transition={{ duration: 0.22 }}
                  className="space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">
                      Enter a statement for instant analysis, or multiple lines for full batch analytics.
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setText(SAMPLE_SINGLE)}
                        className="rounded-lg glass-inset px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                      >
                        Single prompt
                      </button>
                      <button
                        type="button"
                        onClick={() => setText(SAMPLE_BATCH)}
                        className="rounded-lg glass-inset px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                      >
                        Batch prompt (4 lines)
                      </button>
                      {text && (
                        <button
                          type="button"
                          onClick={() => {
                            setText("");
                            setQuickResult(null);
                            setQuickError(null);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg glass-inset px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        >
                          <Eraser className="h-3 w-3" />
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Luminous Glass Editor */}
                  <div className="relative rounded-2xl glass-inset transition-all duration-300 focus-within:border-violet-500/60 focus-within:ring-4 focus-within:ring-violet-500/15">
                    <textarea
                      ref={editorRef}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      rows={5}
                      placeholder="Write or paste any statement, customer review, or document excerpt..."
                      className="w-full resize-y bg-transparent p-4 sm:p-5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/55 outline-none sm:text-[15px]"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-4 py-3 text-xs text-muted-foreground">
                      <div className="flex items-center gap-3 tabular-nums">
                        <span>{text.length.toLocaleString()} characters</span>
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
                            Full Workspace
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
                          {lineCount > 1 ? `Analyze ${lineCount} Lines` : "Analyze Sentiment"}
                        </Button>
                      </div>
                    </div>
                  </div>

                  {(quickLoading || isLoading) && (
                    <AIProcessingIndicator
                      label={
                        isLoading
                          ? "Processing batch & building spatial analytics..."
                          : "Decoding emotional polarity..."
                      }
                    />
                  )}

                  {/* Spectacular Layered Result Presentation */}
                  <AnimatePresence>
                    {quickResult && !quickLoading && !isLoading && (
                      <motion.div
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.38, ease: "easeOut" }}
                        className="rounded-2xl glass-surface p-5 sm:p-6 space-y-6"
                      >
                        <div className="grid gap-6 md:grid-cols-12 md:items-center">
                          {/* Primary Sentiment + Confidence */}
                          <div className="md:col-span-7 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="space-y-1.5">
                                <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                                  Predicted Sentiment
                                </span>
                                <div className="flex items-center gap-3">
                                  <Badge
                                    variant={badgeVariant(quickResult.data.ml.label)}
                                    className="px-3.5 py-1 text-sm font-semibold"
                                  >
                                    {quickResult.data.ml.label}
                                  </Badge>
                                  <span className="font-display text-3xl font-extrabold tabular-nums">
                                    {topProb.toFixed(1)}%
                                  </span>
                                  <span className="text-xs text-muted-foreground">confidence</span>
                                </div>
                              </div>

                              <Badge variant="outline">
                                VADER: {quickResult.data.vader.label} (
                                {quickResult.data.vader.scores.compound >= 0 ? "+" : ""}
                                {quickResult.data.vader.scores.compound.toFixed(3)})
                              </Badge>
                            </div>

                            {/* Probability Bars */}
                            <div className="space-y-2.5">
                              {(["Positive", "Neutral", "Negative"] as SentimentLabel[]).map((lbl) => {
                                const p = (quickResult.data.ml.probabilities[lbl] ?? 0) * 100;
                                return (
                                  <div key={lbl} className="space-y-1">
                                    <div className="flex justify-between text-xs">
                                      <span className="font-medium">{lbl}</span>
                                      <span className="tabular-nums font-semibold">
                                        {p.toFixed(1)}%
                                      </span>
                                    </div>
                                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                      <motion.div
                                        initial={{ width: 0 }}
                                        animate={{ width: `${Math.round(p)}%` }}
                                        transition={{ duration: 0.65, ease: "easeOut" }}
                                        className={cn(
                                          "h-full rounded-full bg-gradient-to-r",
                                          BAR_COLORS[lbl]
                                        )}
                                      />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* Donut Visualization */}
                          <div className="md:col-span-5 flex flex-col items-center justify-center rounded-2xl glass-inset p-4">
                            <div className="h-44 w-full">
                              <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                  <Pie
                                    data={resultPieData}
                                    dataKey="value"
                                    nameKey="name"
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={46}
                                    outerRadius={68}
                                    paddingAngle={3}
                                    stroke="none"
                                  >
                                    {resultPieData.map((entry) => (
                                      <Cell
                                        key={entry.name}
                                        fill={SENTIMENT_HEX[entry.name as SentimentLabel]}
                                      />
                                    ))}
                                  </Pie>
                                  <Tooltip
                                    formatter={(val: unknown) => `${val}%`}
                                    contentStyle={{
                                      borderRadius: "12px",
                                      fontSize: "12px",
                                      border: "1px solid var(--border)",
                                      backgroundColor: "var(--card)",
                                      color: "var(--foreground)",
                                    }}
                                  />
                                </PieChart>
                              </ResponsiveContainer>
                            </div>
                            <span className="text-[11px] font-medium text-muted-foreground">
                              Class Probability Distribution
                            </span>
                          </div>
                        </div>

                        {/* Original Text + Lemmatized Tokens */}
                        <div className="grid gap-3 md:grid-cols-2">
                          <div className="rounded-xl glass-inset p-3.5 space-y-1.5">
                            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                              Original Analyzed Text
                            </span>
                            <p className="text-xs leading-relaxed text-foreground/90">
                              {quickResult.analyzedText}
                            </p>
                          </div>
                          <div className="rounded-xl glass-inset p-3.5 space-y-1.5">
                            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                              Extracted Model Tokens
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
                  transition={{ duration: 0.22 }}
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
                      "group flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 text-center transition-all duration-300 cursor-pointer glass-inset",
                      isDragging
                        ? "border-violet-500 ring-4 ring-violet-500/20"
                        : "border-border hover:border-violet-500/45",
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
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl glass-surface transition-transform duration-300 group-hover:scale-105">
                          <FileSpreadsheet className="h-5 w-5 text-violet-400" />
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
                          Select File
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {ACCEPTED_FORMATS.map((f) => (
                      <div
                        key={f.ext}
                        className="flex items-center justify-between rounded-xl glass-inset px-3 py-2.5 text-xs"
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
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/12 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{activeError}</span>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.section>
    </div>
  );
}
