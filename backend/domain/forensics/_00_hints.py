"""Heuristic hinting for tamper type and laundering."""

from __future__ import annotations


def infer_tamper_hints(*, signals: dict, rule_report: dict, localization: dict | None) -> dict:
    triggered_rules = {r.get("rule_id") for r in rule_report.get("triggered_rules", [])}
    screenshot_likely = "PNG_SCREENSHOT_LIKE_V1" in triggered_rules

    ai_meta = bool(signals.get("png_text_has_ai_terms"))
    if "EXIF_SOFTWARE_AI_V1" in triggered_rules:
        ai_meta = True

    photo_score, photo_reasons = _photo_of_photo_score(signals)
    recapture_label, recapture_confidence, recapture_reasons = _recapture_label(
        signals=signals,
        screenshot_likely=screenshot_likely,
        photo_score=photo_score,
        photo_reasons=photo_reasons,
    )
    manual_score, manual_reasons = _manual_edit_score(signals)
    ai_score, ai_reasons = _ai_edit_score(signals, localization, ai_meta)

    return {
        "photo_of_photo_likely": photo_score >= 0.6,
        "photo_of_photo_score": round(photo_score, 3),
        "photo_of_photo_reasons": photo_reasons,
        "recapture_label": recapture_label,
        "recapture_confidence": recapture_confidence,
        "recapture_score": round(photo_score, 3),
        "recapture_reasons": recapture_reasons,
        "screenshot_likely": screenshot_likely,
        "ai_inpainting_likely": ai_score >= 0.6,
        "ai_inpainting_score": round(ai_score, 3),
        "ai_inpainting_reasons": ai_reasons,
        "manual_edit_likely": manual_score >= 0.6,
        "manual_edit_score": round(manual_score, 3),
        "manual_edit_reasons": manual_reasons,
        "notes": _summarize_notes(
            screenshot_likely=screenshot_likely,
            ai_meta=ai_meta,
            photo_score=photo_score,
            manual_score=manual_score,
            ai_score=ai_score,
        ),
    }


def _photo_of_photo_score(signals: dict) -> tuple[float, list[str]]:
    score = 0.0
    reasons: list[str] = []
    moire = _as_float(signals.get("moire_score"))
    if moire is not None:
        if moire >= 0.6:
            score += 0.7
            reasons.append(f"moire_score={moire:.2f}")
        elif moire >= 0.45:
            score += 0.4
            reasons.append(f"moire_score={moire:.2f}")
    banding = _as_float(signals.get("banding_score"))
    if banding is not None:
        if banding >= 0.6:
            score += 0.65
            reasons.append(f"banding_score={banding:.2f}")
        elif banding >= 0.45:
            score += 0.35
            reasons.append(f"banding_score={banding:.2f}")
    halftone = _as_float(signals.get("halftone_score"))
    if halftone is not None:
        if halftone >= 0.6:
            score += 0.7
            reasons.append(f"halftone_score={halftone:.2f}")
        elif halftone >= 0.45:
            score += 0.4
            reasons.append(f"halftone_score={halftone:.2f}")
    resample = _as_float(signals.get("resample_periodicity"))
    if resample is not None and resample >= 0.28:
        score += 0.35
        reasons.append(f"resample_periodicity={resample:.2f}")
    edge_density = _as_float(signals.get("edge_density"))
    contrast = _as_float(signals.get("contrast"))
    if edge_density is not None and contrast is not None and edge_density >= 0.16 and contrast <= 35:
        score += 0.25
        reasons.append(f"edge_density={edge_density:.3f} contrast={contrast:.1f}")
    noise_p95 = _as_float(signals.get("noise_residual_p95"))
    if noise_p95 is not None and noise_p95 >= 14:
        score += 0.15
        reasons.append(f"noise_residual_p95={noise_p95:.1f}")
    blockiness = _as_float(signals.get("jpeg_blockiness"))
    if blockiness is not None and blockiness >= 0.22:
        score += 0.15
        reasons.append(f"jpeg_blockiness={blockiness:.2f}")
    sharpness = _as_float(signals.get("sharpness"))
    if sharpness is not None and sharpness <= 80:
        score += 0.1
        reasons.append(f"sharpness={sharpness:.1f}")
    return min(score, 1.0), reasons


