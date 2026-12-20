import { useEffect, useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import {
  Activity,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Layers,
  Moon,
  Plus,
  Sparkles,
  Sun,
  User,
} from "lucide-react";
import { LivePredictor } from "@/components/LivePredictor";
import { ModelPerformance } from "@/components/ModelPerformance";
import { ResultsOverview } from "@/components/ResultsOverview";
import { StudioHome } from "@/components/StudioHome";
import { Badge } from "@/components/ui/badge";
import { BrandMark } from "@/components/ui/brand";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { AnalyzeResponse } from "@/types/sentiment";

type ViewId = "studio" | "analytics" | "predictor" | "models" | "architecture";

const VIEW_META: Record<ViewId, { title: string; group: string }> = {
  studio: { title: "AI Workspace", group: "Workspace" },
  analytics: { title: "Analytics Overview", group: "Analytics" },
  predictor: { title: "Live Predictor", group: "Analytics" },
  models: { title: "Model Performance", group: "Intelligence" },
  architecture: { title: "System Architecture", group: "Intelligence" },
};

export function App() {
  const [dark, setDark] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [activeView, setActiveView] = useState<ViewId>("studio");
  const [activeData, setActiveData] = useState<AnalyzeResponse | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const handleUpload = async (file: File) => {
    setIsUploading(true);
    setUploadError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail || "Failed to analyze dataset.");
      }
      const data: AnalyzeResponse = await res.json();
      setActiveData(data);
      setActiveView("analytics");
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Failed to analyze dataset.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleAnalyzeBatchText = async (text: string) => {
    setIsUploading(true);
    setUploadError(null);
    try {
      const res = await fetch("/api/analyze-text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, title: "Written text input" }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail || "Failed to analyze written text.");
      }
      const data: AnalyzeResponse = await res.json();
      setActiveData(data);
      setActiveView("analytics");
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Failed to analyze written text.");
    } finally {
      setIsUploading(false);
    }
  };

  const navGroups: {
    group: string;
    items: {
      id: ViewId;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      requiresData?: boolean;
    }[];
  }[] = [
    {
      group: "Workspace",
      items: [{ id: "studio", label: "AI Workspace", icon: Sparkles }],
    },
    {
      group: "Analytics",
      items: [
        { id: "analytics", label: "Analytics", icon: BarChart3, requiresData: true },
        { id: "predictor", label: "Live Predictor", icon: Activity },
      ],
    },
    {
      group: "Intelligence",
      items: [
        { id: "models", label: "Model Metrics", icon: Cpu, requiresData: true },
        { id: "architecture", label: "Architecture", icon: Layers },
      ],
    },
  ];

  const flatNav = navGroups.flatMap((g) => g.items);

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen bg-background text-foreground bg-spatial-grid flex">
        {/* Atmospheric Lighting + Fine Grain */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
          <div className="absolute inset-0 bg-noise" />
          <div className="absolute -top-44 left-1/5 h-[520px] w-[620px] rounded-full bg-violet-600/20 blur-[140px] animate-drift-slow" />
          <div className="absolute top-1/3 -right-40 h-[440px] w-[540px] rounded-full bg-blue-500/15 blur-[140px]" />
          <div className="absolute -bottom-36 left-1/3 h-[380px] w-[480px] rounded-full bg-indigo-500/15 blur-[140px]" />
        </div>

        {/* ── Floating Glassmorphic Sidebar (Desktop) ────────────────────── */}
        <aside
          className={cn(
            "hidden md:flex flex-col justify-between sticky top-0 h-screen z-30 p-3.5 transition-all duration-300",
            collapsed ? "w-[88px]" : "w-[260px]"
          )}
        >
          <div className="glass-nav flex h-full flex-col justify-between rounded-2xl p-3">
            <div className="space-y-6">
              {/* Brand */}
              <div className="flex items-center justify-between px-1 pt-1">
                <div className="flex items-center gap-2.5 overflow-hidden">
                  <BrandMark />
                  {!collapsed && (
                    <div className="truncate">
                      <div className="font-display text-sm font-bold tracking-tight">
                        Sentiment Studio
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        Emotion Intelligence
                      </div>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setCollapsed((c) => !c)}
                  aria-label="Toggle sidebar"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors cursor-pointer"
                >
                  {collapsed ? (
                    <ChevronRight className="h-4 w-4" />
                  ) : (
                    <ChevronLeft className="h-4 w-4" />
                  )}
                </button>
              </div>

              {/* Grouped Navigation */}
              <div className="space-y-4">
                {navGroups.map((grp) => (
                  <div key={grp.group} className="space-y-1">
                    {!collapsed && (
                      <div className="px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                        {grp.group}
                      </div>
                    )}
                    {grp.items.map((item) => {
                      const disabled = item.requiresData && !activeData;
                      const active = activeView === item.id;
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => setActiveView(item.id)}
                          title={collapsed ? item.label : undefined}
                          className={cn(
                            "relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer",
                            disabled && "opacity-35 cursor-not-allowed",
                            active
                              ? "text-foreground"
                              : "text-muted-foreground hover:text-foreground hover:bg-accent/40"
                          )}
                        >
                          {active && (
                            <motion.span
                              layoutId="sidebar-active-pill"
                              transition={{ type: "spring", stiffness: 360, damping: 30 }}
                              className="absolute inset-0 rounded-xl border border-violet-500/35 bg-gradient-to-r from-violet-500/18 to-indigo-500/12 shadow-[0_0_20px_-6px_rgba(139,92,246,0.5)]"
                            />
                          )}
                          <Icon
                            className={cn(
                              "relative z-10 h-4 w-4 shrink-0",
                              active && "text-violet-400"
                            )}
                          />
                          {!collapsed && (
                            <span className="relative z-10 truncate">{item.label}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Dataset & New Analysis */}
            <div className="space-y-2.5">
              {activeData && !collapsed && (
                <div className="rounded-xl glass-inset p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Badge variant="positive" className="text-[10px]">
                      Active
                    </Badge>
                    <span className="text-[10px] tabular-nums text-muted-foreground">
                      {activeData.summary.total_rows.toLocaleString()} rows
                    </span>
                  </div>
                  <p className="truncate font-mono text-[11px] font-medium">
                    {activeData.dataset_name}
                  </p>
                </div>
              )}

              <Button
                variant="outline"
                size="sm"
                className="w-full justify-center"
                onClick={() => {
                  setActiveData(null);
                  setUploadError(null);
                  setActiveView("studio");
                }}
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                {!collapsed && <span>New Analysis</span>}
              </Button>
            </div>
          </div>
        </aside>

        {/* ── Main Content Shell ─────────────────────────────────────────── */}
        <div className="relative z-10 flex flex-1 flex-col min-w-0 pb-24 md:pb-10">
          {/* Floating Glass Top Bar */}
          <header className="sticky top-0 z-20 px-4 pt-3.5 sm:px-6">
            <div className="mx-auto flex h-14 max-w-6xl items-center justify-between rounded-2xl glass-nav px-4">
              <div className="flex items-center gap-2 text-xs">
                <div className="md:hidden">
                  <BrandMark className="h-7 w-7" />
                </div>
                <span className="hidden sm:inline font-medium text-muted-foreground">
                  {VIEW_META[activeView].group}
                </span>
                <span className="hidden sm:inline text-muted-foreground">/</span>
                <span className="font-display text-sm font-semibold text-foreground">
                  {VIEW_META[activeView].title}
                </span>
                {activeData && (
                  <Badge
                    variant="secondary"
                    className="hidden lg:inline-flex font-mono text-[10px] ml-2"
                  >
                    {activeData.dataset_name}
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setDark((d) => !d)}
                  aria-label="Toggle theme"
                  title={dark ? "Switch to Light theme" : "Switch to Dark theme"}
                >
                  {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </Button>
                <div className="hidden sm:flex items-center gap-2 rounded-full glass-inset px-3 py-1 text-xs">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-violet-500/20 text-violet-400">
                    <User className="h-3 w-3" />
                  </span>
                  <span className="font-medium">AI Studio</span>
                </div>
              </div>
            </div>
          </header>

          {/* Active View */}
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeView}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.24, ease: "easeOut" }}
              >
                {activeView === "studio" && (
                  <StudioHome
                    onUploadFile={handleUpload}
                    onAnalyzeBatchText={handleAnalyzeBatchText}
                    isLoading={isUploading}
                    error={uploadError}
                  />
                )}
                {activeView === "analytics" && activeData && (
                  <ResultsOverview data={activeData} />
                )}
                {activeView === "predictor" && (
                  <LivePredictor
                    sessionId={activeData?.session_id}
                    datasetName={activeData?.dataset_name}
                  />
                )}
                {activeView === "models" && activeData && (
                  <ModelPerformance data={activeData} />
                )}
                {activeView === "architecture" && (
                  <div className="space-y-6">
                    <div>
                      <h2 className="font-display text-2xl font-bold tracking-tight">
                        System Architecture
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        End-to-end NLP inference, validation, and spatial visualization stack.
                      </p>
                    </div>
                    <div className="grid gap-4 md:grid-cols-3">
                      <Card>
                        <CardHeader>
                          <CardTitle>1. Multi-Format Ingestion</CardTitle>
                          <CardDescription>FastAPI + strict schema validator</CardDescription>
                        </CardHeader>
                        <CardContent className="text-xs leading-relaxed text-muted-foreground">
                          Accepts <code className="font-mono">.json</code>,{" "}
                          <code className="font-mono">.jsonl</code>,{" "}
                          <code className="font-mono">.csv</code>,{" "}
                          <code className="font-mono">.pdf</code>,{" "}
                          <code className="font-mono">.odt</code>,{" "}
                          <code className="font-mono">.txt</code>, and direct written text.
                          Automatically detects review text and label columns.
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader>
                          <CardTitle>2. Hybrid NLP Pipeline</CardTitle>
                          <CardDescription>Scikit-learn + NLTK VADER</CardDescription>
                        </CardHeader>
                        <CardContent className="text-xs leading-relaxed text-muted-foreground">
                          Contraction expansion, negation-preserving stopwords, WordNet
                          lemmatization, and Word (1–3) + Char (3–5) TF-IDF features powering a
                          Calibrated LinearSVC + Logistic Regression ensemble.
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader>
                          <CardTitle>3. VisionOS Glass UI</CardTitle>
                          <CardDescription>React + Tailwind + Framer Motion</CardDescription>
                        </CardHeader>
                        <CardContent className="text-xs leading-relaxed text-muted-foreground">
                          Built with TypeScript, 4-tier glassmorphism tokens, Framer Motion
                          transitions, and Recharts visualizations with responsive mobile & desktop
                          navigation.
                        </CardContent>
                      </Card>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        {/* ── Mobile Glass Bottom Dock ───────────────────────────────────── */}
        <nav className="fixed bottom-3 inset-x-3 z-40 rounded-2xl glass-nav md:hidden">
          <div className="flex items-center justify-around px-2 py-1.5">
            {flatNav.slice(0, 4).map((item) => {
              const disabled = item.requiresData && !activeData;
              const active = activeView === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => setActiveView(item.id)}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-[10px] font-medium transition-colors",
                    disabled && "opacity-35",
                    active ? "text-violet-400" : "text-muted-foreground"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label.split(" ")[0]}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </MotionConfig>
  );
}

export default App;
