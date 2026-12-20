from __future__ import annotations

from typing import List, Literal
import numpy as np
from pydantic import BaseModel, Field
from sklearn.ensemble import IsolationForest


class ByCategoryCounts(BaseModel):
    runtime: int = 0
    container: int = 0
    dependency: int = 0
    config: int = 0
    integrity: int = 0


class DriftSummaryInput(BaseModel):
    CRITICAL: int = Field(default=0, ge=0)
    WARNING: int = Field(default=0, ge=0)
    INFO: int = Field(default=0, ge=0)
    total: int = Field(default=0, ge=0)
    byCategory: ByCategoryCounts = Field(default_factory=ByCategoryCounts)


class DriftRiskResponse(BaseModel):
    riskScore: float
    riskLevel: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]
    isAnomaly: bool
    anomalyScore: float
    factors: List[str]
    model: str = "isolation-forest-v1"


class DriftAnomalyScorer:
    """
    Scores DriftGuard reports using a scikit-learn IsolationForest fitted on
    normal/expected release drift profiles, combined with weighted severity heuristics.
    """

    def __init__(self, random_state: int = 42) -> None:
        self.model = IsolationForest(
            n_estimators=100,
            contamination=0.08,
            random_state=random_state,
        )
        self._fit_baseline_profiles()

    @staticmethod
    def extract_features(summary: DriftSummaryInput) -> np.ndarray:
        return np.array(
            [
                summary.CRITICAL,
                summary.WARNING,
                summary.INFO,
                summary.byCategory.runtime,
                summary.byCategory.container,
                summary.byCategory.dependency,
                summary.byCategory.config,
                summary.byCategory.integrity,
            ],
            dtype=float,
        )

    def _fit_baseline_profiles(self) -> None:
        # Deterministic training distribution representing healthy/minor CI drift
        rng = np.random.default_rng(42)
        normal = []
        for _ in range(250):
            crit = 0
            warn = int(rng.choice([0, 0, 1, 2]))
            info = int(rng.choice([0, 1, 2, 3]))
            runtime = int(rng.choice([0, 0, 1]))
            container = int(rng.choice([0, 0, 1]))
            dep = int(rng.choice([0, 0, 1]))
            config = int(rng.choice([0, 0, 1]))
            integrity = 0
            normal.append([crit, warn, info, runtime, container, dep, config, integrity])

        # Add a small fraction of mild anomalies
        for _ in range(15):
            normal.append(
                [
                    int(rng.integers(1, 3)),
                    int(rng.integers(2, 5)),
                    int(rng.integers(1, 4)),
                    1,
                    1,
                    1,
                    1,
                    int(rng.choice([0, 1])),
                ]
            )

        X = np.array(normal, dtype=float)
        self.model.fit(X)

    def score(self, summary: DriftSummaryInput) -> DriftRiskResponse:
        vec = self.extract_features(summary).reshape(1, -1)
        raw_decision = float(self.model.decision_function(vec)[0])
        is_outlier = bool(self.model.predict(vec)[0] == -1)

        # Weighted domain severity score bounded to [0, 1]
        weighted = (
            summary.CRITICAL * 0.25
            + summary.WARNING * 0.08
            + summary.INFO * 0.015
            + summary.byCategory.integrity * 0.20
        )
        anomaly_penalty = max(0.0, -raw_decision) * 0.5
        risk_score = round(min(1.0, max(0.0, weighted + anomaly_penalty)), 4)

        if risk_score >= 0.70 or summary.byCategory.integrity >= 2:
            risk_level: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"] = "CRITICAL"
        elif risk_score >= 0.40 or summary.CRITICAL > 0:
            risk_level = "HIGH"
        elif risk_score >= 0.12 or summary.WARNING > 0:
            risk_level = "MEDIUM"
        else:
            risk_level = "LOW"

        factors: List[str] = []
        if summary.byCategory.integrity > 0:
            factors.append(f"{summary.byCategory.integrity} SHA-256 file integrity deviation(s)")
        if summary.CRITICAL > 0:
            factors.append(f"{summary.CRITICAL} CRITICAL drift finding(s)")
        if summary.WARNING > 0:
            factors.append(f"{summary.WARNING} WARNING drift finding(s)")
        if is_outlier:
            factors.append("IsolationForest flagged profile as anomalous vs. baseline history")
        if not factors:
            factors.append("Drift profile aligns with healthy baseline expectations")

        return DriftRiskResponse(
            riskScore=risk_score,
            riskLevel=risk_level,
            isAnomaly=is_outlier,
            anomalyScore=round(raw_decision, 4),
            factors=factors,
        )