def _recapture_label(
    *,
    signals: dict,
    screenshot_likely: bool,
    photo_score: float,
    photo_reasons: list[str],
) -> tuple[str, str, list[str]]:
    moire = _as_float(signals.get("moire_score"))
    banding = _as_float(signals.get("banding_score"))
    halftone = _as_float(signals.get("halftone_score"))

    best_screen = _best_score(moire, banding)
    best_signal = _best_score(moire, banding, halftone)

    label = "UNKNOWN"
    confidence = "low"

    if halftone is not None and halftone >= 0.6 and (best_screen is None or halftone >= (best_screen - 0.1)):
        label = "PRINT_RECAPTURE"
        confidence = _confidence_from_score(halftone, photo_score)
    elif best_screen is not None and best_screen >= 0.6:
        label = "SCREEN_PHOTO"
        confidence = _confidence_from_score(best_screen, photo_score)
    elif screenshot_likely and (best_signal is None or best_signal < 0.35) and photo_score < 0.45:
        label = "SCREENSHOT_LIKELY"
        confidence = "medium" if screenshot_likely else "low"

    reasons: list[str] = []
    if moire is not None:
        reasons.append(f"moire_score={moire:.2f}")
    if banding is not None:
        reasons.append(f"banding_score={banding:.2f}")
    if halftone is not None:
        reasons.append(f"halftone_score={halftone:.2f}")
    if screenshot_likely:
        reasons.append("screenshot_likely")
    for reason in photo_reasons:
        if reason not in reasons:
            reasons.append(reason)
    if not reasons:
        reasons.append("insufficient_signal")

    return label, confidence, reasons


def _confidence_from_score(primary_score: float, photo_score: float) -> str:
    score = max(primary_score, photo_score)
    if score >= 0.75:
        return "high"
    if score >= 0.55:
        return "medium"
    return "low"


def _best_score(*values: float | None) -> float | None:
    present = [v for v in values if v is not None]
    if not present:
        return None
    return float(max(present))


def _manual_edit_score(signals: dict) -> tuple[float, list[str]]:
    score = 0.0
    reasons: list[str] = []
    ela_mean = _as_float(signals.get("ela_mean"))
    if ela_mean is not None and ela_mean >= 8:
        score += 0.35
        reasons.append(f"ela_mean={ela_mean:.1f}")
    clone_ratio = _as_float(signals.get("clone_duplicate_ratio"))
    if clone_ratio is not None and clone_ratio >= 0.08:
        score += 0.3
        reasons.append(f"clone_duplicate_ratio={clone_ratio:.2f}")
    edge_density = _as_float(signals.get("edge_density"))
    contrast = _as_float(signals.get("contrast"))
    if edge_density is not None and contrast is not None and edge_density >= 0.18 and contrast >= 25:
        score += 0.2
        reasons.append(f"edge_density={edge_density:.3f}")
    noise_std = _as_float(signals.get("noise_residual_std"))
    if noise_std is not None and noise_std <= 5:
        score += 0.15
        reasons.append(f"noise_residual_std={noise_std:.1f}")
    return min(score, 1.0), reasons


def _ai_edit_score(signals: dict, localization: dict | None, ai_meta: bool) -> tuple[float, list[str]]:
    score = 0.0
    reasons: list[str] = []
    if ai_meta:
        score += 0.5
        reasons.append("ai_metadata_signal")
    if localization:
        sat_ratio = _as_float(localization.get("signals", {}).get("saturation_hotspot_ratio"))
        if sat_ratio is not None and sat_ratio >= 0.04:
            score += 0.2
            reasons.append(f"saturation_hotspot_ratio={sat_ratio:.3f}")
    noise_p95 = _as_float(signals.get("noise_residual_p95"))
    if noise_p95 is not None and noise_p95 <= 7:
        score += 0.15
        reasons.append(f"noise_residual_p95={noise_p95:.1f}")
    ela_max = _as_float(signals.get("ela_max"))
    if ela_max is not None and ela_max >= 22:
        score += 0.15
        reasons.append(f"ela_max={ela_max:.1f}")
    return min(score, 1.0), reasons


def _summarize_notes(
    *, screenshot_likely: bool, ai_meta: bool, photo_score: float, manual_score: float, ai_score: float
) -> list[str]:
    notes: list[str] = []
    if screenshot_likely:
        notes.append("Screenshot-like texture detected; forensic certainty is lower.")
    if ai_meta:
        notes.append("AI-related metadata detected; treat as a weak signal.")
    if photo_score >= 0.6:
        notes.append("Photo-of-photo signatures detected (moire/resampling + texture cues).")
    if manual_score >= 0.6:
        notes.append("Manual edit signatures detected (ELA/clone/noise cues).")
    if ai_score >= 0.6:
        notes.append("AI inpainting signatures detected (metadata/saturation/noise cues).")
    return notes


def _as_float(value: object) -> float | None:
    if value is None:
        return None
    try:
        return float(value)
    except Exception:  # noqa: BLE001
        return None
