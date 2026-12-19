# Stage 1: Build React + Tailwind CSS + shadcn/ui frontend
FROM node:22-alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: Python FastAPI + NLP backend serving built frontend
FROM python:3.12-slim
WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8000

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt && \
    python -c "import nltk; nltk.download('vader_lexicon'); nltk.download('stopwords'); nltk.download('wordnet'); nltk.download('omw-1.4')"

COPY src/ ./src/
COPY api.py ./
COPY data/ ./data/
COPY models/ ./models/
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

RUN python -c "from src.nlp_pipeline import train_and_save_model; train_and_save_model()"

EXPOSE 8000

CMD ["sh", "-c", "uvicorn api:app --host 0.0.0.0 --port ${PORT:-8000}"]
