"""
Sentiment Studio — Upload-First Universal JSON / CSV NLP App
Nothing is displayed until the user uploads a valid review dataset.
"""

from __future__ import annotations

import sys
from pathlib import Path

import altair as alt
import pandas as pd
import streamlit as st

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
    read_uploaded_dataset,
    train_and_save_model,
    train_from_dataframe,
)

BASE_DIR = Path(__file__).resolve().parent
LOGO_PATH = BASE_DIR / "assets" / "logo.svg"

st.set_page_config(
    page_title="Sentiment Studio",
    page_icon=":material/analytics:",
    layout="wide",
    initial_sidebar_state="expanded",
)

# ── Design tokens ─────────────────────────────────────────────────────────────
SENTIMENT_COLORS = {
    "Positive": "#059669",
    "Neutral": "#D97706",
    "Negative": "#DC2626",
}
SENTIMENT_BADGE_COLORS = {
    "Positive": "green",
    "Neutral": "orange",
    "Negative": "red",
}
SENTIMENT_ICONS = {
    "Positive": ":material/sentiment_satisfied:",
    "Neutral": ":material/sentiment_neutral:",
    "Negative": ":material/sentiment_dissatisfied:",
}
SAMPLE_REVIEWS = {
    "Positive": (
        "Incredible tone and build quality! This guitar cable is dead quiet, "
        "feels super durable, and works flawlessly on stage. Best value I've found."
    ),
    "Neutral": (
        "It's okay for the price. Does the basic job fine and arrived on time, "
        "nothing remarkable though and the plastic feels a bit light."
    ),
    "Negative": (
        "Complete waste of money. Stopped working after two days, terrible buzzing noise, "
        "and customer support never replied. Do not buy this."
    ),
}

# ── Theme-aware minimal CSS ───────────────────────────────────────────────────
st.html("""
<style>
[data-testid="stSidebarNav"] { display: none; }

/* Tabular numerals for metrics and tables */
[data-testid="stMetricValue"],
[data-testid="stDataFrame"] {
    font-variant-numeric: tabular-nums;
}

/* Subtle, clean metric card hover */
[data-testid="stMetric"] {
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
[data-testid="stMetric"]:hover {
    box-shadow: 0 2px 10px rgba(15, 23, 42, 0.06);
}

/* Editorial header for empty state */
.ss-eyebrow {
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    opacity: 0.65;
    margin-bottom: 0.35rem;
}
.ss-title {
    font-size: 2.1rem;
    font-weight: 700;
    letter-spacing: -0.025em;
    line-height: 1.15;
    margin: 0 0 0.5rem 0;
}
.ss-subtitle {
    font-size: 0.96rem;
    line-height: 1.6;
    opacity: 0.78;
    max-width: 640px;
    margin: 0 0 1.5rem 0;
}

/* Compact sidebar format list */
.ss-fmt-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.35rem 0;
    border-bottom: 1px solid rgba(128, 128, 128, 0.15);
    font-size: 0.82rem;
}
.ss-fmt-row:last-child {
    border-bottom: none;
}
.ss-fmt-name {
    font-weight: 600;
}
.ss-fmt-desc {
    opacity: 0.7;
    font-size: 0.78rem;
}
</style>
""")


# ── Helpers ───────────────────────────────────────────────────────────────────
@st.cache_resource(show_spinner=False)
def get_pretrained_model():
    if not MODEL_PATH.exists():
        train_and_save_model()
    return load_model()


def color_for_label(label: str) -> str:
    return SENTIMENT_COLORS.get(label, "#2563EB")


def badge_color_for_label(label: str) -> str:
    return SENTIMENT_BADGE_COLORS.get(label, "blue")


def icon_for_label(label: str) -> str:
    return SENTIMENT_ICONS.get(label, ":material/label:")


def make_probability_chart(probs: dict[str, float]) -> alt.LayerChart:
    labels = list(probs.keys())
    prob_df = pd.DataFrame([
        {
            "Sentiment": lbl,
            "Confidence": round(probs.get(lbl, 0.0) * 100, 1),
            "LabelText": f"{probs.get(lbl, 0.0) * 100:.1f}%",
        }
        for lbl in labels
    ])
    bars = (
        alt.Chart(prob_df)
        .mark_bar(cornerRadiusEnd=5, height=22)
        .encode(
            x=alt.X("Confidence:Q", scale=alt.Scale(domain=[0, 114]), title="Confidence (%)"),
            y=alt.Y("Sentiment:N", sort=labels[::-1], title=None),
            color=alt.Color(
                "Sentiment:N",
                scale=alt.Scale(domain=labels, range=[color_for_label(l) for l in labels]),
                legend=None,
            ),
            tooltip=["Sentiment", alt.Tooltip("Confidence:Q", format=".1f")],
        )
    )
    text = (
        alt.Chart(prob_df)
        .mark_text(align="left", baseline="middle", dx=6, fontSize=12, fontWeight="bold")
        .encode(
            x=alt.X("Confidence:Q"),
            y=alt.Y("Sentiment:N", sort=labels[::-1]),
            text="LabelText:N",
        )
    )
    return (bars + text).properties(height=max(115, 42 * len(labels))).configure_view(stroke=None)


