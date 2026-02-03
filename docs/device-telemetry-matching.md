# Device Telemetry Matching Guidance (Screen/Pixel Signals)

**Status:** Draft  
**Owner:** KBio Engineering Team  
**Last Updated:** 2026-02-01

This document explains how to interpret and match the **pixel imperfection** signals produced by the SDK (canvas/WebGL probes) and how to use them as one component of a device fingerprint. It focuses on *general guidance* rather than operational fraud tactics.

---

## 1) What the pixel signals are (and are not)

### Deterministic offscreen probes
- The SDK renders a **fixed, deterministic scene** into an **offscreen canvas/WebGL context**.
- These renders **do not depend on what’s on the user’s screen**. They are not screenshots.
- The output is influenced by **GPU drivers**, **rendering stack**, **OS**, **browser**, **color pipeline**, and **hardware differences**.

### What is captured
- **Downsampled/quantized pixel grid** (optional, can be removed)
- **Stats**: mean/stdev luma, unique color count, saturation ratio
- **Imperfections**: local deviation hotspots (sparse list)
- **WebGL info**: version/renderer/shader version

### What is not captured
- DOM or page content
- Screenshot or visible pixels
- User inputs or private data

---

## 2) How to interpret “imperfections”

Imperfections are **local deviations** from the 3x3 neighborhood average in the 16×16 quantized grid. They are intended to capture **stable rendering quirks**.

Fields:
- `mean_delta`: average local deviation across all pixels
- `max_delta`: highest deviation (single strongest imperfection)
- `outlier_ratio`: % of pixels with large local deviation
- `hotspots[]`: top N coordinates with highest deviations and their rgba4 value

### Intuition
- **High max_delta + clustered hotspots** often indicates unique render pipeline quirks.
- **Very low mean_delta** can indicate a highly uniform rendering stack.
- **Moderate but stable hotspots** are generally the most useful for matching.

### Imperfection score (example)
You can compute a compact score that can be compared across devices:

```
score = 0.45 * norm(mean_delta)
      + 0.35 * norm(max_delta)
      + 0.20 * norm(outlier_ratio)
```

Where `norm(x)` is a per-feature min/max normalization using your historical dataset. This score is not a fraud decision on its own; it is an input to a larger match.

---

## 3) Matching approach (recommended)

Treat pixel signals as **one feature group** in a larger device fingerprint. Recommended steps:

### A) Normalize and feature‑ize
Convert raw signals into a compact **feature vector**:
- Numeric scalars: `mean_delta`, `max_delta`, `outlier_ratio`, `mean_luma`, `stdev_luma`, `unique_colors`, `saturation_ratio`.
- WebGL info (categorical): normalize with a lookup table or hash.
- Hotspots: sort by `delta`, keep top K (e.g., 8), and encode as `(x,y,rgba4)`.

### B) Distance scoring
Compute a similarity score using a weighted distance:

```
score = w1 * cosine(stats_vector)
      + w2 * jaccard(hotspot_coords)
      + w3 * exact_match(webgl_renderer)
```

Guidance:
- Use **cosine distance** for numeric stats.
- Use **Jaccard similarity** for hotspot coordinate sets.
- Use **exact or fuzzy** matching for renderer/vendor strings.

### C) Thresholding
- Use a **calibrated threshold**, not a hardcoded one.
- Evaluate score distributions on known same‑device vs. different‑device samples.
- Consider temporal drift (driver updates, browser upgrades).

### D) Multi‑signal fusion
Combine pixel score with other device signals:
- screen/viewport, timezone, input capabilities
- WebGL/Audio features
- storage/capability matrix

Pixel signals alone should **not** be the sole fraud decision.

---

## 4) Drift and stability

Pixel signals can change due to:
- GPU driver updates
- browser upgrades
- OS upgrades
- different browser graphics backends

**Best practice:**
- use a rolling window (e.g., last 3–5 device snapshots)
- allow partial matches if other signals remain stable

---

## 5) Suggested scoring template

```
# Example weights (tune per dataset)
W_STATS = 0.45
W_HOTSPOT = 0.35
W_WEBGL = 0.20

stats_similarity = cosine_similarity(stats_vector_a, stats_vector_b)

hotspot_similarity = jaccard(
  {(x,y) in hotspots_a},
  {(x,y) in hotspots_b}
)

webgl_similarity = 1.0 if renderer_a == renderer_b else 0.5 if vendor matches else 0.0

final_score = W_STATS*stats_similarity + W_HOTSPOT*hotspot_similarity + W_WEBGL*webgl_similarity
```

Recommended classification buckets:
- **0.80–1.00**: strong match
- **0.60–0.79**: possible match, verify with other signals
- **< 0.60**: weak match

---

## 6) Privacy and compliance notes

- Avoid storing full raw pixel grids in production if not necessary.
- Keep only compact features and hotspots after validation.
- Ensure user consent if required by your policies.

---

## 7) FAQ

**Q: Is this dependent on what’s on screen?**  
A: No. It renders to an offscreen canvas/WebGL context. It’s deterministic and independent from the visible screen.

**Q: Can this be used as a unique identifier?**  
A: It should be used as one input among several. Relying on one signal increases error rates and privacy risk.

**Q: How do I reduce storage costs?**  
A: Drop full pixel grids; store only stats + hotspots + hashes.
