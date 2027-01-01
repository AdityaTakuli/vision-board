# LAMDA Analytics

A country-month benchmark for forecasting falls in a country's imports, with a multi-agent risk-scoring service and a dashboard on top.

Link: https://github.com/AdityaTakuli/LAMDAAnalytics

## Built

### December 2026 · Checks outside the panel
- Out-of-panel checks — US imports and FRED-MD, as a self-contained set.

### October 2026 · Extended benchmark
- Extended panels — 41 countries and two product baskets, 2019 to 2025, beside the original 18 countries.
- Every number has a script that reproduces it — With pinned versions and checksums for the data files.
- Rolling evaluation — Ten half-year test blocks, with significance tests for each model comparison.
- Main finding — A country's own import history is the best predictor; news, weather and graph models don't beat it.

### September 2026 · Benchmark pipeline
- Data pipeline — UN Comtrade trade fused with GDELT news, NASA weather and the New York Fed supply-chain index.
- Models — Persistence, autoregressive, ridge and gradient boosting beside two graph models (GCN and TGN).

### August 2026 · Service
- Forecast service — FastAPI, running the evaluated model.
- Multi-agent risk scoring — LangGraph agents that score a supplier route.
- React dashboard

## Left

## Testing needed

## Suggestions
- Run the quick reproduction scripts automatically on every push (Claude)
- Mock the outside services in the integration tests, since most of them need API keys today (Claude)

## Notes
- The live risk scoring is a demo; the benchmark is the research part.