def make_vader_chart(scores: dict[str, float]) -> alt.Chart:
    vader_df = pd.DataFrame([
        {"Component": "Positive", "Proportion": round(scores["pos"] * 100, 1)},
        {"Component": "Neutral", "Proportion": round(scores["neu"] * 100, 1)},
        {"Component": "Negative", "Proportion": round(scores["neg"] * 100, 1)},
    ])
    return (
        alt.Chart(vader_df)
        .mark_bar(cornerRadiusEnd=5, height=22)
        .encode(
            x=alt.X("Proportion:Q", scale=alt.Scale(domain=[0, 100]), title="Lexicon token share (%)"),
            y=alt.Y("Component:N", sort=["Positive", "Neutral", "Negative"], title=None),
            color=alt.Color(
                "Component:N",
                scale=alt.Scale(
                    domain=["Positive", "Neutral", "Negative"],
                    range=["#059669", "#D97706", "#DC2626"],
                ),
                legend=None,
            ),
            tooltip=["Component", alt.Tooltip("Proportion:Q", format=".1f")],
        )
        .properties(height=125)
        .configure_view(stroke=None)
    )


def make_donut_chart(counts_df: pd.DataFrame, label_col: str, count_col: str, height: int = 250) -> alt.Chart:
    df_plot = counts_df.copy()
    total = max(int(df_plot[count_col].sum()), 1)
    df_plot["Share"] = (df_plot[count_col] / total * 100).round(1)
    lbls = df_plot[label_col].tolist()
    return (
        alt.Chart(df_plot)
        .mark_arc(innerRadius=60, outerRadius=96, cornerRadius=3, padAngle=0.02)
        .encode(
            theta=alt.Theta(f"{count_col}:Q"),
            color=alt.Color(
                f"{label_col}:N",
                scale=alt.Scale(domain=lbls, range=[color_for_label(l) for l in lbls]),
                legend=alt.Legend(orient="bottom", title=None),
            ),
            tooltip=[
                label_col,
                alt.Tooltip(f"{count_col}:Q", format=","),
                alt.Tooltip("Share:Q", format=".1f", title="Share (%)"),
            ],
        )
        .properties(height=height)
        .configure_view(stroke=None)
    )


def process_uploaded_dataset(uploaded_file) -> None:
    raw_df = read_uploaded_dataset(uploaded_file, uploaded_file.name)
    text_col, label_col, summary_col = detect_dataset_columns(raw_df, strict=True)
    assert text_col is not None

    with st.status(f"Analyzing `{uploaded_file.name}`...", expanded=True) as status:
        st.write(f"Validated review text column: **`{text_col}`** ({len(raw_df):,} rows)")
        df = prepare_custom_dataframe(
            raw_df, text_col=text_col, label_col=label_col, summary_col=summary_col
        )

        metrics = None
        can_train = (
            label_col is not None
            and "sentiment" in df.columns
            and df["sentiment"].nunique() >= 2
            and len(df) >= 10
        )
        if can_train:
            st.write(f"Detected ground-truth column **`{label_col}`** — training Hybrid TF-IDF Ensemble...")
            model, metrics = train_from_dataframe(
                df, dataset_name=uploaded_file.name, save_artifacts=False
            )
        else:
            st.write("No multi-class label column found — loading pretrained NLP Ensemble for scoring...")
            model = get_pretrained_model()

        st.write("Scoring rows with Hybrid Ensemble and NLTK VADER...")
        texts = df["full_text"].fillna("").astype(str).tolist()
        ml_labels, ml_confs = predict_ml_batch(texts, model)
        vader_labels, vader_compounds = predict_vader_batch(texts)

        df["Predicted_Sentiment"] = ml_labels
        df["Confidence"] = ml_confs
        df["VADER_Sentiment"] = vader_labels
        df["VADER_Compound"] = vader_compounds

        st.session_state["active_df"] = df
        st.session_state["active_model"] = model
        st.session_state["active_metrics"] = metrics
        st.session_state["active_dataset_name"] = uploaded_file.name
        st.session_state["active_schema"] = {
            "text_col": text_col,
            "label_col": label_col,
            "summary_col": summary_col,
        }
        status.update(label=f"Analysis complete — {len(df):,} reviews scored", state="complete")


