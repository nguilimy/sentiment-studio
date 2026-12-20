import { useEffect, useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import {
  Activity,
  BarChart3,
  Bell,
  Clock,
  Diamond,
  FileText,
  Home,
  Moon,
  Search,
  Settings,
  Sun,
  Upload,
  User,
  X,
} from "lucide-react";
import { HistoryView } from "@/components/HistoryView";
import { LivePredictor } from "@/components/LivePredictor";
import { ModelPerformance } from "@/components/ModelPerformance";
import { NeonDashboard, type HistoryItem } from "@/components/NeonDashboard";
import { ResultsOverview } from "@/components/ResultsOverview";
import { BrainLogoMark } from "@/components/ui/neon-primitives";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AnalyzeResponse, PredictResponse } from "@/types/sentiment";

type ViewId = "home" | "analysis" | "analytics" | "history" | "reports" | "settings";

const STORAGE_KEY = "sentiment_studio_history_v1";

function loadHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as HistoryItem[]) : [];
  } catch {
    return [];
  }
}

export function App() {
  const [dark, setDark] = useState(true);
  const [activeView, setActiveView] = useState<ViewId>("home");
  const [activeData, setActiveData] = useState<AnalyzeResponse | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>(() => loadHistory());
  const [searchQuery, setSearchQuery] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(0, 60)));
    } catch {
      // ignore storage quota errors
    }
  }, [history]);

  const handlePredictSingle = async (text: string): Promise<PredictResponse> => {
    const res = await fetch("/api/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        session_id: activeData?.session_id || null,
      }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.detail || "Prediction failed.");
    }
    const data: PredictResponse = await res.json();
    const confidence = Math.max(...Object.values(data.ml.probabilities)) * 100;
    const entry: HistoryItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text,
      sentiment: data.ml.label,
      confidence,
      vaderLabel: data.vader.label,
      vaderCompound: data.vader.scores.compound,
      probabilities: data.ml.probabilities,
      cleanedText: data.ml.cleaned_text,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    setHistory((prev) => [entry, ...prev].slice(0, 60));
    return data;
  };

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
        body: JSON.stringify({ text, title: "Written text batch" }),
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

  const navItems: {
    id: ViewId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: "home", label: "Home", icon: Home },
    { id: "analysis", label: "Sentiment Analysis", icon: Activity },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "history", label: "History", icon: Clock },
    { id: "reports", label: "Reports", icon: FileText },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen neon-ribbon-bg text-foreground flex">
        {/* ── Left Fixed Neon Glass Sidebar ──────────────────────────────── */}
        <aside className="hidden md:flex flex-col justify-between sticky top-0 h-screen w-[240px] shrink-0 p-3 z-30">
          <div className="neon-sidebar flex h-full flex-col justify-between rounded-2xl p-3.5">
            <div className="space-y-6">
              {/* Brand */}
              <button
                type="button"
                onClick={() => setActiveView("home")}
                className="flex items-center gap-2.5 px-1 pt-1 text-left cursor-pointer"
              >
                <BrainLogoMark />
                <div className="leading-tight">
                  <div className="font-display text-sm font-bold text-foreground">
                    Sentiment
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-sm font-bold text-foreground">Studio</span>
                    <span className="rounded-md bg-gradient-to-r from-violet-600 to-indigo-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                      AI
                    </span>
                  </div>
                </div>
              </button>

              {/* Nav links */}
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const active = activeView === item.id;
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveView(item.id)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium transition-all cursor-pointer",
                        active
                          ? "neon-pill-active"
                          : "text-muted-foreground hover:text-foreground hover:bg-violet-500/10"
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Bottom Promo / Upload Card + Profile */}
            <div className="space-y-3">
              <div className="neon-card rounded-2xl p-3.5 text-center space-y-2.5 bg-gradient-to-b from-violet-600/20 to-indigo-900/20">
                <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/25 text-violet-300 shadow-[0_0_18px_-4px_rgba(167,139,250,0.9)]">
                  <Diamond className="h-4 w-4" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-foreground">
                    Batch Dataset Mode
                  </div>
                  <p className="text-[10px] text-muted-foreground leading-snug">
                    Upload CSV, JSON, PDF, ODT or TXT files
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveView("home")}
                  className="neon-btn-primary w-full rounded-xl py-1.5 text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Upload className="h-3 w-3" />
                  Analyze File →
                </button>
              </div>

              <div className="neon-inset flex items-center gap-2.5 rounded-xl px-2.5 py-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-cyan-400 text-white">
                  <User className="h-4 w-4" />
                </div>
                <div className="min-w-0 leading-tight">
                  <div className="truncate text-xs font-semibold text-foreground">
                    Alex Johnson
                  </div>
                  <div className="text-[10px] text-amber-300">AI Studio Workspace</div>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* ── Main Content Shell ─────────────────────────────────────────── */}
        <div className="relative z-10 flex flex-1 flex-col min-w-0 pb-24 md:pb-8">
          {/* Top Search & Utility Header */}
          <header className="sticky top-0 z-20 px-4 pt-3 sm:px-6">
            <div className="mx-auto flex h-12 max-w-[1280px] items-center justify-between gap-4">
              {/* Mobile Logo */}
              <div className="md:hidden flex items-center gap-2">
                <BrainLogoMark className="h-8 w-8" />
                <span className="font-display text-sm font-bold">Sentiment AI</span>
              </div>

              {/* Search Bar */}
              <div className="hidden sm:flex items-center gap-2 rounded-full neon-card px-3.5 py-1.5 w-full max-w-sm">
                <Search className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (activeView === "home" && e.target.value.trim()) {
                      setActiveView("history");
                    }
                  }}
                  placeholder="Search anything... ⌘K"
                  className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="text-muted-foreground hover:text-foreground cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Right Utility Controls */}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setDark((d) => !d)}
                  aria-label="Toggle theme"
                  className="neon-card flex h-9 w-9 items-center justify-center rounded-full text-foreground cursor-pointer"
                >
                  {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView("history")}
                  aria-label="Recent activity"
                  className="neon-card relative flex h-9 w-9 items-center justify-center rounded-full text-foreground cursor-pointer"
                >
                  <Bell className="h-4 w-4" />
                  {history.length > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                      {Math.min(history.length, 99)}
                    </span>
                  )}
                </button>
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-violet-400/50 bg-gradient-to-br from-violet-600 to-cyan-500 text-white shadow-[0_0_16px_-4px_rgba(139,92,246,0.8)]">
                  <User className="h-4 w-4" />
                </div>
              </div>
            </div>
          </header>

          {/* Active Page */}
          <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-4 sm:px-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeView}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
              >
                {activeView === "home" && (
                  <NeonDashboard
                    history={history}
                    activeData={activeData}
                    onPredictSingle={handlePredictSingle}
                    onUploadFile={handleUpload}
                    onAnalyzeBatchText={handleAnalyzeBatchText}
                    onOpenHistory={() => setActiveView("history")}
                    onOpenAnalytics={() => setActiveView("analytics")}
                    isUploading={isUploading}
                    uploadError={uploadError}
                  />
                )}

                {activeView === "analysis" && (
                  <LivePredictor
                    sessionId={activeData?.session_id}
                    datasetName={activeData?.dataset_name}
                  />
                )}

                {activeView === "analytics" &&
                  (activeData ? (
                    <ResultsOverview data={activeData} />
                  ) : (
                    <div className="neon-card rounded-2xl p-12 text-center space-y-3">
                      <BarChart3 className="h-8 w-8 mx-auto text-violet-400" />
                      <h2 className="font-display text-lg font-bold">No dataset uploaded yet</h2>
                      <p className="text-xs text-muted-foreground max-w-md mx-auto">
                        Upload a CSV, JSON, PDF, ODT, or TXT file from Home to unlock full dataset
                        analytics, charts, and searchable review tables.
                      </p>
                      <Button onClick={() => setActiveView("home")}>Go to Home</Button>
                    </div>
                  ))}

                {activeView === "history" && (
                  <HistoryView
                    history={history}
                    searchQuery={searchQuery}
                    onClearHistory={() => setHistory([])}
                  />
                )}

                {activeView === "reports" &&
                  (activeData ? (
                    <ModelPerformance data={activeData} />
                  ) : (
                    <div className="neon-card rounded-2xl p-12 text-center space-y-3">
                      <FileText className="h-8 w-8 mx-auto text-violet-400" />
                      <h2 className="font-display text-lg font-bold">Model Reports</h2>
                      <p className="text-xs text-muted-foreground max-w-md mx-auto">
                        Upload a labeled dataset (with rating/sentiment column) to generate a
                        confusion matrix, F1 benchmarks, and predictive n-gram report.
                      </p>
                      <Button onClick={() => setActiveView("home")}>Upload Dataset</Button>
                    </div>
                  ))}

                {activeView === "settings" && (
                  <div className="space-y-5 max-w-2xl">
                    <div>
                      <h2 className="font-display text-2xl font-bold tracking-tight">Settings</h2>
                      <p className="text-xs text-muted-foreground">
                        Customize appearance and workspace preferences.
                      </p>
                    </div>
                    <div className="neon-card rounded-2xl p-5 flex items-center justify-between">
                      <div>
                        <div className="text-sm font-semibold">Theme Appearance</div>
                        <p className="text-xs text-muted-foreground">
                          Currently using {dark ? "Neon Dark" : "Pearl Light"} mode.
                        </p>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => setDark((d) => !d)}>
                        {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                        Switch to {dark ? "Light" : "Dark"}
                      </Button>
                    </div>
                    <div className="neon-card rounded-2xl p-5 flex items-center justify-between">
                      <div>
                        <div className="text-sm font-semibold">Clear Local History</div>
                        <p className="text-xs text-muted-foreground">
                          Remove {history.length} saved analysis entries from this browser.
                        </p>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => setHistory([])}>
                        Clear History
                      </Button>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        {/* ── Mobile Bottom Dock ─────────────────────────────────────────── */}
        <nav className="fixed bottom-3 inset-x-3 z-40 rounded-2xl neon-sidebar md:hidden">
          <div className="flex items-center justify-around px-2 py-1.5">
            {navItems.slice(0, 5).map((item) => {
              const active = activeView === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={cn(
                    "flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1.5 text-[10px] font-medium",
                    active ? "text-violet-300" : "text-muted-foreground"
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
