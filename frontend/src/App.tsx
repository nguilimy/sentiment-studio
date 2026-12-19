import React, { useEffect, useState } from "react";
import { BarChart3, Moon, Play, Rocket, Sun, UploadCloud } from "lucide-react";
import { LivePredictor } from "@/components/LivePredictor";
import { ModelPerformance } from "@/components/ModelPerformance";
import { ResultsOverview } from "@/components/ResultsOverview";
import { UploadView } from "@/components/UploadView";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { AnalyzeResponse } from "@/types/sentiment";

type TabId = "overview" | "predict" | "performance" | "about";

export function App() {
  const [dark, setDark] = useState(false);
  const [activeData, setActiveData] = useState<AnalyzeResponse | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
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
      setActiveTab("overview");
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Failed to analyze dataset.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleAnalyzeText = async (text: string) => {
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
      setActiveTab("overview");
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Failed to analyze written text.");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <BarChart3 className="h-4 w-4" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-semibold tracking-tight">Sentiment Studio</span>
              {activeData && (
                <Badge variant="secondary" className="hidden sm:inline-flex font-mono text-[11px]">
                  {activeData.dataset_name} · {activeData.summary.total_rows.toLocaleString()} rows
                </Badge>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeData && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setActiveData(null);
                  setUploadError(null);
                }}
              >
                <UploadCloud className="h-3.5 w-3.5" />
                Upload new dataset
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setDark((d) => !d)}
              aria-label="Toggle theme"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </header>

      {/* Main content */}
      {!activeData ? (
        <UploadView
          onUploadFile={handleUpload}
          onAnalyzeText={handleAnalyzeText}
          isLoading={isUploading}
          error={uploadError}
        />
      ) : (
        <main className="mx-auto max-w-6xl px-4 py-6 space-y-6">
          {/* Tab navigation */}
          <div className="flex flex-wrap items-center gap-1 border-b border-border pb-3">
            {(
              [
                { id: "overview", label: "Results overview", icon: BarChart3 },
                { id: "predict", label: "Live predictor", icon: Play },
                { id: "performance", label: "Model performance", icon: Rocket },
                { id: "about", label: "Architecture", icon: UploadCloud },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  activeTab === id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {activeTab === "overview" && <ResultsOverview data={activeData} />}
          {activeTab === "predict" && (
            <LivePredictor sessionId={activeData.session_id} datasetName={activeData.dataset_name} />
          )}
          {activeTab === "performance" && <ModelPerformance data={activeData} />}
          {activeTab === "about" && (
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle>1. Smart ingestion</CardTitle>
                  <CardDescription>FastAPI + strict schema check</CardDescription>
                </CardHeader>
                <CardContent className="text-xs leading-relaxed text-muted-foreground">
                  Accepts any <code className="font-mono">.json</code>,{" "}
                  <code className="font-mono">.jsonl</code>, or{" "}
                  <code className="font-mono">.csv</code> dataset. Automatically detects review text
                  and rating/sentiment columns, rejecting files without natural-language text.
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>2. Hybrid NLP pipeline</CardTitle>
                  <CardDescription>Scikit-learn + NLTK</CardDescription>
                </CardHeader>
                <CardContent className="text-xs leading-relaxed text-muted-foreground">
                  Contraction expansion, negation-preserving stopwords, WordNet lemmatization, and
                  a Word (1–3) + Char (3–5) TF-IDF feature union feeding a Calibrated LinearSVC +
                  Logistic Regression soft ensemble.
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>3. Modern React UI</CardTitle>
                  <CardDescription>Tailwind CSS + shadcn/ui</CardDescription>
                </CardHeader>
                <CardContent className="text-xs leading-relaxed text-muted-foreground">
                  Built with Vite, React, TypeScript, Tailwind CSS v4, shadcn/ui primitives, and
                  Recharts for responsive charts and instant client-side table filtering.
                </CardContent>
              </Card>
            </div>
          )}
        </main>
      )}
    </div>
  );
}

export default App;