@st.fragment
def render_sample_browser(df: pd.DataFrame, text_col: str) -> None:
    with st.container(border=True):
        c_search, c_filter, c_count = st.columns([1.4, 1.4, 0.8], vertical_alignment="bottom")
        with c_search:
            search_q = st.text_input(
                "Search reviews",
                placeholder="Filter by keyword...",
                icon=":material/search:",
                key="sample_search_input",
            )
        avail_labels = sorted(df["Predicted_Sentiment"].dropna().unique().tolist())
        with c_filter:
            selected_sentiments = st.pills(
                "Filter by sentiment",
                options=avail_labels,
                selection_mode="multi",
                default=avail_labels,
                key="sample_filter_pills",
            )
        active = selected_sentiments if selected_sentiments else avail_labels
        filtered = df[df["Predicted_Sentiment"].isin(active)]
        if search_q.strip():
            filtered = filtered[
                filtered[text_col].fillna("").astype(str).str.contains(search_q.strip(), case=False, regex=False)
            ]
        with c_count:
            n_rows = st.slider("Preview rows", min_value=5, max_value=50, value=15, step=5)

        preview_cols = [text_col]
        if "sentiment" in filtered.columns:
            preview_cols.append("sentiment")
        preview_cols.extend(["Predicted_Sentiment", "Confidence", "VADER_Sentiment", "VADER_Compound", "text_length"])
        preview_cols = [c for c in preview_cols if c in filtered.columns]
        rename_map = {
            text_col: "Review text",
            "sentiment": "Actual label",
            "Predicted_Sentiment": "ML sentiment",
            "VADER_Sentiment": "VADER sentiment",
            "VADER_Compound": "VADER compound",
            "text_length": "Words",
        }
        preview = filtered[preview_cols].head(n_rows).rename(columns=rename_map)
        st.caption(f"Showing {min(n_rows, len(filtered)):,} of {len(filtered):,} matching reviews")
        st.dataframe(
            preview,
            width="stretch",
            hide_index=True,
            alt="Scored reviews browser",
            column_config={
                "Confidence": st.column_config.ProgressColumn(
                    "Confidence", min_value=0.0, max_value=1.0, format="%.2f"
                ),
            },
        )


# ── Logo ──────────────────────────────────────────────────────────────────────
if LOGO_PATH.exists():
    st.logo(str(LOGO_PATH), size="large", icon_image=":material/analytics:")

has_dataset = "active_df" in st.session_state

# ── Sidebar ───────────────────────────────────────────────────────────────────
with st.sidebar:
    if not has_dataset:
        st.badge("Waiting for dataset", icon=":material/upload_file:", color="gray")
        st.caption("Upload a JSON or CSV review dataset in the main workspace to begin.")
        st.divider()
        st.caption("**Accepted formats**")
        st.html("""
        <div class="ss-fmt-row"><span class="ss-fmt-name">JSON Array</span><span class="ss-fmt-desc">[{...}, {...}]</span></div>
        <div class="ss-fmt-row"><span class="ss-fmt-name">JSON Lines</span><span class="ss-fmt-desc">one object / line</span></div>
        <div class="ss-fmt-row"><span class="ss-fmt-name">CSV</span><span class="ss-fmt-desc">UTF-8 / Latin-1</span></div>
        """)
    else:
        page = st.radio(
            "Workspace",
            ["Results overview", "Predict", "Model performance", "About & deploy"],
            format_func=lambda x: {
                "Results overview": ":material/dashboard: Results overview",
                "Predict": ":material/psychology: Live predictor",
                "Model performance": ":material/model_training: Model performance",
                "About & deploy": ":material/rocket_launch: About & deploy",
            }[x],
        )

        active_name = st.session_state["active_dataset_name"]
        active_df = st.session_state["active_df"]
        active_metrics = st.session_state["active_metrics"]
        active_schema = st.session_state["active_schema"]

        st.divider()
        with st.container(border=True):
            st.badge("Active dataset", icon=":material/check_circle:", color="green")
            st.markdown(f"**{active_name}**")
            st.caption(
                f"Text: `{active_schema['text_col']}`  \n"
                f"Label: `{active_schema['label_col'] or 'None (scoring mode)'}`"
            )
            c_rows, c_acc = st.columns(2)
            c_rows.metric("Rows", f"{len(active_df):,}")
            if active_metrics is not None:
                c_acc.metric("Accuracy", f"{active_metrics['accuracy'] * 100:.1f}%")
            else:
                c_acc.metric("Mode", "Scored")

        if st.button("Upload new dataset", icon=":material/upload_file:", width="stretch"):
            for k in ("active_df", "active_model", "active_metrics", "active_dataset_name", "active_schema"):
                st.session_state.pop(k, None)
            st.rerun()

    st.divider()
    st.caption("Appearance: Light / Dark in **⋮ → Settings**")


