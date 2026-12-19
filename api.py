"""
FastAPI backend for Sentiment Studio (React + Tailwind + shadcn/ui).
Reuses src/nlp_pipeline.py for dataset validation, adaptive training, and scoring.
"""

from __future__ import annotations

import io
import math
import sys
import uuid
from pathlib import Path
from typing import Any

import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

sys.path.insert(0, str(Path(__file__).resolve().parent))
from src.nlp_pipeline import (
    MODEL_PATH,
    SENTIMENT_LABELS,
    detect_dataset_columns,
    load_model,
    predict_ml,
    predict_ml_batch,
    predict_vader,
    predict_vader_batch,
    prepare_custom_dataframe,
    read_raw_text_input,
    read_uploaded_dataset,
    train_and_save_model,
    train_from_dataframe,
)

BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIST = BASE_DIR / "frontend" / "dist"

app = FastAPI(title="Sentiment Studio API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory store for session models (keeps most recent 16 sessions)
_SESSION_MODELS: dict[str, Any] = {}
_PRETRAINED_MODEL: Any = None


def _get_pretrained_model():
    global _PRETRAINED_MODEL
    if _PRETRAINED_MODEL is None:
        if not MODEL_PATH.exists():
            train_and_save_model()
        _PRETRAINED_MODEL = load_model()
    return _PRETRAINED_MODEL


def _clean_value(v: Any) -> Any:
    if v is None:
        return None
    if isinstance(v, float) and (math.isnan(v) or math.isinf(v)):
        return None
    if hasattr(v, "item"):
        return v.item()
    return v


class PredictRequest(BaseModel):
    text: str
    session_id: str | None = None


class AnalyzeTextRequest(BaseModel):
    text: str
    title: str = "Written text input"


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


def _run_analysis_pipeline(raw_df: pd.DataFrame, filename: str) -> dict[str, Any]:
    """Validate, train (if labeled), score, and format dashboard payload."""
    try:
        text_col, label_col, summary_col = detect_dataset_columns(raw_df, strict=True)
        assert text_col is not None
        df = prepare_custom_dataframe(
            raw_df,
            text_col=text_col,
            label_col=label_col,
            summary_col=summary_col,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    metrics = None
    can_train = (
        label_col is not None
        and "sentiment" in df.columns
        and df["sentiment"].nunique() >= 2
        and len(df) >= 10
    )
    if can_train:
        model, metrics = train_from_dataframe(
            df,
            dataset_name=filename,
            save_artifacts=False,
        )
    else:
        model = _get_pretrained_model()

    texts = df["full_text"].fillna("").astype(str).tolist()
    ml_labels, ml_confs = predict_ml_batch(texts, model)
    vader_labels, vader_compounds = predict_vader_batch(texts)

    df["Predicted_Sentiment"] = ml_labels
    df["Confidence"] = ml_confs
    df["VADER_Sentiment"] = vader_labels
    df["VADER_Compound"] = vader_compounds

    session_id = str(uuid.uuid4())
    if len(_SESSION_MODELS) >= 16:
        oldest_key = next(iter(_SESSION_MODELS))
        _SESSION_MODELS.pop(oldest_key, None)
    _SESSION_MODELS[session_id] = model

    total_rows = max(len(df), 1)
    pos_cnt = int((df["Predicted_Sentiment"] == "Positive").sum())
    neu_cnt = int((df["Predicted_Sentiment"] == "Neutral").sum())
    neg_cnt = int((df["Predicted_Sentiment"] == "Negative").sum())
    agreement = float((df["Predicted_Sentiment"] == df["VADER_Sentiment"]).mean() * 100)
    avg_conf = float(df["Confidence"].mean() * 100)
    avg_vader = float(df["VADER_Compound"].mean())

    sentiment_mix = [
        {"sentiment": lbl, "count": int((df["Predicted_Sentiment"] == lbl).sum())}
        for lbl in SENTIMENT_LABELS
    ]

    rating_distribution = None
    if "overall" in df.columns:
        star_counts = df["overall"].value_counts().sort_index()
        rating_distribution = [
            {
                "rating": f"{int(r) if float(r).is_integer() else r} ★",
                "count": int(cnt),
                "polarity": "Negative" if float(r) <= 2 else ("Neutral" if float(r) == 3 else "Positive"),
            }
            for r, cnt in star_counts.items()
        ]

    # Confidence histogram (10 bins from 0.0 to 1.0)
    conf_hist = []
    for i in range(10):
        lo = i * 0.1
        hi = (i + 1) * 0.1
        if i == 9:
            mask = (df["Confidence"] >= lo) & (df["Confidence"] <= hi)
        else:
            mask = (df["Confidence"] >= lo) & (df["Confidence"] < hi)
        sub = df[mask]
        conf_hist.append({
            "bin": f"{int(lo * 100)}–{int(hi * 100)}%",
            "Positive": int((sub["Predicted_Sentiment"] == "Positive").sum()),
            "Neutral": int((sub["Predicted_Sentiment"] == "Neutral").sum()),
            "Negative": int((sub["Predicted_Sentiment"] == "Negative").sum()),
        })

    # Cross-tabulation for unlabeled datasets
    vader_vs_ml = []
    if metrics is None:
        ct = pd.crosstab(df["VADER_Sentiment"], df["Predicted_Sentiment"])
        for v_lbl in ct.index:
            row_obj: dict[str, Any] = {"vader": str(v_lbl)}
            for ml_lbl in ct.columns:
                row_obj[str(ml_lbl)] = int(ct.loc[v_lbl, ml_lbl])
            vader_vs_ml.append(row_obj)

    # Clean records for frontend table & export
    export_cols = [text_col]
    if "sentiment" in df.columns:
        export_cols.append("sentiment")
    if "overall" in df.columns and "overall" not in export_cols:
        export_cols.append("overall")
    export_cols.extend([
        "Predicted_Sentiment",
        "Confidence",
        "VADER_Sentiment",
        "VADER_Compound",
        "text_length",
    ])
    export_cols = [c for c in export_cols if c in df.columns]

    rows = []
    for idx, rec in enumerate(df[export_cols].to_dict(orient="records")):
        cleaned = {
            "id": idx + 1,
            "review_text": str(rec.get(text_col, "")),
            "actual_label": _clean_value(rec.get("sentiment")),
            "rating": _clean_value(rec.get("overall")),
            "predicted_sentiment": str(rec.get("Predicted_Sentiment", "")),
            "confidence": round(float(rec.get("Confidence", 0.0)), 4),
            "vader_sentiment": str(rec.get("VADER_Sentiment", "")),
            "vader_compound": round(float(rec.get("VADER_Compound", 0.0)), 4),
            "words": int(rec.get("text_length", 0)),
        }
        rows.append(cleaned)

    return {
        "session_id": session_id,
        "dataset_name": filename,
        "schema": {
            "text_col": text_col,
            "label_col": label_col,
            "summary_col": summary_col,
        },
        "summary": {
            "total_rows": len(df),
            "positive_count": pos_cnt,
            "neutral_count": neu_cnt,
            "negative_count": neg_cnt,
            "positive_share": round(pos_cnt / total_rows * 100, 1),
            "neutral_share": round(neu_cnt / total_rows * 100, 1),
            "negative_share": round(neg_cnt / total_rows * 100, 1),
            "agreement": round(agreement, 1),
            "mean_confidence": round(avg_conf, 1),
            "mean_vader_compound": round(avg_vader, 3),
            "sentiment_mix": sentiment_mix,
            "rating_distribution": rating_distribution,
            "confidence_histogram": conf_hist,
            "vader_vs_ml": vader_vs_ml,
        },
        "metrics": metrics,
        "rows": rows,
    }


@app.post("/api/analyze")
async def analyze_dataset(file: UploadFile = File(...)) -> dict[str, Any]:
    filename = file.filename or "dataset.json"
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        raw_df = read_uploaded_dataset(io.BytesIO(raw_bytes), filename)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to parse file: {exc}") from exc

    return _run_analysis_pipeline(raw_df, filename)


@app.post("/api/analyze-text")
def analyze_written_text(req: AnalyzeTextRequest) -> dict[str, Any]:
    try:
        raw_df = read_raw_text_input(req.text)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return _run_analysis_pipeline(raw_df, req.title or "Written text input")


@app.post("/api/predict")
def predict_single(req: PredictRequest) -> dict[str, Any]:
    if not req.text.strip():
        raise HTTPException(status_code=400, detail="Review text cannot be empty.")

    model = _SESSION_MODELS.get(req.session_id) if req.session_id else None
    if model is None:
        model = _get_pretrained_model()

    ml_res = predict_ml(req.text, model)
    vader_res = predict_vader(req.text)
    return {
        "ml": ml_res,
        "vader": vader_res,
    }


# Serve production React build if present
if FRONTEND_DIST.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST), html=True), name="frontend")
