import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart2,
  CheckCircle2,
  FileSpreadsheet,
  Frown,
  Meh,
  Play,
  Smile,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AIProcessingIndicator } from "@/components/ui/ai-elements";
import {
  MiniSparkline,
  NeonBrainVisual,
  RadialConfidenceGauge,
  SentimentFaceOrb,
} from "@/components/ui/neon-primitives";
import { cn } from "@/lib/utils";
import type { AnalyzeResponse, PredictResponse, SentimentLabel } from "@/types/sentiment";

export interface HistoryItem {
  id: string;
  text: string;
  sentiment: SentimentLabel;
  confidence: number;
  vaderLabel: SentimentLabel;
  vaderCompound: number;
  probabilities: Record<string, number>;
  cleanedText: string;
  timestamp: string;
}

interface NeonDashboardProps {
  history: HistoryItem[];
  activeData: AnalyzeResponse | null;
  onPredictSingle: (text: string) => Promise<PredictResponse>;
  onUploadFile: (file: File) => Promise<void>;
  onAnalyzeBatchText: (text: string) => Promise<void>;
  onOpenHistory: () => void;
  onOpenAnalytics: () => void;
  isUploading: boolean;
  uploadError: string | null;
}

const SAMPLE_EXAMPLES = [
  "This product exceeded every expectation! Build quality is rock solid, sound is crystal clear, and delivery was super fast.",
  "It works fine for the basic price, nothing extraordinary though and the plastic casing feels a bit light.",
  "Complete waste of money. Stopped working after two days, terrible buzzing noise, and support never replied.",
];

const COLORS = {
  Positive: "#10f4a0",
  Neutral: "#fbbf24",
  Negative: "#f43f5e",
  Blue: "#38bdf8",
  Violet: "#a855f7",
};