# ── Empty State ───────────────────────────────────────────────────────────────
if not has_dataset:
    st.html("""
    <div style="padding-top: 0.75rem;">
        <div class="ss-eyebrow">Natural Language Processing · Sentiment Classification</div>
        <div class="ss-title">Sentiment Studio</div>
        <div class="ss-subtitle">
            Upload a review dataset to classify sentiment, compare a Hybrid TF-IDF Ensemble against
            NLTK VADER, and export scored results. Nothing is rendered until your file is validated.
        </div>
    </div>
    """)

    with st.container(border=True):
        st.subheader("Upload dataset", icon=":material/upload_file:")
        st.caption(
            "Supports `.json` (JSON array or JSON Lines), `.jsonl`, and `.csv`. "
            "Review text and optional label columns are detected automatically."
        )
        uploaded_file = st.file_uploader(
            "Select a JSON or CSV review dataset",
            type=["json", "jsonl", "csv"],
            key="initial_dataset_uploader",
            label_visibility="collapsed",
        )
        if uploaded_file is not None:
            try:
                process_uploaded_dataset(uploaded_file)
                st.rerun()
            except Exception as exc:
                st.error(f"{exc}", icon=":material/block:")

    with st.grid(3, gap="medium"):
        with st.container(border=True, height="stretch"):
            st.markdown("**:material/fact_check: Automatic schema validation**")
            st.caption(
                "Detects natural-language review columns and optional rating or sentiment labels. "
                "Files without valid review text are rejected."
            )
        with st.container(border=True, height="stretch"):
            st.markdown("**:material/hub: Adaptive NLP pipeline**")
            st.caption(
                "Labeled datasets train a custom Word (1–3) and Character (3–5) TF-IDF Ensemble; "
                "unlabeled datasets are scored with the pretrained model and VADER."
            )
        with st.container(border=True, height="stretch"):
            st.markdown("**:material/download: Diagnostics and export**")
            st.caption(
                "Review sentiment distributions, confusion matrices, predictive n-grams, "
                "and download annotated results as CSV or JSON."
            )

    st.stop()


# ── Active dashboard pages ────────────────────────────────────────────────────
df = st.session_state["active_df"]
model = st.session_state["active_model"]
metrics = st.session_state["active_metrics"]
dataset_name = st.session_state["active_dataset_name"]
schema = st.session_state["active_schema"]
text_col = schema["text_col"]


