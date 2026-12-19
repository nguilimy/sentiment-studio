import React, { useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Download, FileJson, Layers, Loader2, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface UploadViewProps {
  onUpload: (file: File) => Promise<void>;
  isLoading: boolean;
  error: string | null;
}

export function UploadView({ onUpload, isLoading, error }: UploadViewProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || isLoading) return;
    await onUpload(files[0]);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:py-16">
      {/* Editorial header */}
      <div className="mb-8 space-y-3">
        <Badge variant="secondary" className="font-mono text-[11px] uppercase tracking-wider">
          NLP Text Classification
        </Badge>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Sentiment Studio</h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Upload a review dataset to classify sentiment, benchmark a Hybrid TF-IDF Ensemble against
          NLTK VADER, and export annotated results. Nothing is rendered until your file is validated.
        </p>
      </div>

      {/* Dropzone card */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Upload className="h-4 w-4 text-muted-foreground" />
            Upload dataset
          </CardTitle>
          <CardDescription>
            Supports <code className="font-mono text-xs">.json</code> (array or JSON Lines),{" "}
            <code className="font-mono text-xs">.jsonl</code>, and{" "}
            <code className="font-mono text-xs">.csv</code>. Review text and optional label columns
            are detected automatically.
          </CardDescription>
        </CardHeader>
        <CardContent>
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
              "flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-10 text-center transition-colors cursor-pointer",
              isDragging
                ? "border-primary bg-accent/60"
                : "border-border bg-muted/30 hover:bg-muted/50",
              isLoading && "pointer-events-none opacity-75"
            )}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".json,.jsonl,.csv"
              className="hidden"
              onChange={(e) => {
                void handleFiles(e.target.files);
                e.target.value = "";
              }}
            />

            {isLoading ? (
              <div className="flex flex-col items-center gap-2.5">
                <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
                <p className="text-sm font-medium">Validating schema and scoring reviews...</p>
                <p className="text-xs text-muted-foreground">
                  Running TF-IDF Ensemble and VADER lexicon pipeline
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-card shadow-2xs">
                  <FileJson className="h-5 w-5 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium">
                    Drop your file here, or{" "}
                    <span className="underline underline-offset-4">browse</span>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    JSON Array, JSON Lines, or CSV with natural-language review text
                  </p>
                </div>
                <Button type="button" variant="outline" size="sm" className="mt-1">
                  Select file
                </Button>
              </div>
            )}
          </div>

          {error && (
            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-400">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Capability cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
              Automatic schema check
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Detects natural-language review columns and optional rating or sentiment labels.
              Files without valid review text are rejected.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-muted-foreground" />
              Adaptive NLP pipeline
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Labeled datasets train a custom Word (1–3) and Character (3–5) TF-IDF Ensemble;
              unlabeled datasets are scored with the pretrained model and VADER.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Download className="h-4 w-4 text-muted-foreground" />
              Diagnostics and export
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Inspect sentiment distributions, confusion matrices, predictive n-grams, and download
              annotated results as CSV or JSON.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