export function NeonDashboard({
  history,
  activeData,
  onPredictSingle,
  onUploadFile,
  onAnalyzeBatchText,
  onOpenHistory,
  onOpenAnalytics,
  isUploading,
  uploadError,
}: NeonDashboardProps) {
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [inputMode, setInputMode] = useState<"text" | "file">("text");
  const [text, setText] = useState("");
  const [exampleIdx, setExampleIdx] = useState(0);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  const [latestResult, setLatestResult] = useState<{
    text: string;
    result: PredictResponse;
  } | null>(null);

  // Derive 100% real aggregate stats from active uploaded dataset OR local history
  const totalCount = activeData ? activeData.summary.total_rows : history.length;
  const posCount = activeData
    ? activeData.summary.positive_count
    : history.filter((h) => h.sentiment === "Positive").length;
  const negCount = activeData
    ? activeData.summary.negative_count
    : history.filter((h) => h.sentiment === "Negative").length;
  const neuCount = activeData
    ? activeData.summary.neutral_count
    : history.filter((h) => h.sentiment === "Neutral").length;

  const posPct = totalCount > 0 ? (posCount / totalCount) * 100 : 0;
  const negPct = totalCount > 0 ? (negCount / totalCount) * 100 : 0;
  const neuPct = totalCount > 0 ? (neuCount / totalCount) * 100 : 0;

  // Build real trend series from activeData rows or history
  const trendData = (() => {
    if (activeData && activeData.rows.length > 0) {
      const rows = activeData.rows;
      const bucketCount = Math.min(12, rows.length);
      const step = Math.max(1, Math.floor(rows.length / bucketCount));
      const pts = [];
      for (let i = 0; i < rows.length; i += step) {
        const slice = rows.slice(i, i + step);
        const tot = Math.max(1, slice.length);
        pts.push({
          label: `#${i + 1}`,
          Positive: Math.round((slice.filter((r) => r.predicted_sentiment === "Positive").length / tot) * 100),
          Neutral: Math.round((slice.filter((r) => r.predicted_sentiment === "Neutral").length / tot) * 100),
          Negative: Math.round((slice.filter((r) => r.predicted_sentiment === "Negative").length / tot) * 100),
        });
      }
      return pts;
    }
    if (history.length > 0) {
      return [...history]
        .slice(0, 12)
        .reverse()
        .map((h, i) => ({
          label: `#${i + 1}`,
          Positive: Math.round((h.probabilities.Positive ?? 0) * 100),
          Neutral: Math.round((h.probabilities.Neutral ?? 0) * 100),
          Negative: Math.round((h.probabilities.Negative ?? 0) * 100),
        }));
    }
    return [];
  })();

  const posSpark = trendData.length >= 2 ? trendData.map((d) => d.Positive) : [18, 28, 24, 42, 36, 56, 62];
  const negSpark = trendData.length >= 2 ? trendData.map((d) => d.Negative) : [20, 16, 22, 14, 18, 12, 10];
  const neuSpark = trendData.length >= 2 ? trendData.map((d) => d.Neutral) : [24, 30, 26, 38, 32, 44, 36];
  const totalSpark =
    trendData.length >= 2
      ? trendData.map((_, i) => i + 1 + (trendData[i].Positive % 3))
      : [12, 18, 22, 34, 40, 58, 70];

  const distData = [
    { name: "Positive", value: posCount, pct: posPct },
    { name: "Neutral", value: neuCount, pct: neuPct },
    { name: "Negative", value: negCount, pct: negPct },
  ];

  // Displayed analysis result (latest run OR latest history item)
  const displayed = latestResult
    ? {
        text: latestResult.text,
        sentiment: latestResult.result.ml.label,
        confidence: Math.max(...Object.values(latestResult.result.ml.probabilities)) * 100,
        probabilities: latestResult.result.ml.probabilities,
        vaderLabel: latestResult.result.vader.label,
        vaderCompound: latestResult.result.vader.scores.compound,
        cleanedText: latestResult.result.ml.cleaned_text,
      }
    : history.length > 0
      ? {
          text: history[0].text,
          sentiment: history[0].sentiment,
          confidence: history[0].confidence,
          probabilities: history[0].probabilities,
          vaderLabel: history[0].vaderLabel,
          vaderCompound: history[0].vaderCompound,
          cleanedText: history[0].cleanedText,
        }
      : null;

  const lineCount = text.split(/\r?\n/).filter((l) => l.trim()).length;

  const handleAnalyze = async () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setLocalError("Please type or paste text to analyze.");
      return;
    }
    setLocalError(null);

    if (lineCount > 1) {
      await onAnalyzeBatchText(trimmed);
      return;
    }

    setIsAnalyzing(true);
    try {
      const res = await onPredictSingle(trimmed);
      setLatestResult({ text: trimmed, result: res });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Analysis failed.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleTryExample = () => {
    const sample = SAMPLE_EXAMPLES[exampleIdx % SAMPLE_EXAMPLES.length];
    setText(sample);
    setExampleIdx((i) => i + 1);
    setLocalError(null);
  };

  const activeError = uploadError || localError;

  const sentimentCaption = (lbl: SentimentLabel) =>
    lbl === "Positive"
      ? "This text expresses a positive sentiment."
      : lbl === "Neutral"
        ? "This text carries a balanced or neutral tone."
        : "This text expresses a negative sentiment.";

  return (
    <div className="space-y-5">
      {/* ── HERO SECTION: Headline + Glowing 3D Wireframe Brain ──────────── */}
      <section className="relative grid gap-6 lg:grid-cols-12 lg:items-center pt-1 pb-2">
        <div className="lg:col-span-6 space-y-4 z-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/35 bg-violet-500/10 px-3 py-1 text-[11px] font-medium text-violet-200 backdrop-blur-md">
            <span>AI-Powered Sentiment Intelligence</span>
            <Sparkles className="h-3 w-3 text-amber-300" />
          </div>

          <h1 className="font-display text-3xl font-extrabold tracking-tight leading-[1.08] sm:text-[42px]">
            <span className="text-foreground">Every word tells a story.</span>
            <br />
            <span className="bg-gradient-to-r from-violet-400 via-purple-400 to-cyan-300 bg-clip-text text-transparent">
              Discover its sentiment.
            </span>
          </h1>

          <p className="max-w-lg text-sm leading-relaxed text-muted-foreground">
            Transform language into intelligence with advanced AI-powered sentiment analysis across
            live text, CSV, JSON, PDF, ODT, and plain text documents.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                setInputMode("text");
                setTimeout(() => editorRef.current?.focus(), 60);
              }}
              className="neon-btn-primary inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold cursor-pointer"
            >
              <span>Start Analyzing</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setInputMode("file")}
              className="neon-card inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium text-foreground cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Upload Dataset</span>
            </button>
          </div>
        </div>

        {/* Right Holographic Brain Visual + 3 Floating Glass Stat Badges */}
        <div className="relative lg:col-span-6 flex items-center justify-center min-h-[250px] sm:min-h-[290px]">
          {/* Soft ambient halo behind brain */}
          <div className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-tr from-violet-600/30 via-indigo-500/20 to-cyan-400/20 blur-3xl" />

          <NeonBrainVisual />

          {/* Floating Positive Badge */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="neon-card animate-float-gentle absolute top-4 left-2 sm:left-8 z-10 rounded-xl px-3.5 py-2.5 flex items-center gap-3"
          >
            <div>
              <div className="text-[11px] font-medium text-emerald-400">Positive</div>
              <div className="font-display text-lg font-bold tabular-nums leading-tight">
                {posPct.toFixed(1)}%
              </div>
            </div>
            <MiniSparkline data={posSpark} color={COLORS.Positive} width={54} height={28} />
          </motion.div>

          {/* Floating Negative Badge */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.22 }}
            className="neon-card animate-float-delayed absolute top-14 right-0 sm:right-2 z-10 rounded-xl px-3.5 py-2.5 flex items-center gap-3"
          >
            <div>
              <div className="text-[11px] font-medium text-rose-400">Negative</div>
              <div className="font-display text-lg font-bold tabular-nums leading-tight">
                {negPct.toFixed(1)}%
              </div>
            </div>
            <MiniSparkline data={negSpark} color={COLORS.Negative} width={54} height={28} />
          </motion.div>

          {/* Floating Neutral Badge */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.34 }}
            className="neon-card animate-float-slow absolute bottom-4 right-4 sm:right-14 z-10 rounded-xl px-3.5 py-2.5 flex items-center gap-3"
          >
            <div>
              <div className="text-[11px] font-medium text-amber-400">Neutral</div>
              <div className="font-display text-lg font-bold tabular-nums leading-tight">
                {neuPct.toFixed(1)}%
              </div>
            </div>
            <MiniSparkline data={neuSpark} color={COLORS.Neutral} width={54} height={28} />
          </motion.div>
        </div>
      </section>

      {/* ── 4 KPI SPARKLINE CARDS ROW ────────────────────────────────────── */}
      <section className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="neon-card rounded-2xl p-4 flex items-center justify-between gap-2">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-violet-400/40 bg-violet-500/20 text-violet-300">
                <TrendingUp className="h-4 w-4" />
              </span>
              <span className="text-xs text-muted-foreground truncate">Total Analyses</span>
            </div>
            <div className="font-display text-2xl font-bold tabular-nums pt-1">
              {totalCount.toLocaleString()}
            </div>
            <div className="text-[11px] text-emerald-400">
              {activeData ? "Active dataset" : history.length > 0 ? "Live session" : "Ready"}
            </div>
          </div>
          <MiniSparkline data={totalSpark} color={COLORS.Blue} width={88} height={42} />
        </div>

        <div className="neon-card rounded-2xl p-4 flex items-center justify-between gap-2">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-400/40 bg-emerald-500/15 text-emerald-400">
                <Smile className="h-4 w-4" />
              </span>
              <span className="text-xs text-muted-foreground truncate">Positive</span>
            </div>
            <div className="font-display text-2xl font-bold tabular-nums pt-1">
              {posPct.toFixed(1)}%
            </div>
            <div className="text-[11px] text-emerald-400 tabular-nums">
              {posCount.toLocaleString()} entries
            </div>
          </div>
          <MiniSparkline data={posSpark} color={COLORS.Positive} width={88} height={42} />
        </div>

        <div className="neon-card rounded-2xl p-4 flex items-center justify-between gap-2">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-rose-400/40 bg-rose-500/15 text-rose-400">
                <Frown className="h-4 w-4" />
              </span>
              <span className="text-xs text-muted-foreground truncate">Negative</span>
            </div>
            <div className="font-display text-2xl font-bold tabular-nums pt-1">
              {negPct.toFixed(1)}%
            </div>
            <div className="text-[11px] text-rose-400 tabular-nums">
              {negCount.toLocaleString()} entries
            </div>
          </div>
          <MiniSparkline data={negSpark} color={COLORS.Negative} width={88} height={42} />
        </div>

        <div className="neon-card rounded-2xl p-4 flex items-center justify-between gap-2">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-amber-400/40 bg-amber-500/15 text-amber-400">
                <Meh className="h-4 w-4" />
              </span>
              <span className="text-xs text-muted-foreground truncate">Neutral</span>
            </div>
            <div className="font-display text-2xl font-bold tabular-nums pt-1">
              {neuPct.toFixed(1)}%
            </div>
            <div className="text-[11px] text-amber-400 tabular-nums">
              {neuCount.toLocaleString()} entries
            </div>
          </div>
          <MiniSparkline data={neuSpark} color={COLORS.Neutral} width={88} height={42} />
        </div>
      </section>

      {/* ── CENTERPIECE: Analyze Sentiment (Left) + Analysis Result (Right) ─ */}
      <section className="grid gap-4 lg:grid-cols-12">
        {/* Left: Analyze Sentiment Card */}
        <div className="neon-card rounded-2xl p-5 lg:col-span-7 flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-violet-400" />
              <h2 className="font-display text-base font-semibold">Analyze Sentiment</h2>
            </div>

            <div className="inline-flex rounded-full neon-inset p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setInputMode("text")}
                className={cn(
                  "rounded-full px-3 py-1 font-medium transition-all cursor-pointer",
                  inputMode === "text"
                    ? "bg-violet-500/30 text-white"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Text
              </button>
              <button
                type="button"
                onClick={() => setInputMode("file")}
                className={cn(
                  "rounded-full px-3 py-1 font-medium transition-all cursor-pointer",
                  inputMode === "file"
                    ? "bg-violet-500/30 text-white"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                CSV / JSON / PDF / ODT
              </button>
            </div>
          </div>

          {inputMode === "text" ? (
            <div className="space-y-3.5">
              <div className="rounded-xl neon-inset transition-all focus-within:border-violet-400/70 focus-within:shadow-[0_0_24px_-8px_rgba(139,92,246,0.65)]">
                <textarea
                  ref={editorRef}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={2000}
                  rows={5}
                  placeholder="Type or paste your text here...&#10;Discover the sentiment behind your words."
                  className="w-full resize-none bg-transparent p-4 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/60 outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <span className="text-xs text-muted-foreground tabular-nums">
                  {text.length}/2000 characters
                  {lineCount > 1 && ` · ${lineCount} lines (batch)`}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTryExample}
                    className="neon-inset inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-foreground hover:border-violet-400/50 transition-colors cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-violet-300" />
                    Try Example
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setText("");
                      setLocalError(null);
                    }}
                    className="neon-inset inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear
                  </button>
                  <button
                    type="button"
                    disabled={isAnalyzing || isUploading}
                    onClick={() => void handleAnalyze()}
                    className="neon-btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {lineCount > 1 ? `Analyze ${lineCount} Lines →` : "Analyze Text →"}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div
              role="button"
              tabIndex={0}
              onClick={() => !isUploading && fileRef.current?.click()}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === " ") && !isUploading) {
                  e.preventDefault();
                  fileRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files?.[0]) {
                  void onUploadFile(e.dataTransfer.files[0]);
                }
              }}
              className={cn(
                "flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center cursor-pointer neon-inset transition-all",
                isDragging ? "border-violet-400 shadow-[0_0_24px_-6px_rgba(139,92,246,0.7)]" : "hover:border-violet-400/50"
              )}
            >
              <input
                ref={fileRef}
                type="file"
                accept=".json,.jsonl,.csv,.pdf,.odt,.txt,.md"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.[0]) {
                    void onUploadFile(e.target.files[0]);
                  }
                  e.target.value = "";
                }}
              />
              {isUploading ? (
                <AIProcessingIndicator label="Validating schema & scoring dataset..." />
              ) : (
                <>
                  <FileSpreadsheet className="h-8 w-8 text-violet-400 mb-2" />
                  <p className="text-sm font-medium">
                    Drop JSON, CSV, PDF, ODT, or TXT here, or{" "}
                    <span className="text-violet-400 underline">browse</span>
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Auto-detects review text column · Rejects invalid files
                  </p>
                  <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-violet-400/40 px-3 py-1 text-xs text-violet-300">
                    <Upload className="h-3 w-3" /> Select File
                  </span>
                </>
              )}
            </div>
          )}

          {activeError && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/12 px-3.5 py-2 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{activeError}</span>
            </div>
          )}
        </div>

        {/* Right: Analysis Result Card */}
        <div className="neon-card rounded-2xl p-5 lg:col-span-5 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
              </span>
              <h2 className="font-display text-base font-semibold">Analysis Result</h2>
            </div>

            <span className="rounded-full border border-emerald-400/35 bg-emerald-500/12 px-3 py-0.5 text-[11px] font-medium text-emerald-300 tabular-nums">
              Confidence: {displayed ? `${displayed.confidence.toFixed(1)}%` : "—"}
            </span>
          </div>

          {isAnalyzing ? (
            <AIProcessingIndicator label="Running Hybrid Ensemble + VADER..." />
          ) : displayed ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <SentimentFaceOrb sentiment={displayed.sentiment} />
                  <div className="min-w-0">
                    <div
                      className={cn(
                        "font-display text-2xl font-bold leading-tight",
                        displayed.sentiment === "Positive"
                          ? "text-emerald-400"
                          : displayed.sentiment === "Neutral"
                            ? "text-amber-400"
                            : "text-rose-400"
                      )}
                    >
                      {displayed.sentiment}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {sentimentCaption(displayed.sentiment)}
                    </p>
                  </div>
                </div>

                <RadialConfidenceGauge
                  value={displayed.confidence}
                  sentiment={displayed.sentiment}
                  size={84}
                />
              </div>

              {/* 3 Horizontal Probability Bars */}
              <div className="space-y-2.5 pt-1">
                {(
                  [
                    { lbl: "Positive", color: "#10f4a0" },
                    { lbl: "Neutral", color: "#fbbf24" },
                    { lbl: "Negative", color: "#f43f5e" },
                  ] as const
                ).map(({ lbl, color }) => {
                  const pct = (displayed.probabilities[lbl] ?? 0) * 100;
                  return (
                    <div key={lbl} className="grid grid-cols-12 items-center gap-2 text-xs">
                      <span className="col-span-3 text-muted-foreground">{lbl}</span>
                      <div className="col-span-7 h-2 overflow-hidden rounded-full bg-white/10">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.round(pct)}%` }}
                          transition={{ duration: 0.6, ease: "easeOut" }}
                          className="h-full rounded-full"
                          style={{
                            backgroundColor: color,
                            boxShadow: `0 0 10px ${color}`,
                          }}
                        />
                      </div>
                      <span className="col-span-2 text-right font-semibold tabular-nums">
                        {pct.toFixed(1)}%
                      </span>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setShowDetails(true)}
                className="neon-inset w-full rounded-xl py-2 text-xs font-medium text-foreground hover:border-violet-400/50 transition-colors cursor-pointer"
              >
                View Details →
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-center space-y-2">
              <SentimentFaceOrb sentiment="Positive" size="lg" />
              <p className="text-sm font-medium pt-2">Waiting for input</p>
              <p className="text-xs text-muted-foreground max-w-[240px]">
                Click <strong>Try Example</strong> or paste text on the left and press{" "}
                <strong>Analyze Text</strong>.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* ── BOTTOM 3-COLUMN BENTO: Trends + Distribution + Recent Activity ── */}
      <section className="grid gap-4 lg:grid-cols-12">
        {/* Sentiment Trends */}
        <div className="neon-card rounded-2xl p-5 lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-violet-500/20 text-violet-300">
                <BarChart2 className="h-3.5 w-3.5" />
              </span>
              <h3 className="font-display text-sm font-semibold">Sentiment Trends</h3>
            </div>
            <span className="rounded-full neon-inset px-2.5 py-0.5 text-[11px] text-muted-foreground">
              {activeData ? "Dataset Sequence" : "Recent Analyses"}
            </span>
          </div>

          {trendData.length >= 2 ? (
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData}>
                  <defs>
                    <linearGradient id="neonPosArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#a855f7" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="neonBlueArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#9b97b8" }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "#9b97b8" }} axisLine={false} tickLine={false} width={28} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "10px",
                      fontSize: "12px",
                      border: "1px solid rgba(139,92,246,0.35)",
                      backgroundColor: "rgba(12,10,29,0.92)",
                      color: "#f5f4ff",
                    }}
                  />
                  <Area type="monotone" dataKey="Positive" stroke="#c084fc" strokeWidth={2} fill="url(#neonPosArea)" />
                  <Area type="monotone" dataKey="Neutral" stroke="#38bdf8" strokeWidth={2} fill="url(#neonBlueArea)" />
                  <Area type="monotone" dataKey="Negative" stroke="#f43f5e" strokeWidth={1.6} fill="none" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-44 items-center justify-center rounded-xl neon-inset text-xs text-muted-foreground">
              Analyze at least 2 items or upload a dataset to plot live trends.
            </div>
          )}
        </div>

        {/* Sentiment Distribution */}
        <div className="neon-card rounded-2xl p-5 lg:col-span-3 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold">Sentiment Distribution</h3>
            {activeData && (
              <button
                type="button"
                onClick={onOpenAnalytics}
                className="text-[11px] text-violet-300 hover:underline cursor-pointer"
              >
                Explore
              </button>
            )}
          </div>

          <div className="flex items-center gap-3 pt-1">
            <div className="h-32 w-32 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={totalCount > 0 ? distData : [{ name: "Empty", value: 1, pct: 100 }]}
                    dataKey="value"
                    innerRadius={36}
                    outerRadius={54}
                    paddingAngle={totalCount > 0 ? 3 : 0}
                    stroke="none"
                  >
                    {totalCount > 0 ? (
                      distData.map((d) => (
                        <Cell
                          key={d.name}
                          fill={COLORS[d.name as SentimentLabel]}
                        />
                      ))
                    ) : (
                      <Cell fill="rgba(148,163,184,0.2)" />
                    )}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2.5 text-xs flex-1">
              {distData.map((d) => (
                <div key={d.name} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{
                        backgroundColor: COLORS[d.name as SentimentLabel],
                        boxShadow: `0 0 8px ${COLORS[d.name as SentimentLabel]}`,
                      }}
                    />
                    {d.name}
                  </span>
                  <span className="font-semibold tabular-nums">{d.pct.toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="neon-card rounded-2xl p-5 lg:col-span-3 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold">Recent Activity</h3>
            <button
              type="button"
              onClick={onOpenHistory}
              className="text-[11px] text-violet-300 hover:underline cursor-pointer"
            >
              View All →
            </button>
          </div>

          <div className="space-y-2">
            {history.length > 0 ? (
              history.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-2.5 rounded-xl neon-inset px-3 py-2 text-xs"
                >
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full shrink-0",
                      item.sentiment === "Positive"
                        ? "bg-emerald-400"
                        : item.sentiment === "Neutral"
                          ? "bg-amber-400"
                          : "bg-rose-400"
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-foreground">"{item.text}"</p>
                    <p className="text-[10px] text-muted-foreground tabular-nums">
                      {item.sentiment} · {item.confidence.toFixed(1)}% · {item.timestamp}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <div className="flex h-28 items-center justify-center rounded-xl neon-inset px-3 text-center text-xs text-muted-foreground">
                Your latest analyses will appear here.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── View Details Glass Modal ─────────────────────────────────────── */}
      <AnimatePresence>
        {showDetails && displayed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowDetails(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="neon-sidebar w-full max-w-lg rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <SentimentFaceOrb sentiment={displayed.sentiment} size="sm" />
                  <div>
                    <div className="font-display text-base font-bold">{displayed.sentiment}</div>
                    <div className="text-[11px] text-muted-foreground tabular-nums">
                      Confidence: {displayed.confidence.toFixed(1)}% · VADER: {displayed.vaderLabel} (
                      {displayed.vaderCompound >= 0 ? "+" : ""}
                      {displayed.vaderCompound.toFixed(3)})
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDetails(false)}
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="rounded-xl neon-inset p-3.5 space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Original Text
                </div>
                <p className="text-sm leading-relaxed text-foreground">{displayed.text}</p>
              </div>

              <div className="rounded-xl neon-inset p-3.5 space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Preprocessed & Lemmatized Tokens
                </div>
                <code className="block break-words font-mono text-xs text-violet-300">
                  {displayed.cleanedText || "(empty after preprocessing)"}
                </code>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