# ── Page: Results overview ────────────────────────────────────────────────────
if page == "Results overview":
    st.title("Sentiment results", icon=":material/dashboard:")
    st.caption(f"Dataset: **`{dataset_name}`** · Review column: **`{text_col}`**")

    total_rows = max(len(df), 1)
    pos_cnt = int((df["Predicted_Sentiment"] == "Positive").sum())
    neg_cnt = int((df["Predicted_Sentiment"] == "Negative").sum())
    neu_cnt = int((df["Predicted_Sentiment"] == "Neutral").sum())
    agreement = float((df["Predicted_Sentiment"] == df["VADER_Sentiment"]).mean() * 100)
    avg_conf = float(df["Confidence"].mean() * 100)
    length_bins = pd.cut(df["text_length"].clip(upper=250), bins=10).value_counts().sort_index().tolist()

    with st.grid(4, gap="medium"):
        st.metric("Total reviews", f"{len(df):,}", icon=":material/reviews:", border=True, height="stretch")
        st.metric(
            "Positive share",
            f"{pos_cnt / total_rows * 100:.1f}%",
            delta=f"{pos_cnt:,} reviews",
            delta_color="off",
            icon=":material/sentiment_satisfied:",
            border=True,
            height="stretch",
        )
        st.metric(
            "Negative share",
            f"{neg_cnt / total_rows * 100:.1f}%",
            delta=f"{neg_cnt:,} reviews",
            delta_color="off",
            icon=":material/sentiment_dissatisfied:",
            border=True,
            height="stretch",
        )
        st.metric(
            "ML / VADER agreement",
            f"{agreement:.1f}%",
            chart_data=length_bins,
            chart_type="bar",
            icon=":material/handshake:",
            border=True,
            height="stretch",
        )

    with st.grid(3, gap="medium"):
        st.metric(
            "Mean confidence",
            f"{avg_conf:.1f}%",
            icon=":material/speed:",
            border=True,
            height="stretch",
        )
        st.metric(
            "Neutral share",
            f"{neu_cnt / total_rows * 100:.1f}%",
            delta=f"{neu_cnt:,} reviews",
            delta_color="off",
            icon=":material/sentiment_neutral:",
            border=True,
            height="stretch",
        )
        if metrics is not None:
            st.metric(
                "Hold-out accuracy",
                f"{metrics['accuracy'] * 100:.2f}%",
                icon=":material/verified:",
                border=True,
                height="stretch",
            )
        else:
            st.metric(
                "Mean VADER compound",
                f"{df['VADER_Compound'].mean():+.3f}",
                icon=":material/analytics:",
                border=True,
                height="stretch",
            )

    col_left, col_right = st.columns(2)
    with col_left:
        with st.container(border=True):
            st.subheader("Predicted sentiment mix", icon=":material/donut_large:")
            sent_counts = df["Predicted_Sentiment"].value_counts().reset_index()
            sent_counts.columns = ["Sentiment", "Reviews"]
            st.altair_chart(
                make_donut_chart(sent_counts, "Sentiment", "Reviews", height=250),
                width="stretch",
                alt="Predicted sentiment mix donut chart",
            )

    with col_right:
        with st.container(border=True):
            if "overall" in df.columns:
                st.subheader("Rating distribution", icon=":material/star:")
                star_counts = df["overall"].value_counts().sort_index().reset_index()
                star_counts.columns = ["Rating", "Reviews"]
                star_counts["Stars"] = star_counts["Rating"].astype(str) + " ★"
                star_counts["Polarity"] = star_counts["Rating"].apply(
                    lambda r: "Negative" if r <= 2 else ("Neutral" if r == 3 else "Positive")
                )
                right_chart = (
                    alt.Chart(star_counts)
                    .mark_bar(cornerRadiusTopLeft=5, cornerRadiusTopRight=5)
                    .encode(
                        x=alt.X("Stars:N", title="Rating"),
                        y=alt.Y("Reviews:Q"),
                        color=alt.Color(
                            "Polarity:N",
                            scale=alt.Scale(
                                domain=SENTIMENT_LABELS,
                                range=[SENTIMENT_COLORS[l] for l in SENTIMENT_LABELS],
                            ),
                            legend=alt.Legend(orient="bottom", title=None),
                        ),
                        tooltip=["Stars", "Polarity", alt.Tooltip("Reviews:Q", format=",")],
                    )
                    .properties(height=250)
                    .configure_view(stroke=None)
                )
                st.altair_chart(right_chart, width="stretch", alt="Star rating breakdown chart")
            else:
                st.subheader("Confidence distribution", icon=":material/speed:")
                conf_df = df[["Predicted_Sentiment", "Confidence"]].copy()
                conf_chart = (
                    alt.Chart(conf_df)
                    .mark_bar(cornerRadiusTopLeft=4, cornerRadiusTopRight=4)
                    .encode(
                        x=alt.X("Confidence:Q", bin=alt.Bin(maxbins=16), title="Model confidence"),
                        y=alt.Y("count():Q", title="Reviews"),
                        color=alt.Color(
                            "Predicted_Sentiment:N",
                            scale=alt.Scale(
                                domain=SENTIMENT_LABELS,
                                range=[SENTIMENT_COLORS[l] for l in SENTIMENT_LABELS],
                            ),
                            legend=alt.Legend(orient="bottom", title=None),
                        ),
                        tooltip=["Predicted_Sentiment", "count()"],
                    )
                    .properties(height=250)
                    .configure_view(stroke=None)
                )
                st.altair_chart(conf_chart, width="stretch", alt="Confidence histogram")

    with st.container(border=True):
        c_dl_title, c_csv, c_json = st.columns([2.4, 1, 1], vertical_alignment="center")
        with c_dl_title:
            st.markdown("**:material/download: Export scored dataset**")
            st.caption("Download all rows annotated with ML sentiment, confidence score, and VADER scores.")
        with c_csv:
            st.download_button(
                "Download CSV",
                data=df.to_csv(index=False).encode("utf-8"),
                file_name=f"scored_{Path(dataset_name).stem}.csv",
                mime="text/csv",
                icon=":material/table_chart:",
                width="stretch",
            )
        with c_json:
            st.download_button(
                "Download JSON",
                data=df.to_json(orient="records", indent=2).encode("utf-8"),
                file_name=f"scored_{Path(dataset_name).stem}.json",
                mime="application/json",
                icon=":material/data_object:",
                width="stretch",
            )

    st.subheader("Scored reviews explorer", icon=":material/manage_search:")
    render_sample_browser(df, text_col)


