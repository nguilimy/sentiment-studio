import React, { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  Loader2,
  PenLine,
  Sparkles,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface UploadViewProps {
  onUploadFile: (file: File) => Promise<void>;
  onAnalyzeText: (text: string) => Promise<void>;
  isLoading: boolean;
  error: string | null;
}

const SAMPLE_BATCH_TEXT = [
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

export function UploadView({
  onUploadFile,
  onAnalyzeText,
  isLoading,
  error,
}: UploadViewProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"file" | "text">("file");
  const [isDragging, setIsDragging] = useState(false);
  const [writtenText, setWrittenText] = useState("");

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || isLoading) return;
    await onUploadFile(files[0]);
  };

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!writtenText.trim() || isLoading) return;
    await onAnalyzeText(writtenText);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:py-14">
      {/* Editorial Header */}
      <div className="mb-8 space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-2xs">
          <Sparkles className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
          <span>Natural Language Processing · Sentiment Classification</span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Sentiment Studio</h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Upload a dataset (<span className="font-medium text-foreground">JSON, CSV, PDF, ODT, TXT</span>)
          or write text directly to classify sentiment, benchmark a Hybrid TF-IDF Ensemble against
          NLTK VADER, and export annotated results.
        </p>
      </div>

      {/* Input Studio Card */}
      <Card className="mb-6 shadow-sm">
        <CardHeader className="border-b border-border/70 pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">Input workspace</CardTitle>
              <CardDescription>
                Choose a file upload or paste reviews directly — nothing is shown until analyzed.
              </CardDescription>
            </div>

            <div className="inline-flex rounded-lg border border-border bg-muted/60 p-1">
              <button
                type="button"
                onClick={() => setMode("file")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all cursor-pointer",
                  mode === "file"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Upload className="h-3.5 w-3.5" />
                Upload file
              </button>
              <button
                type="button"
                onClick={() => setMode("text")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all cursor-pointer",
                  mode === "text"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <PenLine className="h-3.5 w-3.5" />
                Write / paste text
              </button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-5">
          {mode === "file" ? (
            <div className="space-y-4">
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
                  "group flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-11 text-center transition-all cursor-pointer",
                  isDragging
                    ? "border-blue-600 bg-blue-500/5 ring-4 ring-blue-500/10"
                    : "border-border bg-muted/25 hover:border-foreground/30 hover:bg-muted/45",
                  isLoading && "pointer-events-none opacity-75"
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
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 className="h-7 w-7 animate-spin text-blue-600 dark:text-blue-400" />
                    <div className="space-y-1">
                      <p className="text-sm font-medium">Validating schema and scoring text...</p>
                      <p className="text-xs text-muted-foreground">
                        Extracting content and running Hybrid TF-IDF Ensemble + VADER
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card shadow-xs transition-transform group-hover:scale-105">
                      <FileSpreadsheet className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium">
                        Drop your file here, or{" "}
                        <span className="text-blue-600 underline underline-offset-4 dark:text-blue-400">
                          browse
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Automatic review column detection · Rejects files without natural-language text
                      </p>
                    </div>
                    <Button type="button" variant="outline" size="sm" className="mt-1">
                      Choose file
                    </Button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {ACCEPTED_FORMATS.map((f) => (
                  <div
                    key={f.ext}
                    className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/20 px-3 py-2 text-xs"
                  >
                    <span className="font-mono font-medium">{f.ext}</span>
                    <span className="text-[11px] text-muted-foreground">{f.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <form onSubmit={handleTextSubmit} className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-muted-foreground">
                  Enter one review per line (or paste a paragraph)
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setWrittenText(SAMPLE_BATCH_TEXT)}
                  className="h-7 text-xs"
                >
                  Load sample reviews
                </Button>
              </div>
              <textarea
                value={writtenText}
                onChange={(e) => setWrittenText(e.target.value)}
                rows={6}
                placeholder="Write or paste reviews here, one per line..."
                className="w-full rounded-xl border border-border bg-background p-3.5 text-sm leading-relaxed outline-none focus:ring-2 focus:ring-ring"
              />
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-muted-foreground tabular-nums">
                  {writtenText.trim()
                    ? `${writtenText.split(/\r?\n/).filter((l) => l.trim()).length} line(s) ready`
                    : "Waiting for text"}
                </span>
                <Button type="submit" disabled={isLoading || !writtenText.trim()}>
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileText className="h-4 w-4" />
                  )}
                  Analyze text
                </Button>
              </div>
            </form>
          )}

          {error && (
            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-400">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Capability Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="bg-card/80">
          <CardHeader className="pb-2">
            <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-muted/50">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <CardTitle>Multi-format ingestion</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Reads JSON, CSV, PDF, ODT, plain text, or direct input. Automatically validates
              natural-language text columns.
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/80">
          <CardHeader className="pb-2">
            <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-muted/50">
              <Layers className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            </div>
            <CardTitle>Adaptive NLP engine</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Labeled datasets train a custom Word (1–3) + Char (3–5) TF-IDF Ensemble; unlabeled
              inputs are scored with the pretrained model and VADER.
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/80">
          <CardHeader className="pb-2">
            <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-muted/50">
              <Download className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
            <CardTitle>Diagnostics & export</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Explore sentiment distributions, confusion matrices, predictive n-grams, and export
              scored results as CSV or JSON.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
