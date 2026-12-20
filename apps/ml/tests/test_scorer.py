from driftguard_ml.scorer import ByCategoryCounts, DriftAnomalyScorer, DriftSummaryInput


def test_clean_snapshot_scores_low_risk():
    scorer = DriftAnomalyScorer()
    result = scorer.score(DriftSummaryInput(CRITICAL=0, WARNING=0, INFO=0, total=0))
    assert result.riskLevel == "LOW"
    assert result.isAnomaly is False
    assert result.riskScore == 0.0


def test_minor_warning_scores_medium_risk():
    scorer = DriftAnomalyScorer()
    result = scorer.score(
        DriftSummaryInput(
            CRITICAL=0,
            WARNING=2,
            INFO=1,
            total=3,
            byCategory=ByCategoryCounts(runtime=1, dependency=1, config=1),
        )
    )
    assert result.riskLevel in ("MEDIUM", "HIGH")
    assert result.riskScore > 0.1


def test_integrity_tampering_scores_critical_anomaly():
    scorer = DriftAnomalyScorer()
    result = scorer.score(
        DriftSummaryInput(
            CRITICAL=5,
            WARNING=3,
            INFO=1,
            total=9,
            byCategory=ByCategoryCounts(
                runtime=1, container=2, dependency=1, config=2, integrity=3
            ),
        )
    )
    assert result.riskLevel == "CRITICAL"
    assert result.isAnomaly is True
    assert result.riskScore >= 0.7
    assert any("integrity" in f.lower() for f in result.factors)