# ── Page: Live predictor ──────────────────────────────────────────────────────
elif page == "Predict":
    st.title("Live sentiment predictor", icon=":material/psychology:")
    st.caption(f"Evaluate custom review text with the active model for **`{dataset_name}`** and NLTK VADER.")

    if "review_input" not in st.session_state:
        st.session_state.review_input = SAMPLE_REVIEWS["Positive"]

    col_method, col_examples = st.columns([1.2, 1], vertical_alignment="bottom")
    with col_method:
        method = st.segmented_control(
            "Analysis engine",
            options=["Both", "Hybrid Ensemble", "VADER Lexicon"],
            default="Both",
            key="analysis_method",
        )
        if method is None:
            method = "Both"

    with col_examples:
        example_pick = st.pills(
            "Sample review",
            options=list(SAMPLE_REVIEWS.keys()),
            selection_mode="single",
            key="example_pills",
        )
        if example_pick:
            st.session_state.review_input = SAMPLE_REVIEWS[example_pick]

    with st.form("predict_form", border=True):
        user_text = st.text_area(
            "Review text",
            key="review_input",
            height=140,
            placeholder="Paste or type a review to classify...",
        )
        submitted = st.form_submit_button(
            "Analyze sentiment",
            type="primary",
            icon=":material/play_arrow:",
            width="stretch",
        )

    if submitted:
        if not user_text.strip():
            st.warning("Enter review text before running analysis.", icon=":material/warning:")
        else:
            ml_result = predict_ml(user_text, model) if method in ("Both", "Hybrid Ensemble") else None
            vader_result = predict_vader(user_text) if method in ("Both", "VADER Lexicon") else None

            if ml_result is not None and vader_result is not None:
                if ml_result["label"] == vader_result["label"]:
                    st.success(
                        f"Both engines agree: **{ml_result['label']}**",
                        icon=":material/check_circle:",
                    )
                else:
                    st.info(
                        f"Engines differ — Ensemble: **{ml_result['label']}** · VADER: **{vader_result['label']}**",
                        icon=":material/compare_arrows:",
                    )

            if method == "Both":
                col_ml, col_vader = st.columns(2)
            else:
                col_ml = col_vader = st.container()

            if ml_result is not None:
                with col_ml:
                    with st.container(border=True):
                        st.subheader("Hybrid NLP ensemble", icon=":material/hub:")
                        lbl = ml_result["label"]
                        top_conf = max(ml_result["probabilities"].values(), default=0.0) * 100
                        st.badge(
                            f"{lbl} · {top_conf:.1f}% confidence",
                            icon=icon_for_label(lbl),
                            color=badge_color_for_label(lbl),
                        )
                        st.altair_chart(
                            make_probability_chart(ml_result["probabilities"]),
                            width="stretch",
                            alt="ML sentiment class probabilities",
                        )
                        with st.expander("Preprocessed & lemmatized tokens", icon=":material/token:"):
                            st.code(ml_result["cleaned_text"] or "(empty after preprocessing)", language=None)

            if vader_result is not None:
                with col_vader:
                    with st.container(border=True):
                        st.subheader("VADER lexicon baseline", icon=":material/menu_book:")
                        v_lbl = vader_result["label"]
                        scores = vader_result["scores"]
                        st.badge(
                            f"{v_lbl} · Compound {scores['compound']:+.3f}",
                            icon=icon_for_label(v_lbl),
                            color=badge_color_for_label(v_lbl),
                        )
                        st.altair_chart(
                            make_vader_chart(scores),
                            width="stretch",
                            alt="VADER polarity score breakdown",
                        )
                        st.caption("Compound ≥ +0.05 → Positive · ≤ −0.05 → Negative · between → Neutral")


