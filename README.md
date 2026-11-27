# Sentiment Analysis — Amazon Musical Instruments (NLP + Streamlit)

An end-to-end Natural Language Processing (NLP) sentiment analysis application built on the **Amazon Musical Instruments Reviews** JSON dataset from Kaggle and deployed with **Streamlit**.

## Features

- **Hybrid NLP Pipeline (`src/nlp_pipeline.py`)**:
  - Contraction expansion & negation preservation (`don't` -> `do not`, preserving `not`, `never`, `cannot`, etc.)
  - WordNet lemmatization & stopword filtering
  - **Word (1–3 n-grams) + Character (`char_wb` 3–5 n-grams)** `FeatureUnion` TF-IDF representation
  - Soft-voting **Hybrid Ensemble** (`CalibratedClassifierCV(LinearSVC)` + balanced `LogisticRegression`)
  - Side-by-side comparison with **NLTK VADER** lexicon analysis
- **Interactive Streamlit App (`app.py`)**:
  - **Predict**: Real-time single review analysis with confidence breakdown, token inspection, and batch JSON/CSV upload
  - **Dataset Explorer**: Interactive charts for sentiment distribution, star ratings, review word counts, and live sample filtering
  - **Model Performance**: Model benchmark comparison, confusion matrix, per-class precision/recall/F1, and top predictive n-grams

## Project Structure

```
.
├── .streamlit/
│   └── config.toml                # Light/Dark shadcn-inspired theme
├── data/
│   └── Musical_Instruments_5.json # Kaggle JSON Lines dataset (10,261 reviews)
├── models/
│   ├── sentiment_model.joblib     # Persisted TF-IDF + Ensemble model
│   └── metrics.json               # Evaluation metrics & benchmark results
├── src/
│   └── nlp_pipeline.py            # Preprocessing, training, evaluation & inference
├── app.py                         # Streamlit web application
├── requirements.txt               # Python dependencies
└── .gitignore
```

## Run Locally

```bash
pip install -r requirements.txt
python -m src.nlp_pipeline
streamlit run app.py
```

## Deploy to Streamlit Community Cloud

1. Push this repository to GitHub.
2. Go to [share.streamlit.io](https://share.streamlit.io) and sign in with GitHub.
3. Click **New app**, select your repository, branch (`main`), and main file path (`app.py`).
4. Click **Deploy**.
