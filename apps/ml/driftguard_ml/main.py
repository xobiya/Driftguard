from __future__ import annotations

from fastapi import FastAPI
from .scorer import DriftAnomalyScorer, DriftRiskResponse, DriftSummaryInput

app = FastAPI(
    title="DriftGuard Python ML Service",
    version="2.0.0",
    description="IsolationForest anomaly detection and risk scoring for DriftGuard reports.",
)

scorer = DriftAnomalyScorer()


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "driftguard-ml",
        "model": "isolation-forest-v1",
    }


@app.post("/score", response_model=DriftRiskResponse)
def score_drift(summary: DriftSummaryInput) -> DriftRiskResponse:
    return scorer.score(summary)