# ── Page: Model performance ───────────────────────────────────────────────────
elif page == "Model performance":
    st.title("Model performance", icon=":material/model_training:")

    if metrics is None:
        st.info(
            f"**`{dataset_name}`** has no ground-truth sentiment labels, so accuracy metrics are unavailable. "
            "Upload a labeled dataset (with `overall`, `rating`, `stars`, or `sentiment`) to train and benchmark a custom model.",
            icon=":material/info:",
        )
        vader_vs_ml = pd.crosstab(df["VADER_Sentiment"], df["Predicted_Sentiment"]).reset_index()
        with st.container(border=True):
            st.subheader("ML vs. VADER cross-tabulation", icon=":material/grid_on:")
            st.dataframe(vader_vs_ml, width="stretch", hide_index=True, alt="ML vs VADER agreement matrix")
    else:
        labels = metrics.get("labels", SENTIMENT_LABELS)
        st.caption(
            f"Trained & evaluated on **`{dataset_name}`** · "
            f"{metrics['test_rows']:,} stratified hold-out reviews"
        )

        with st.grid(4, gap="medium"):
            st.metric("Test accuracy", f"{metrics['accuracy'] * 100:.2f}%", icon=":material/verified:", border=True, height="stretch")
            st.metric("Weighted F1", f"{metrics['weighted_f1']:.4f}", icon=":material/analytics:", border=True, height="stretch")
            st.metric("Macro F1", f"{metrics['macro_f1']:.4f}", icon=":material/balance:", border=True, height="stretch")
            st.metric("Train / Test", f"{metrics['train_rows']:,} / {metrics['test_rows']:,}", icon=":material/splitscreen:", border=True, height="stretch")

        if "benchmarks" in metrics:
            c_bench_chart, c_bench_tbl = st.columns([1.2, 1])
            bench_df = pd.DataFrame(metrics["benchmarks"])
            with c_bench_chart:
                with st.container(border=True):
                    st.subheader("Model benchmark comparison", icon=":material/leaderboard:")
                    melted = bench_df.melt(
                        id_vars="model",
                        value_vars=["accuracy", "weighted_f1", "macro_f1"],
                        var_name="Metric",
                        value_name="Score",
                    )
                    melted["Metric"] = melted["Metric"].map(
                        {"accuracy": "Accuracy", "weighted_f1": "Weighted F1", "macro_f1": "Macro F1"}
                    )
                    bench_chart = (
                        alt.Chart(melted)
                        .mark_bar(cornerRadiusEnd=4)
                        .encode(
                            x=alt.X("Score:Q", scale=alt.Scale(domain=[0, 1]), title="Score"),
                            y=alt.Y("model:N", sort=bench_df["model"].tolist(), title=None),
                            yOffset="Metric:N",
                            color=alt.Color(
                                "Metric:N",
                                scale=alt.Scale(
                                    domain=["Accuracy", "Weighted F1", "Macro F1"],
                                    range=["#2563EB", "#059669", "#D97706"],
                                ),
                                legend=alt.Legend(orient="bottom", title=None),
                            ),
                            tooltip=["model", "Metric", alt.Tooltip("Score:Q", format=".4f")],
                        )
                        .properties(height=240)
                        .configure_view(stroke=None)
                    )
                    st.altair_chart(bench_chart, width="stretch", alt="Model benchmark grouped bar chart")

            with c_bench_tbl:
                with st.container(border=True):
                    st.subheader("Benchmark scorecard", icon=":material/scoreboard:")
                    bench_display = bench_df.copy()
                    bench_display.columns = ["Model", "Accuracy", "Weighted F1", "Macro F1"]
                    st.dataframe(
                        bench_display,
                        width="stretch",
                        hide_index=True,
                        alt="Benchmark metrics table",
                        column_config={
                            "Accuracy": st.column_config.ProgressColumn("Accuracy", min_value=0.0, max_value=1.0, format="%.4f"),
                            "Weighted F1": st.column_config.ProgressColumn("Weighted F1", min_value=0.0, max_value=1.0, format="%.4f"),
                            "Macro F1": st.column_config.ProgressColumn("Macro F1", min_value=0.0, max_value=1.0, format="%.4f"),
                        },
                    )

        col_cm, col_rep = st.columns(2)
        with col_cm:
            with st.container(border=True):
                st.subheader("Confusion matrix", icon=":material/grid_on:")
                cm_rows = []
                cm = metrics["confusion_matrix"]
                for i, actual in enumerate(labels):
                    row_sum = max(sum(cm[i]), 1)
                    for j, pred in enumerate(labels):
                        cm_rows.append({
                            "Actual": actual,
                            "Predicted": pred,
                            "Count": cm[i][j],
                            "RowPct": round(cm[i][j] / row_sum * 100, 1),
                        })
                cm_df = pd.DataFrame(cm_rows)
                max_cnt = max((r["Count"] for r in cm_rows), default=1)
                heatmap = (
                    alt.Chart(cm_df)
                    .mark_rect(cornerRadius=6)
                    .encode(
                        x=alt.X("Predicted:N", sort=labels),
                        y=alt.Y("Actual:N", sort=labels),
                        color=alt.Color("Count:Q", scale=alt.Scale(scheme="blues"), legend=None),
                        tooltip=[
                            "Actual",
                            "Predicted",
                            alt.Tooltip("Count:Q", format=","),
                            alt.Tooltip("RowPct:Q", format=".1f", title="Row %"),
                        ],
                    )
                )
                text = (
                    alt.Chart(cm_df)
                    .mark_text(fontSize=15, fontWeight="bold")
                    .encode(
                        x=alt.X("Predicted:N", sort=labels),
                        y=alt.Y("Actual:N", sort=labels),
                        text="Count:Q",
                        color=alt.condition(
                            alt.datum.Count > max_cnt * 0.45,
                            alt.value("white"),
                            alt.value("black"),
                        ),
                    )
                )
                st.altair_chart(
                    (heatmap + text).properties(height=270).configure_view(stroke=None),
                    width="stretch",
                    alt="Confusion matrix heatmap",
                )

        with col_rep:
            with st.container(border=True):
                st.subheader("Per-class report", icon=":material/fact_check:")
                report = metrics["classification_report"]
                per_class = {lbl: report[lbl] for lbl in labels if lbl in report}
                report_df = pd.DataFrame(per_class).T[["precision", "recall", "f1-score", "support"]].round(4)
                report_df.columns = ["Precision", "Recall", "F1-Score", "Support"]
                report_df["Support"] = report_df["Support"].astype(int)
                st.dataframe(
                    report_df,
                    width="stretch",
                    alt="Per-class classification report",
                    column_config={
                        "Precision": st.column_config.ProgressColumn("Precision", min_value=0.0, max_value=1.0, format="%.3f"),
                        "Recall": st.column_config.ProgressColumn("Recall", min_value=0.0, max_value=1.0, format="%.3f"),
                        "F1-Score": st.column_config.ProgressColumn("F1-Score", min_value=0.0, max_value=1.0, format="%.3f"),
                    },
                )

        st.subheader("Top predictive n-grams per class", icon=":material/key:")
        kw_cols = st.columns(len(labels))
        for idx, label in enumerate(labels):
            feats = metrics.get("top_features", {}).get(label, [])[:10]
            with kw_cols[idx]:
                with st.container(border=True):
                    st.badge(label, icon=icon_for_label(label), color=badge_color_for_label(label))
                    if feats:
                        kw_df = pd.DataFrame(feats)
                        kw_chart = (
                            alt.Chart(kw_df)
                            .mark_bar(cornerRadiusEnd=4, color=color_for_label(label))
                            .encode(
                                x=alt.X("weight:Q", title="LR weight"),
                                y=alt.Y("term:N", sort="-x", title=None),
                                tooltip=["term", alt.Tooltip("weight:Q", format=".3f")],
                            )
                            .properties(height=240)
                            .configure_view(stroke=None)
                        )
                        st.altair_chart(kw_chart, width="stretch", alt=f"Top n-grams for {label}")


