import { Clock, Trash2 } from "lucide-react";
import type { HistoryItem } from "@/components/NeonDashboard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { SentimentLabel } from "@/types/sentiment";

function badgeVariant(label: SentimentLabel): "positive" | "neutral" | "negative" {
  if (label === "Positive") return "positive";
  if (label === "Neutral") return "neutral";
  return "negative";
}

interface HistoryViewProps {
  history: HistoryItem[];
  searchQuery: string;
  onClearHistory: () => void;
}

export function HistoryView({ history, searchQuery, onClearHistory }: HistoryViewProps) {
  const q = searchQuery.trim().toLowerCase();
  const filtered = q
    ? history.filter(
        (h) =>
          h.text.toLowerCase().includes(q) || h.sentiment.toLowerCase().includes(q)
      )
    : history;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">Analysis History</h2>
          <p className="text-xs text-muted-foreground">
            Saved locally in your browser ({history.length} total analyses)
          </p>
        </div>
        {history.length > 0 && (
          <Button variant="outline" size="sm" onClick={onClearHistory}>
            <Trash2 className="h-3.5 w-3.5" />
            Clear History
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="neon-card rounded-2xl p-12 text-center space-y-2">
          <Clock className="h-7 w-7 mx-auto text-violet-400" />
          <p className="text-sm font-medium">No history entries yet</p>
          <p className="text-xs text-muted-foreground">
            Run a sentiment analysis from Home or Live Predictor to see it logged here.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="neon-card rounded-2xl p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1 flex-1">
                <p className="text-sm text-foreground leading-relaxed">{item.text}</p>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground tabular-nums">
                  <span>{item.timestamp}</span>
                  <span>·</span>
                  <span>VADER: {item.vaderLabel} ({item.vaderCompound >= 0 ? "+" : ""}{item.vaderCompound.toFixed(3)})</span>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <Badge variant={badgeVariant(item.sentiment)}>
                  {item.sentiment} · {item.confidence.toFixed(1)}%
                </Badge>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
