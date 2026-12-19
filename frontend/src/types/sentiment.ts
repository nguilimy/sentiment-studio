export type SentimentLabel = "Positive" | "Neutral" | "Negative";

export interface ScoredRow {
  id: number;
  review_text: string;
  actual_label: string | null;
  rating: number | null;
  predicted_sentiment: SentimentLabel;
  confidence: number;
  vader_sentiment: SentimentLabel;
  vader_compound: number;
  words: number;
}

export interface BenchmarkEntry {
  model: string;
  accuracy: number;
  weighted_f1: number;
  macro_f1: number;
}

export interface ClassificationReportRow {
  precision: number;
  recall: number;
  "f1-score": number;
  support: number;
}

export interface TopFeature {
  term: string;
  weight: number;
}

export interface ModelMetrics {
  dataset_name: string;
  train_rows: number;
  test_rows: number;
  accuracy: number;
  weighted_f1: number;
  macro_f1: number;
  labels: SentimentLabel[];
  confusion_matrix: number[][];
  classification_report: Record<string, ClassificationReportRow>;
  benchmarks?: BenchmarkEntry[];
  top_features?: Record<string, TopFeature[]>;
}

export interface AnalyzeResponse {
  session_id: string;
  dataset_name: string;
  schema: {
    text_col: string;
    label_col: string | null;
    summary_col: string | null;
  };
  summary: {
    total_rows: number;
    positive_count: number;
    neutral_count: number;
    negative_count: number;
    positive_share: number;
    neutral_share: number;
    negative_share: number;
    agreement: number;
    mean_confidence: number;
    mean_vader_compound: number;
    sentiment_mix: { sentiment: SentimentLabel; count: number }[];
    rating_distribution: { rating: string; count: number; polarity: SentimentLabel }[] | null;
    confidence_histogram: { bin: string; Positive: number; Neutral: number; Negative: number }[];
    vader_vs_ml: Record<string, string | number>[];
  };
  metrics: ModelMetrics | null;
  rows: ScoredRow[];
}

export interface PredictResponse {
  ml: {
    label: SentimentLabel;
    probabilities: Record<string, number>;
    cleaned_text: string;
  };
  vader: {
    label: SentimentLabel;
    scores: {
      neg: number;
      neu: number;
      pos: number;
      compound: number;
    };
  };
}