# ── Page: About & deploy ──────────────────────────────────────────────────────
elif page == "About & deploy":
    st.title("About & deployment", icon=":material/rocket_launch:")
    st.caption("Pipeline architecture, Google Colab notebook, and Streamlit Community Cloud setup.")

    c1, c2, c3 = st.columns(3, border=True)
    with c1:
        st.subheader("1. Smart ingestion", icon=":material/input:")
        st.markdown(
            "Accepts `.json` (array or JSON Lines) and `.csv` datasets. "
            "Review text and label columns are detected automatically; files without natural-language text are rejected."
        )
    with c2:
        st.subheader("2. Hybrid NLP", icon=":material/auto_fix_high:")
        st.markdown(
            "Contraction expansion (`don't` → `do not`), negation preservation, "
            "WordNet lemmatization, and Word (1–3-gram) + Char (3–5-gram) TF-IDF feature union."
        )
    with c3:
        st.subheader("3. Ensemble + VADER", icon=":material/hub:")
        st.markdown(
            "Soft-voting **Calibrated LinearSVC + balanced Logistic Regression** ensemble "
            "benchmarked live against the **NLTK VADER** lexicon baseline."
        )

    col_colab, col_cloud = st.columns(2)
    with col_colab:
        with st.container(border=True):
            st.subheader("Google Colab notebook", icon=":material/code:")
            st.markdown(
                "Run the full pipeline in Google Colab using `Sentiment_Analysis_Colab.ipynb`:"
            )
            st.markdown("""
- Upload any JSON or CSV via `files.upload()` or auto-fetch from Kaggle
- Same automatic column validation and rejection logic
- Full benchmark, confusion matrix, and joblib model export
            """)
            st.link_button(
                "Open in Google Colab",
                url="https://colab.research.google.com/github/nguilimy/sentiment-studio/blob/main/Sentiment_Analysis_Colab.ipynb",
                icon=":material/open_in_new:",
            )

    with col_cloud:
        with st.container(border=True):
            st.subheader("Deploy to Streamlit Cloud", icon=":material/cloud_upload:")
            st.markdown("""
1. Open **[share.streamlit.io](https://share.streamlit.io)** and select **New app**
2. Repository: `nguilimy/sentiment-studio`
3. Branch: `main` · Main file: `app.py`
4. Click **Deploy**
            """)
            st.code("git push -u origin main", language="bash")
