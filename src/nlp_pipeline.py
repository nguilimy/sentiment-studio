"""NLP Sentiment Analysis pipeline for Kaggle Amazon Musical Instruments JSON dataset."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import joblib
import nltk
import numpy as np
import pandas as pd
from nltk.corpus import stopwords
from nltk.sentiment.vader import SentimentIntensityAnalyzer
from nltk.stem import WordNetLemmatizer
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import VotingClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_PATH = BASE_DIR / "data" / "Musical_Instruments_5.json"
MODEL_DIR = BASE_DIR / "models"
MODEL_PATH = MODEL_DIR / "sentiment_model.joblib"
METRICS_PATH = MODEL_DIR / "metrics.json"

SENTIMENT_LABELS = ["Negative", "Neutral", "Positive"]

CONTRACTION_MAP = {
    "don't": "do not",
    "doesn't": "does not",
    "didn't": "did not",
    "isn't": "is not",
    "aren't": "are not",
    "wasn't": "was not",
    "weren't": "were not",
    "won't": "will not",
    "wouldn't": "would not",
    "couldn't": "could not",
    "shouldn't": "should not",
    "can't": "cannot",
    "haven't": "have not",
    "hasn't": "has not",
    "hadn't": "had not",
    "mustn't": "must not",
    "ain't": "is not",
    "n't": " not",
}

NEGATION_WORDS = {
    "no",
    "nor",
    "not",
    "never",
    "none",
    "nothing",
    "neither",
    "cannot",
    "without",
    "hardly",
    "barely",
}


def ensure_nltk_resources() -> None:
    """Download required NLTK corpora if they are not already present."""
    resources = [
        ("corpora/stopwords", "stopwords"),
        ("corpora/wordnet", "wordnet"),
        ("corpora/omw-1.4", "omw-1.4"),
        ("sentiment/vader_lexicon.zip", "vader_lexicon"),
    ]
    for resource_path, download_name in resources:
        try:
            nltk.data.find(resource_path)
        except LookupError:
            nltk.download(download_name, quiet=True)


def get_stop_words() -> set[str]:
    """Return English stopwords minus negation words important for sentiment."""
    ensure_nltk_resources()
    return set(stopwords.words("english")) - NEGATION_WORDS


_LEMMATIZER: WordNetLemmatizer | None = None
_STOP_WORDS: set[str] | None = None
_VADER_ANALYZER: SentimentIntensityAnalyzer | None = None


def expand_contractions(text: str) -> str:
    """Expand common English negations/contractions before tokenization."""
    lowered = text.lower()
    for contraction, expansion in CONTRACTION_MAP.items():
        lowered = lowered.replace(contraction, expansion)
    return lowered


def preprocess_text(text: str) -> str:
    """Clean, expand contractions, remove non-negation stopwords, and lemmatize."""
    global _LEMMATIZER, _STOP_WORDS
    if _LEMMATIZER is None or _STOP_WORDS is None:
        ensure_nltk_resources()
        _LEMMATIZER = WordNetLemmatizer()
        _STOP_WORDS = get_stop_words()

    if not isinstance(text, str):
        return ""

    cleaned = expand_contractions(text)
    cleaned = re.sub(r"https?://\S+|www\.\S+", " ", cleaned)
    cleaned = re.sub(r"<[^>]+>", " ", cleaned)
    cleaned = re.sub(r"[^a-z\s]", " ", cleaned)
    tokens = [tok for tok in cleaned.split() if len(tok) > 1]
    lemmatized = [
        _LEMMATIZER.lemmatize(tok) for tok in tokens if tok not in _STOP_WORDS
    ]
    return " ".join(lemmatized)


def rating_to_sentiment(rating: float | int) -> str:
    """Map numeric star rating to Negative, Neutral, or Positive."""
    if rating <= 2:
        return "Negative"
    if rating == 3:
        return "Neutral"
    return "Positive"


def normalize_label_series(series: pd.Series) -> pd.Series:
    """Normalize numeric ratings or text/binary labels into Negative/Neutral/Positive."""
    numeric = pd.to_numeric(series, errors="coerce")
    if numeric.notna().mean() >= 0.8:
        uniq = set(numeric.dropna().unique().tolist())
        if uniq <= {0, 1}:
            return numeric.map(lambda v: "Positive" if v == 1 else "Negative")
        if numeric.max() > 5:
            return numeric.map(
                lambda v: "Negative" if v <= 4 else ("Neutral" if v <= 6 else "Positive")
            )
        return numeric.map(rating_to_sentiment)

    def _map_str(val: Any) -> str:
        s = str(val).strip().lower()
        if s in {"pos", "positive", "1", "true", "good", "happy", "satisfied"}:
            return "Positive"
        if s in {"neg", "negative", "0", "-1", "false", "bad", "sad", "unsatisfied"}:
            return "Negative"
        if s in {"neu", "neutral", "mixed", "2"}:
            return "Neutral"
        return str(val).strip().title()

    return series.map(_map_str)


def _split_document_segments(text: str) -> list[str]:
    """Split raw document text into clean non-empty review/sentence segments."""
    lines = [ln.strip() for ln in re.split(r"[\r\n]+", text) if ln.strip()]
    if len(lines) == 1 and len(lines[0]) > 240:
        sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", lines[0]) if s.strip()]
        if len(sentences) > 1:
            return sentences
    return lines


def read_raw_text_input(raw_text: str) -> pd.DataFrame:
    """Convert raw pasted or written text into a DataFrame for sentiment analysis."""
    segments = _split_document_segments(raw_text)
    if not segments:
        raise ValueError("Please enter at least one sentence or review to analyze.")
    return pd.DataFrame({"reviewText": segments})


def read_uploaded_dataset(file_obj: Any, filename: str) -> pd.DataFrame:
    """Read a CSV, JSON, JSON Lines, PDF, ODF (.odt), or plain text file into a DataFrame."""
    from io import BytesIO, StringIO

    name = filename.lower()
    raw_bytes = file_obj.read() if hasattr(file_obj, "read") else Path(file_obj).read_bytes()

    if name.endswith(".csv"):
        try:
            return pd.read_csv(BytesIO(raw_bytes), encoding="utf-8")
        except UnicodeDecodeError:
            return pd.read_csv(BytesIO(raw_bytes), encoding="latin-1")

    if name.endswith(".pdf"):
        from pypdf import PdfReader

        reader = PdfReader(BytesIO(raw_bytes))
        pages_text = "\n".join((page.extract_text() or "") for page in reader.pages)
        segments = _split_document_segments(pages_text)
        if not segments:
            raise ValueError("No readable text could be extracted from this PDF.")
        return pd.DataFrame({"reviewText": segments})

    if name.endswith(".odt"):
        import xml.etree.ElementTree as ET
        import zipfile

        with zipfile.ZipFile(BytesIO(raw_bytes)) as zf:
            if "content.xml" not in zf.namelist():
                raise ValueError("Invalid ODT document: missing content.xml.")
            xml_bytes = zf.read("content.xml")
        root = ET.fromstring(xml_bytes)
        paragraphs = []
        for elem in root.iter():
            if elem.tag.endswith("}p") or elem.tag.endswith("}h"):
                txt = "".join(elem.itertext()).strip()
                if txt:
                    paragraphs.append(txt)
        if not paragraphs:
            raise ValueError("No readable text found in this ODT document.")
        return pd.DataFrame({"reviewText": paragraphs})

    if name.endswith((".txt", ".md")):
        text = raw_bytes.decode("utf-8", errors="replace")
        return read_raw_text_input(text)

    # JSON array, wrapper dict, or JSON Lines
    text = raw_bytes.decode("utf-8", errors="replace").strip()
    try:
        data = json.loads(text)
        if isinstance(data, list):
            return pd.DataFrame(data)
        if isinstance(data, dict):
            for val in data.values():
                if isinstance(val, list) and val and isinstance(val[0], dict):
                    return pd.DataFrame(val)
            return pd.DataFrame([data])
    except json.JSONDecodeError:
        pass
    return pd.read_json(StringIO(text), lines=True)


def _looks_like_review_text(series: pd.Series, min_avg_chars: float = 6.0, min_avg_words: float = 1.5) -> bool:
    """Return True if a series contains meaningful natural-language text rather than IDs or numbers."""
    if pd.api.types.is_numeric_dtype(series) or pd.api.types.is_bool_dtype(series):
        return False
    vals = series.dropna().astype(str).str.strip()
    vals = vals[vals != ""]
    if vals.empty:
        return False
    sample = vals.head(200)
    # Must contain alphabetic words, not just numbers/symbols/URLs
    alpha_ratio = sample.str.contains(r"[A-Za-z]{2,}", regex=True).mean()
    avg_chars = sample.str.len().mean()
    avg_words = sample.str.split().str.len().mean()
    return bool(alpha_ratio >= 0.7 and avg_chars >= min_avg_chars and avg_words >= min_avg_words)


def detect_dataset_columns(
    df: pd.DataFrame,
    strict: bool = True,
) -> tuple[str | None, str | None, str | None]:
    """Automatically detect and validate the review text column, optional label column, and optional summary column."""
    if df.empty or len(df.columns) == 0:
        if strict:
            raise ValueError("Rejected file: dataset is empty.")
        return None, None, None

    text_candidates = [
        "reviewtext",
        "review_text",
        "review",
        "text",
        "comment",
        "comments",
        "content",
        "headline",
        "sentence",
        "feedback",
        "body",
        "message",
        "description",
        "opinion",
        "summary",
    ]
    label_candidates = [
        "sentiment",
        "label",
        "overall",
        "rating",
        "stars",
        "score",
        "target",
        "class",
        "polarity",
        "is_positive",
    ]
    summary_candidates = ["summary", "title", "headline", "subject"]
    ignored_for_fallback = set(label_candidates) | {
        "id",
        "asin",
        "reviewerid",
        "reviewername",
        "user_id",
        "userid",
        "product_id",
        "productid",
        "date",
        "time",
        "timestamp",
        "unixreviewtime",
        "reviewtime",
        "url",
        "link",
    }

    lower_map = {str(col).lower(): str(col) for col in df.columns}
    text_col = next(
        (
            lower_map[c]
            for c in text_candidates
            if c in lower_map and _looks_like_review_text(df[lower_map[c]], min_avg_chars=6.0, min_avg_words=1.5)
        ),
        None,
    )

    if text_col is None:
        obj_cols = [
            str(c)
            for c in df.columns
            if str(c).lower() not in ignored_for_fallback
            and _looks_like_review_text(df[c], min_avg_chars=15.0, min_avg_words=3.0)
        ]
        if obj_cols:
            text_col = max(obj_cols, key=lambda c: df[c].fillna("").astype(str).str.len().mean())

    if text_col is None and strict:
        raise ValueError(
            "Rejected file: no valid review text column was detected. "
            "Upload a JSON or CSV containing natural-language review text "
            "(e.g., 'reviewText', 'review', 'text', 'comment', or multi-word review sentences)."
        )

    label_col = next(
        (
            lower_map[c]
            for c in label_candidates
            if c in lower_map and lower_map[c] != text_col
        ),
        None,
    )
    summary_col = next(
        (
            lower_map[c]
            for c in summary_candidates
            if c in lower_map and lower_map[c] not in {text_col, label_col}
        ),
        None,
    )
    return text_col, label_col, summary_col


def prepare_custom_dataframe(
    raw_df: pd.DataFrame,
    text_col: str,
    label_col: str | None = None,
    summary_col: str | None = None,
) -> pd.DataFrame:
    """Standardize any uploaded DataFrame to have full_text, text_length, and optional sentiment."""
    df = raw_df.copy()
    df[text_col] = df[text_col].fillna("").astype(str)
    if summary_col and summary_col in df.columns and summary_col != text_col:
        df[summary_col] = df[summary_col].fillna("").astype(str)
        df["full_text"] = (
            df[summary_col].str.strip() + " . " + df[summary_col].str.strip() + " . " + df[text_col].str.strip()
        ).str.strip()
    else:
        df["full_text"] = df[text_col].str.strip()

    df["review_display"] = df[text_col]
    df["text_length"] = df[text_col].str.split().str.len().fillna(0).astype(int)
    if label_col and label_col in df.columns:
        df["sentiment"] = normalize_label_series(df[label_col])
    return df


def load_dataset(path: Path = DATA_PATH) -> pd.DataFrame:
    """Load the Kaggle JSON lines dataset and prepare text and sentiment columns."""
    if not path.exists():
        try:
            import kagglehub

            dl_dir = Path(kagglehub.dataset_download("eswarchandt/amazon-music-reviews"))
            candidate = dl_dir / "Musical_Instruments_5.json"
            if candidate.exists():
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(candidate.read_bytes())
        except Exception as exc:
            raise FileNotFoundError(
                f"Dataset not found at {path} and automatic Kaggle download failed: {exc}"
            ) from exc

    df = pd.read_json(path, lines=True)
    df["summary"] = df["summary"].fillna("")
    df["reviewText"] = df["reviewText"].fillna("")
    # Emphasize review summary (title) which carries dense sentiment signal
    df["full_text"] = (
        df["summary"].str.strip()
        + " . "
        + df["summary"].str.strip()
        + " . "
        + df["reviewText"].str.strip()
    ).str.strip()
    df["sentiment"] = df["overall"].apply(rating_to_sentiment)
    df["text_length"] = df["reviewText"].str.split().str.len().fillna(0).astype(int)
    return df


def extract_top_features(
    word_vectorizer: TfidfVectorizer,
    lr_clf: LogisticRegression,
    top_n: int = 12,
) -> dict[str, list[dict[str, Any]]]:
    """Extract the highest-weighted word n-grams for each sentiment class."""
    feature_names = np.array(word_vectorizer.get_feature_names_out())
    n_word_feats = len(feature_names)

    top_features: dict[str, list[dict[str, Any]]] = {}
    for idx, label in enumerate(lr_clf.classes_):
        coefs = lr_clf.coef_[idx][:n_word_feats]
        top_indices = np.argsort(coefs)[-top_n:][::-1]
        top_features[str(label)] = [
            {"term": str(feature_names[i]), "weight": round(float(coefs[i]), 4)}
            for i in top_indices
        ]
    return top_features


def train_from_dataframe(
    df: pd.DataFrame,
    dataset_name: str = "Uploaded Dataset",
    save_artifacts: bool = False,
    model_path: Path = MODEL_PATH,
    metrics_path: Path = METRICS_PATH,
) -> tuple[Pipeline, dict[str, Any]]:
    """Train hybrid Word+Char TF-IDF ensemble on any standardized DataFrame."""
    work_df = df[df["full_text"].str.strip().astype(bool) & df["sentiment"].notna()].copy()
    labels = sorted(work_df["sentiment"].unique().tolist())
    if len(labels) < 2:
        raise ValueError("Dataset must contain at least 2 distinct sentiment classes to train.")

    work_df["clean_text"] = work_df["full_text"].apply(preprocess_text)

    # Use stratify only when every class has >= 2 samples and test split fits all classes
    can_stratify = (
        work_df["sentiment"].value_counts().min() >= 2
        and int(len(work_df) * 0.2) >= len(labels)
        and int(len(work_df) * 0.8) >= len(labels)
    )
    X_train, X_test, y_train, y_test = train_test_split(
        work_df["clean_text"],
        work_df["sentiment"],
        test_size=0.2,
        random_state=42,
        stratify=work_df["sentiment"] if can_stratify else None,
    )

    feature_union = FeatureUnion(
        transformer_list=[
            (
                "word",
                TfidfVectorizer(
                    ngram_range=(1, 3),
                    max_features=30000,
                    min_df=2 if len(X_train) >= 100 else 1,
                    sublinear_tf=True,
                ),
            ),
            (
                "char",
                TfidfVectorizer(
                    analyzer="char_wb",
                    ngram_range=(3, 5),
                    max_features=30000,
                    min_df=3 if len(X_train) >= 100 else 1,
                    sublinear_tf=True,
                ),
            ),
        ]
    )

    X_train_vec = feature_union.fit_transform(X_train)
    X_test_vec = feature_union.transform(X_test)

    lr_balanced = LogisticRegression(
        class_weight="balanced",
        C=2.0,
        max_iter=1000,
        random_state=42,
    )
    cv_folds = min(3, int(y_train.value_counts().min()))
    if cv_folds >= 2:
        svc_model: Any = CalibratedClassifierCV(
            LinearSVC(C=0.5, random_state=42),
            cv=cv_folds,
        )
        estimators = [("svc", svc_model), ("lr", lr_balanced)]
        weights = [2, 1]
    else:
        svc_model = None
        estimators = [("lr", lr_balanced)]
        weights = [1]

    ensemble = VotingClassifier(
        estimators=estimators,
        voting="soft",
        weights=weights,
    )

    benchmarks: list[dict[str, Any]] = []
    bench_candidates = [("Logistic Regression (Balanced)", lr_balanced)]
    if svc_model is not None:
        bench_candidates.append(("Calibrated LinearSVC", svc_model))
    bench_candidates.append(("Hybrid Ensemble (SVC + LR)", ensemble))

    for name, clf in bench_candidates:
        clf.fit(X_train_vec, y_train)
        preds = clf.predict(X_test_vec)
        benchmarks.append(
            {
                "model": name,
                "accuracy": round(float(accuracy_score(y_test, preds)), 4),
                "weighted_f1": round(
                    float(f1_score(y_test, preds, average="weighted", zero_division=0)), 4
                ),
                "macro_f1": round(
                    float(f1_score(y_test, preds, average="macro", zero_division=0)), 4
                ),
            }
        )

    raw_test = work_df.loc[X_test.index, "full_text"]
    vader_preds = [predict_vader(t)["label"] for t in raw_test]
    benchmarks.append(
        {
            "model": "VADER Lexicon (Zero-Shot)",
            "accuracy": round(float(accuracy_score(y_test, vader_preds)), 4),
            "weighted_f1": round(
                float(f1_score(y_test, vader_preds, average="weighted", zero_division=0)), 4
            ),
            "macro_f1": round(
                float(f1_score(y_test, vader_preds, average="macro", zero_division=0)), 4
            ),
        }
    )

    pipeline = Pipeline(
        steps=[
            ("features", feature_union),
            ("clf", ensemble),
        ]
    )
    y_pred = ensemble.predict(X_test_vec)

    report = classification_report(
        y_test,
        y_pred,
        labels=labels,
        output_dict=True,
        zero_division=0,
    )
    cm = confusion_matrix(y_test, y_pred, labels=labels).tolist()

    word_vec: TfidfVectorizer = feature_union.named_transformers["word"]
    top_features = extract_top_features(word_vec, lr_balanced, top_n=12)

    metrics: dict[str, Any] = {
        "dataset_name": dataset_name,
        "model_name": "Hybrid Ensemble (Word+Char TF-IDF + Calibrated LinearSVC + Logistic Regression)",
        "dataset_rows": int(len(work_df)),
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
        "macro_f1": round(float(f1_score(y_test, y_pred, average="macro", zero_division=0)), 4),
        "weighted_f1": round(float(f1_score(y_test, y_pred, average="weighted", zero_division=0)), 4),
        "labels": labels,
        "confusion_matrix": cm,
        "classification_report": report,
        "benchmarks": benchmarks,
        "top_features": top_features,
    }

    if save_artifacts:
        model_path.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(pipeline, model_path)
        metrics_path.write_text(json.dumps(metrics, indent=2), encoding="utf-8")

    return pipeline, metrics


def train_and_save_model(
    data_path: Path = DATA_PATH,
    model_path: Path = MODEL_PATH,
    metrics_path: Path = METRICS_PATH,
) -> dict[str, Any]:
    """Train hybrid Word+Char TF-IDF ensemble on the default Kaggle dataset and persist."""
    df = load_dataset(data_path)
    _, metrics = train_from_dataframe(
        df,
        dataset_name="Kaggle Amazon Musical Instruments (JSON)",
        save_artifacts=True,
        model_path=model_path,
        metrics_path=metrics_path,
    )
    return metrics


def load_model(model_path: Path = MODEL_PATH) -> Pipeline:
    """Load the persisted scikit-learn sentiment pipeline."""
    if not model_path.exists():
        train_and_save_model(model_path=model_path)
    return joblib.load(model_path)


def load_metrics(metrics_path: Path = METRICS_PATH) -> dict[str, Any]:
    """Load persisted model evaluation metrics."""
    if not metrics_path.exists():
        return train_and_save_model(metrics_path=metrics_path)
    return json.loads(metrics_path.read_text(encoding="utf-8"))


def predict_ml(text: str, model: Pipeline) -> dict[str, Any]:
    """Predict sentiment label, class probabilities, and cleaned tokens for one text."""
    cleaned = preprocess_text(text)
    pred = str(model.predict([cleaned])[0])
    probs = model.predict_proba([cleaned])[0]
    classes = [str(c) for c in model.classes_]
    prob_map = {cls: round(float(p), 4) for cls, p in zip(classes, probs)}
    return {
        "label": pred,
        "probabilities": prob_map,
        "cleaned_text": cleaned,
    }


def predict_ml_batch(texts: list[str], model: Pipeline) -> tuple[list[str], list[float]]:
    """Vectorized batch prediction returning predicted labels and top-class confidences."""
    if not texts:
        return [], []
    cleaned_list = [preprocess_text(t) for t in texts]
    probs_matrix = model.predict_proba(cleaned_list)
    classes = [str(c) for c in model.classes_]
    top_indices = np.argmax(probs_matrix, axis=1)
    labels = [classes[i] for i in top_indices]
    confidences = [round(float(probs_matrix[row_i, col_i]), 4) for row_i, col_i in enumerate(top_indices)]
    return labels, confidences


def predict_vader(text: str) -> dict[str, Any]:
    """Analyze sentiment using NLTK's rule-based VADER lexicon."""
    global _VADER_ANALYZER
    if _VADER_ANALYZER is None:
        ensure_nltk_resources()
        _VADER_ANALYZER = SentimentIntensityAnalyzer()
    scores = _VADER_ANALYZER.polarity_scores(text or "")
    compound = scores["compound"]
    if compound >= 0.05:
        label = "Positive"
    elif compound <= -0.05:
        label = "Negative"
    else:
        label = "Neutral"
    return {
        "label": label,
        "scores": {k: round(float(v), 4) for k, v in scores.items()},
    }


def predict_vader_batch(texts: list[str]) -> tuple[list[str], list[float]]:
    """Batch VADER sentiment scoring returning labels and compound scores."""
    labels: list[str] = []
    compounds: list[float] = []
    for txt in texts:
        res = predict_vader(txt)
        labels.append(res["label"])
        compounds.append(res["scores"]["compound"])
    return labels, compounds


if __name__ == "__main__":
    result_metrics = train_and_save_model()
    print(
        f"Trained {result_metrics['model_name']} on {result_metrics['train_rows']} reviews | "
        f"Test Accuracy: {result_metrics['accuracy']:.4f} | "
        f"Weighted F1: {result_metrics['weighted_f1']:.4f} | "
        f"Macro F1: {result_metrics['macro_f1']:.4f}"
    )
    for row in result_metrics["benchmarks"]:
        print(
            f"  - {row['model']:32s} | Acc: {row['accuracy']:.4f} | "
            f"Weighted F1: {row['weighted_f1']:.4f} | Macro F1: {row['macro_f1']:.4f}"
        )
