import Link from "next/link";
import CopyButton from "../components/CopyButton";

const learningSample = `{
  "status": "learning",
  "learning": true,
  "sessions_required": 5,
  "sessions_seen": 3,
  "sessions_remaining": 2,
  "keyboard": {
    "status": "learning",
    "vector_dim": 256,
    "model_version": "kbio-kvec-v1",
    "feature_version": "kbio-kfeat-v1",
    "quality": {
      "score": 0.72,
      "event_count": 18,
      "missing_keyup_ratio": 0,
      "composed_rate": 0,
      "vector_norm": 10122.4
    },
    "sample_count": 18,
    "vector_id": 128
  },
  "mouse": {
    "status": "learning",
    "vector_dim": 256,
    "model_version": "fastproj_v1",
    "feature_version": "mouse_v1",
    "sample_count": 0,
    "vector_id": 256
  }
}`;

const trainedSummary = `{
  "deep_ai": {
    "status": "clean",
    "learning": false,
    "sessions_required": 5,
    "sessions_seen": 6,
    "sessions_remaining": 0,
    "keyboard": {
      "status": "ok",
      "vector_dim": 256,
      "model_version": "kbio-kvec-v1",
      "feature_version": "kbio-kfeat-v1",
      "quality": {
        "score": 1,
        "event_count": 23,
        "missing_keyup_ratio": 0,
        "composed_rate": 0,
        "vector_norm": 10207.25
      },
      "sample_count": 23,
      "vector_id": 8
    },
    "mouse": {
      "status": "insufficient_data",
      "vector_id": null
    }
  },
    "ai_scores": {
      "keyboard_behavior_score": 10.07,
      "behavioral_ensemble_score": 10.07,
      "behavioral_anomaly_score_100": 10.07,
      "behavioral_anomaly_level": "low",
      "overall_score_100": 13.3,
      "overall_score": 0.133,
      "anomaly_level": "low",
    "components": {
      "keyboard_profile_distance": 0.0215,
      "keyboard_cluster_distance": 0.0215,
      "keyboard_behavior_confidence": 1
    }
  }
}`;

const trainedSampleOutput = `{
  "output_id": 8,
  "kbio_sdk": {
    "user_id": 1,
    "session_id": "sess_5d8ffc7b-4623-4c4f-ac0e-4f3acef79bb5",
    "session_pulse": 2,
    "org_id": "11111111-1111-1111-1111-111111111111",
    "workspace_id": "22222222-2222-2222-2222-222222222222",
    "session_count": 6,
    "event": {
      "mode": "continuous",
      "action": null
    },
    "bot_checks": {
      "status": "ok",
      "summary": {
        "overall_bot_score": 13.302656253625935,
        "overall_confidence": 1,
        "keyboard_rules_triggered": 4,
        "mouse_rules_triggered": 0,
        "device_network_rules_triggered": 0
      },
      "keyboard": {
        "score": 13.302656253625935,
        "confidence": 1,
        "status": "ok",
        "rule_flags": {
          "KBOT-01": {
            "name": "Low Dwell CV",
            "value": 0.39073062601722497,
            "score": 0,
            "flag": false
          },
          "KBOT-02": {
            "name": "High Dwell CV",
            "value": 0.39073062601722497,
            "score": 0,
            "flag": false
          },
          "KBOT-03": {
            "name": "Low Flight CV",
            "value": 0.9618013841499622,
            "score": 0,
            "flag": false
          },
          "KBOT-04": {
            "name": "High Flight CV",
            "value": 0.9618013841499622,
            "score": 0,
            "flag": false
          },
          "KBOT-05": {
            "name": "Low Dwell Entropy",
            "value": 0.5608895770457849,
            "score": 0,
            "flag": false
          },
          "KBOT-06": {
            "name": "High Dwell Entropy",
            "value": 0.848404986829019,
            "score": 0,
            "flag": false
          },
          "KBOT-07": {
            "name": "FFT Periodicity",
            "value": 0.13636363636363635,
            "score": 0,
            "flag": false
          },
          "KBOT-08": {
            "name": "Repeated Digraph Timing",
            "value": 1,
            "score": 0,
            "flag": false
          },
          "KBOT-09": {
            "name": "Fixed Cadence",
            "value": 0.1455425502833567,
            "score": 0,
            "flag": false
          },
          "KBOT-10": {
            "name": "Same-Finger Penalty Missing",
            "value": -0.9824113856067477,
            "score": 1,
            "flag": true
          },
          "KBOT-11": {
            "name": "Alternation Extreme",
            "value": 0,
            "score": 1,
            "flag": true
          },
          "KBOT-12": {
            "name": "Zone Imbalance",
            "value": 0.4782608695652174,
            "score": 0,
            "flag": false
          },
          "KBOT-13": {
            "name": "Zero Corrections",
            "value": 0,
            "score": 1,
            "flag": true
          },
          "KBOT-14": {
            "name": "Perfect Correction Cadence",
            "value": null,
            "score": 0,
            "flag": false
          },
          "KBOT-15": {
            "name": "Untrusted Event Rate",
            "value": 0,
            "score": 0,
            "flag": false
          },
          "KBOT-16": {
            "name": "Repeat Rate Anomaly",
            "value": 0,
            "score": 0,
            "flag": false
          },
          "KBOT-17": {
            "name": "Clock Drift Inconsistency",
            "value": 0.24999054795547765,
            "score": 0,
            "flag": false
          },
          "KBOT-18": {
            "name": "Missing Keyup Ratio",
            "value": 0,
            "score": 0,
            "flag": false
          },
          "KBOT-19": {
            "name": "No Micro-Pauses",
            "value": 6,
            "score": 0,
            "flag": false
          },
          "KBOT-20": {
            "name": "Session Consistency Extreme",
            "value": 0.7089148994332866,
            "score": 0,
            "flag": false
          },
          "KBOT-21": {
            "name": "Inter-key Jitter Low",
            "value": 2.129864388255625,
            "score": 0,
            "flag": false
          },
          "KBOT-22": {
            "name": "Inter-key Jitter High",
            "value": 2.129864388255625,
            "score": 0.4199095921704166,
            "flag": true
          },
          "KBOT-23": {
            "name": "Overlong Holds",
            "value": 0,
            "score": 0,
            "flag": false
          },
          "KBOT-24": {
            "name": "Quantized Timing Grid",
            "value": 0.2727272727272727,
            "score": 0,
            "flag": false
          },
          "KBOT-25": {
            "name": "Near-Zero Dwell Ratio",
            "value": 0,
            "score": 0,
            "flag": false
          },
          "KBOT-26": {
            "name": "Overlap Ratio Extreme",
            "value": 0.5454545454545454,
            "score": 0,
            "flag": false
          },
          "KBOT-27": {
            "name": "Inverted Keyup Timing",
            "value": 0,
            "score": 0,
            "flag": false
          }
        },
        "components": {
          "event_count": 23,
          "dwell_cv": 0.39073062601722497,
          "flight_cv": 0.9618013841499622,
          "dwell_entropy": 0.848404986829019,
          "flight_entropy": 0.5608895770457849,
          "interkey_rmssd": 864.0569387099765,
          "interkey_jitter_ratio": 2.129864388255625,
          "periodicity_ratio": 0.13636363636363635,
          "quantized_ratio": 0.2727272727272727,
          "repeated_pattern_count": 1,
          "segment_dwell_cv": 0.1455425502833567,
          "segment_flight_cv": 0.32149943850055257,
          "same_finger_delta": -0.9824113856067477,
          "alternation_rate": 0,
          "zone_max_freq": 0.4782608695652174,
          "correction_rate": 0,
          "correction_cv": null,
          "untrusted_rate": 0,
          "repeat_rate": 0,
          "composed_rate": 0,
          "missing_keyup_ratio": 0,
          "min_dwell_ratio": 0,
          "overlap_ratio": 0.5454545454545454,
          "negative_dwell_ratio": 0,
          "clock_drift_std": 0.24999054795547765,
          "pause_count_500ms": 6,
          "overlong_hold_ratio": 0,
          "consistency_index": 0.7089148994332866,
          "group_scores": {
            "consistency": 0.041990959217041664,
            "periodicity": 0,
            "biomechanics": 0.6666666666666666,
            "errors": 0.5,
            "timing": 0
          },
          "score_raw": 0.21883107313759376,
          "rule_count": 27,
          "rules_triggered": 4,
          "triggered_rules": [
            "KBOT-10",
            "KBOT-11",
            "KBOT-13",
            "KBOT-22"
          ],
          "status": "ok"
        }
      },
      "mouse": {
        "score": 0,
        "confidence": 0.2,
        "status": "insufficient_data",
        "rule_flags": {},
        "components": {
          "event_count": 0,
          "rule_count": 0,
          "rules_triggered": 0,
          "triggered_rules": [],
          "status": "insufficient_data"
        }
      },
      "device_network": {
        "score": 3.444519566621117,
        "confidence": 1,
        "status": "ok",
        "rule_flags": {
          "BOT-01": {
            "name": "WebDriver Flag",
            "value": 0,
            "score": 0,
            "flag": false
          },
          "BOT-02": {
            "name": "Software Renderer",
            "value": 0,
            "score": 0,
            "flag": false
          },
          "BOT-03": {
            "name": "UA vs UA-CH Mismatch",
            "value": 0,
            "score": 0,
            "flag": false
          },
          "BOT-04": {
            "name": "Missing Probes Combo",
            "value": 0,
            "score": 0,
            "flag": false
          },
          "BOT-05": {
            "name": "Untrusted Event Rate",
            "value": 0,
            "score": 0,
            "flag": false
          },
          "BOT-06": {
            "name": "Plugin/MT Low Count",
            "value": 7,
            "score": 0,
            "flag": false
          },
          "BOT-21": {
            "name": "Headless UA Token",
            "value": 0,
            "score": 0,
            "flag": false
          },
          "BOT-22": {
            "name": "UA-CH Mobile Mismatch",
            "value": 0,
            "score": 0,
            "flag": false
          },
          "BOT-23": {
            "name": "Platform Mismatch",
            "value": 0,
            "score": 0,
            "flag": false
          },
          "BOT-24": {
            "name": "Locale/Languages Missing",
            "value": 1,
            "score": 0,
            "flag": false
          },
          "BOT-25": {
            "name": "Storage APIs Disabled",
            "value": 0,
            "score": 0,
            "flag": false
          },
          "BOT-26": {
            "name": "Graphics/Audio Stack Disabled",
            "value": 0,
            "score": 0,
            "flag": false
          },
          "BOT-07": {
            "name": "Cloud ASN",
            "value": null,
            "score": 0,
            "flag": false
          },
          "BOT-08": {
            "name": "IP Geo vs TZ Mismatch",
            "value": null,
            "score": 0,
            "flag": false
          },
          "BOT-09": {
            "name": "Device Churn per IP",
            "value": null,
            "score": 0,
            "flag": false
          },
          "BOT-10": {
            "name": "Account Churn per IP",
            "value": null,
            "score": 0,
            "flag": false
          },
          "BOT-11": {
            "name": "Low-Entropy Device Reuse",
            "value": null,
            "score": 0,
            "flag": false
          },
          "BOT-12": {
            "name": "RTT Mismatch",
            "value": null,
            "score": 0,
            "flag": false
          },
          "BOT-13": {
            "name": "Low-Latency Stability",
            "value": null,
            "score": 0,
            "flag": false
          },
          "BOT-14": {
            "name": "IP/ASN Change In-Session",
            "value": null,
            "score": 0,
            "flag": false
          },
          "BOT-15": {
            "name": "Device Drift High",
            "value": null,
            "score": 0,
            "flag": false
          },
          "BOT-16": {
            "name": "Device Drift Medium",
            "value": null,
            "score": 0,
            "flag": false
          },
          "BOT-17": {
            "name": "Screen/Viewport Impossible",
            "value": 0,
            "score": 0,
            "flag": false
          },
          "BOT-18": {
            "name": "Mobile UA + No Touch",
            "value": 0,
            "score": 0,
            "flag": false
          },
          "BOT-19": {
            "name": "Desktop UA + Touch-Only Inputs",
            "value": 0,
            "score": 0,
            "flag": false
          },
          "BOT-27": {
            "name": "Mobile UA + Desktop Screen",
            "value": 0,
            "score": 0,
            "flag": false
          },
          "BOT-20": {
            "name": "Network Profile Clone",
            "value": null,
            "score": 0,
            "flag": false
          },
          "BOT-28": {
            "name": "Resource Timing Zeroed",
            "value": 0,
            "score": 0,
            "flag": false
          }
        },
        "components": {
          "user_agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
          "ua_os": "mac",
          "ua_ch_os": null,
          "ua_ch_mobile": false,
          "ua_headless_token": false,
          "webdriver": false,
          "webgl_renderer": "ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)",
          "platform_raw": "MacIntel",
          "platform_os": "mac",
          "language_primary": "en-GB",
          "languages_count": 1,
          "language_mismatch": false,
          "storage_disabled": false,
          "graphics_disabled": false,
          "audio_disabled": false,
          "missing_probe_count": 0,
          "plugins_length": 7,
          "mime_types_length": 2,
          "connection_rtt_ms": null,
          "endpoint_rtt_ms": 14,
          "rtt_mismatch": null,
          "resource_timing_summary": {
            "count": 22,
            "dns_ms_p50": 0,
            "connect_ms_p50": 0,
            "ttfb_ms_p50": 3,
            "response_ms_p50": 2
          },
          "resource_timing_zeroed": false,
          "screen_width": 1920,
          "screen_height": 1080,
          "viewport_width": 1900,
          "viewport_height": 883,
          "pixel_ratio": 1,
          "touch_capable": false,
          "input_touch_only": false,
          "input_mouse_only": false,
          "missing_device_signals": [],
          "missing_network_signals": [
            {
              "name": "connection_api",
              "reason": "UNAVAILABLE_OR_BLOCKED"
            }
          ],
          "group_scores": {
            "headless": 0,
            "cloud": 0,
            "network": 0,
            "drift": 0
          },
          "score_raw": 0,
          "rule_count": 28,
          "rules_triggered": 0,
          "triggered_rules": [],
          "status": "ok"
        }
      }
    },
    "historical_checks": {
      "trust_score": 10,
      "confidence": 0.5,
      "status": "cached",
      "rule_flags": {
        "TRUST-01": {
          "name": "Known Device",
          "value": "04db48c4-93a6-4ae2-91d6-bef2b27f766f",
          "score": 0,
          "flag": false
        },
        "TRUST-02": {
          "name": "Known IP",
          "value": "127.0.0.1",
          "score": 0,
          "flag": false
        },
        "TRUST-03": {
          "name": "Known ASN",
          "value": null,
          "score": 0,
          "flag": false
        },
        "TRUST-04": {
          "name": "Known Location",
          "value": "17.48925,78.39278",
          "score": 0,
          "flag": false
        },
        "TRUST-05": {
          "name": "Known Device + IP Pair",
          "value": "04db48c4-93a6-4ae2-91d6-bef2b27f766f|127.0.0.1",
          "score": 0,
          "flag": false
        },
        "TRUST-06": {
          "name": "Known Device + ASN Pair",
          "value": null,
          "score": 0,
          "flag": false
        },
        "TRUST-07": {
          "name": "Stable Timezone",
          "value": "Asia/Calcutta",
          "score": 0,
          "flag": false
        },
        "TRUST-08": {
          "name": "New Device",
          "value": "04db48c4-93a6-4ae2-91d6-bef2b27f766f",
          "score": 0,
          "flag": false
        },
        "TRUST-09": {
          "name": "New IP",
          "value": "127.0.0.1",
          "score": 0,
          "flag": false
        },
        "TRUST-10": {
          "name": "Geo Leap",
          "value": "17.48925,78.39278",
          "score": 0,
          "flag": false
        },
        "TRUST-11": {
          "name": "Velocity Check",
          "value": "17.48925,78.39278",
          "score": 0,
          "flag": false
        },
        "TRUST-12": {
          "name": "Trusted IP Cap",
          "value": null,
          "score": 0,
          "flag": false
        },
        "TRUST-13": {
          "name": "Trusted Device Cap",
          "value": null,
          "score": 0,
          "flag": false
        },
        "TRUST-14": {
          "name": "Device Drift",
          "value": null,
          "score": 0,
          "flag": false
        },
        "TRUST-15": {
          "name": "Known Network Profile",
          "value": "fp_net_ff7e1da2-2254-4fb6-800d-ac318cf615ad",
          "score": 0,
          "flag": false
        },
        "TRUST-16": {
          "name": "Known Timezone",
          "value": "Asia/Calcutta",
          "score": 0,
          "flag": false
        },
        "TRUST-17": {
          "name": "Timezone Drift",
          "value": "Asia/Calcutta",
          "score": 0,
          "flag": false
        },
        "TRUST-18": {
          "name": "Known UA Family",
          "value": "chrome",
          "score": 0,
          "flag": false
        },
        "TRUST-19": {
          "name": "UA Major Version Jump",
          "value": 143,
          "score": 0,
          "flag": false
        },
        "TRUST-20": {
          "name": "Login Hour Consistency",
          "value": null,
          "score": 1,
          "flag": true
        },
        "TRUST-21": {
          "name": "Login Hour Outlier",
          "value": 6,
          "score": 0,
          "flag": false
        },
        "TRUST-22": {
          "name": "Known ISP/Carrier",
          "value": null,
          "score": 0,
          "flag": false
        },
        "TRUST-23": {
          "name": "ASN Switch",
          "value": null,
          "score": 0,
          "flag": false
        },
        "TRUST-24": {
          "name": "Known Device+TZ Pair",
          "value": "04db48c4-93a6-4ae2-91d6-bef2b27f766f|Asia/Calcutta",
          "score": 0,
          "flag": false
        },
        "TRUST-25": {
          "name": "Known Device+UA Pair",
          "value": "04db48c4-93a6-4ae2-91d6-bef2b27f766f|chrome",
          "score": 0,
          "flag": false
        }
      },
      "components": {
        "history_days": 0.04972807947916667,
        "history_ok": false,
        "device_id": "04db48c4-93a6-4ae2-91d6-bef2b27f766f",
        "ip": "127.0.0.1",
        "asn": null,
        "timezone": "Asia/Calcutta",
        "user_agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
        "ua_family": "chrome",
        "ua_major": 143,
        "ua_ch_platform": "macOS",
        "network_fingerprint": "fp_net_ff7e1da2-2254-4fb6-800d-ac318cf615ad",
        "geo": "17.48925,78.39278",
        "group_scores": {
          "device": 0,
          "ip": 0,
          "location": 0,
          "asn": 0,
          "network": 0,
          "timezone": 0,
          "ua": 0,
          "hour": 1
        },
        "score_raw": 0.1,
        "risk_penalties": 0,
        "rule_count": 25,
        "rules_triggered": 1,
        "triggered_rules": [
          "TRUST-20"
        ]
      },
      "cached": true
    },
    "deep_ai": {
      "status": "clean",
      "learning": false,
      "sessions_required": 5,
      "sessions_seen": 6,
      "sessions_remaining": 0,
      "keyboard": {
        "status": "ok",
        "vector_dim": 256,
        "model_version": "kbio-kvec-v1",
        "feature_version": "kbio-kfeat-v1",
        "features": {
          "dwell_mean_ms": 196.11304347828516,
          "dwell_median_ms": 210.3999999994412,
          "dwell_std_ms": 76.62737224841362,
          "dwell_cv": 0.39073062601722497,
          "dwell_p10_ms": 124.27999999988825,
          "dwell_p25_ms": 137.29999999981374,
          "dwell_p75_ms": 254.79999999981374,
          "dwell_p90_ms": 273.44000000003723,
          "dwell_min_ms": 28.399999999441206,
          "dwell_max_ms": 316.09999999962747,
          "dwell_iqr_ms": 117.5,
          "dwell_mad_ms": 57.70000000111759,
          "dwell_skew": -0.5753972896703647,
          "dwell_kurtosis": -0.4213192493376514,
          "dwell_trimmed_mean_10_ms": 202.24736842111145,
          "dwell_winsor_mean_10_ms": 201.6547826087426,
          "dwell_entropy": 0.848404986829019,
          "dwell_gini": 0.2175860147787343,
          "dwell_burstiness": -0.43809301570326453,
          "dwell_trend_slope": 11.152766798421364,
          "dwell_trend_r2": 0.9320732704081438,
          "dwell_autocorr_lag1": 0.7990797274478695,
          "dwell_autocorr_lag2": 0.6035867996143767,
          "dwell_rmssd": 23.104672884249727,
          "flight_mean_ms": 598.4599999999627,
          "flight_median_ms": 338.64999999990687,
          "flight_std_ms": 575.5996563583506,
          "flight_cv": 0.9618013841499622,
          "flight_p10_ms": 23.180000000167638,
          "flight_p25_ms": 275.40000000037253,
          "flight_p75_ms": 809.9749999996275,
          "flight_p90_ms": 1457.6999999998136,
          "flight_min_ms": 0.5,
          "flight_max_ms": 1839.2999999998137,
          "flight_iqr_ms": 534.5749999992549,
          "flight_mad_ms": 271.5,
          "flight_skew": 1.0382944444360578,
          "flight_kurtosis": -0.1868798856819014,
          "flight_trimmed_mean_10_ms": 518.0999999999767,
          "flight_winsor_mean_10_ms": 562.5679999999795,
          "flight_entropy": 0.5608895770457849,
          "flight_gini": 0.5052701934965234,
          "flight_burstiness": -0.01947119425985574,
          "flight_trend_slope": 183.26303030297612,
          "flight_trend_r2": 0.836301014285602,
          "flight_autocorr_lag1": 0.6133510673384882,
          "flight_autocorr_lag2": 0.2443130391847246,
          "flight_rmssd": 271.78657476454646,
          "interkey_mean_ms": 405.6863636363467,
          "interkey_median_ms": 163.64999999990687,
          "interkey_std_ms": 531.2224352594759,
          "interkey_cv": 1.3094411912145474,
          "interkey_p10_ms": 35.52999999970198,
          "interkey_p25_ms": 94.55000000051223,
          "interkey_p75_ms": 534.0249999994412,
          "interkey_p90_ms": 1033.6499999996283,
          "interkey_min_ms": 0.40000000037252903,
          "interkey_max_ms": 2113.7999999998137,
          "interkey_iqr_ms": 439.474999998929,
          "interkey_mad_ms": 118.39999999990687,
          "interkey_skew": 1.972167096888621,
          "interkey_kurtosis": 3.1298445391884604,
          "interkey_trimmed_mean_10_ms": 289.86111111105936,
          "interkey_winsor_mean_10_ms": 332.8336363635366,
          "interkey_entropy": 0.618564070411101,
          "interkey_gini": 0.6050143568544339,
          "interkey_burstiness": 0.13398963887528598,
          "interkey_trend_slope": 67.07843026535755,
          "interkey_trend_r2": 0.6417691693241518,
          "interkey_autocorr_lag1": 0.692707980653831,
          "interkey_autocorr_lag2": 0.44963517571684763,
          "interkey_rmssd": 186.90938471686482,
          "keyup_mean_ms": 455.65500000002794,
          "keyup_median_ms": 155.35000000009313,
          "keyup_std_ms": 548.669577683174,
          "keyup_cv": 1.2041337803450864,
          "keyup_p10_ms": 86.27999999979511,
          "keyup_p25_ms": 103.5500000002794,
          "keyup_p75_ms": 590.5,
          "keyup_p90_ms": 1081.6599999996843,
          "keyup_min_ms": 49.700000000186265,
          "keyup_max_ms": 2082.7000000001863,
          "keyup_iqr_ms": 486.9499999997206,
          "keyup_mad_ms": 81.15000000037253,
          "keyup_skew": 1.736568244639367,
          "keyup_kurtosis": 2.151874781072779,
          "keyup_trimmed_mean_10_ms": 329.5250000000233,
          "keyup_winsor_mean_10_ms": 380.41399999996656,
          "keyup_entropy": 0.6011230083512304,
          "keyup_gini": 0.5707733921497979,
          "keyup_burstiness": 0.09261406098187315,
          "keyup_trend_slope": 78.2182706767014,
          "keyup_trend_r2": 0.6757503958789661,
          "keyup_autocorr_lag1": 0.7035145603466366,
          "keyup_autocorr_lag2": 0.446567300747144,
          "keyup_rmssd": 199.74511126358726,
          "zone_01_freq": 0,
          "zone_02_freq": 0,
          "zone_03_freq": 0.30434782608695654,
          "zone_04_freq": 0.4782608695652174,
          "zone_05_freq": 0.21739130434782608,
          "zone_06_freq": 0,
          "zone_07_freq": 0,
          "zone_08_freq": 0,
          "zone_09_freq": 0,
          "zone_10_freq": 0,
          "zone_11_freq": 0,
          "zone_01_dwell_mean_ms": 0,
          "zone_02_dwell_mean_ms": 0,
          "zone_03_dwell_mean_ms": 236.971428571535,
          "zone_04_dwell_mean_ms": 211.63636363636363,
          "zone_05_dwell_mean_ms": 104.75999999996274,
          "zone_06_dwell_mean_ms": 0,
          "zone_07_dwell_mean_ms": 0,
          "zone_08_dwell_mean_ms": 0,
          "zone_09_dwell_mean_ms": 0,
          "zone_10_dwell_mean_ms": 0,
          "zone_11_dwell_mean_ms": 0,
          "zone_01_flight_mean_ms": 0,
          "zone_02_flight_mean_ms": 0,
          "zone_03_flight_mean_ms": 300.29999999981374,
          "zone_04_flight_mean_ms": 771.3249999999534,
          "zone_05_flight_mean_ms": 519.8,
          "zone_06_flight_mean_ms": 0,
          "zone_07_flight_mean_ms": 0,
          "zone_08_flight_mean_ms": 0,
          "zone_09_flight_mean_ms": 0,
          "zone_10_flight_mean_ms": 0,
          "zone_11_flight_mean_ms": 0,
          "zone_01_dwell_std_ms": 0,
          "zone_02_dwell_std_ms": 0,
          "zone_03_dwell_std_ms": 47.42930722316164,
          "zone_04_dwell_std_ms": 62.52343957156811,
          "zone_05_dwell_std_ms": 63.62253060056629,
          "zone_06_dwell_std_ms": 0,
          "zone_07_dwell_std_ms": 0,
          "zone_08_dwell_std_ms": 0,
          "zone_09_dwell_std_ms": 0,
          "zone_10_dwell_std_ms": 0,
          "zone_11_dwell_std_ms": 0,
          "zone_01_flight_std_ms": 0,
          "zone_02_flight_std_ms": 0,
          "zone_03_flight_std_ms": 0,
          "zone_04_flight_std_ms": 623.8699478857112,
          "zone_05_flight_std_ms": 550.8047203862337,
          "zone_06_flight_std_ms": 0,
          "zone_07_flight_std_ms": 0,
          "zone_08_flight_std_ms": 0,
          "zone_09_flight_std_ms": 0,
          "zone_10_flight_std_ms": 0,
          "zone_11_flight_std_ms": 0,
          "zone_01_dwell_cv": 0,
          "zone_02_dwell_cv": 0,
          "zone_03_dwell_cv": 0.20014778789605883,
          "zone_04_dwell_cv": 0.2954286234051758,
          "zone_05_dwell_cv": 0.6073170160422768,
          "zone_06_dwell_cv": 0,
          "zone_07_dwell_cv": 0,
          "zone_08_dwell_cv": 0,
          "zone_09_dwell_cv": 0,
          "zone_10_dwell_cv": 0,
          "zone_11_dwell_cv": 0,
          "zone_01_flight_cv": 0,
          "zone_02_flight_cv": 0,
          "zone_03_flight_cv": 0,
          "zone_04_flight_cv": 0.8088288955832481,
          "zone_05_flight_cv": 1.059647403590292,
          "zone_06_flight_cv": 0,
          "zone_07_flight_cv": 0,
          "zone_08_flight_cv": 0,
          "zone_09_flight_cv": 0,
          "zone_10_flight_cv": 0,
          "zone_11_flight_cv": 0,
          "zone_01_dwell_median_ms": 0,
          "zone_02_dwell_median_ms": 0,
          "zone_03_dwell_median_ms": 252,
          "zone_04_dwell_median_ms": 210.3999999994412,
          "zone_05_dwell_median_ms": 123.29999999981374,
          "zone_06_dwell_median_ms": 0,
          "zone_07_dwell_median_ms": 0,
          "zone_08_dwell_median_ms": 0,
          "zone_09_dwell_median_ms": 0,
          "zone_10_dwell_median_ms": 0,
          "zone_11_dwell_median_ms": 0,
          "zone_01_flight_median_ms": 0,
          "zone_02_flight_median_ms": 0,
          "zone_03_flight_median_ms": 300.29999999981374,
          "zone_04_flight_median_ms": 463.75,
          "zone_05_flight_median_ms": 267.1000000005588,
          "zone_06_flight_median_ms": 0,
          "zone_07_flight_median_ms": 0,
          "zone_08_flight_median_ms": 0,
          "zone_09_flight_median_ms": 0,
          "zone_10_flight_median_ms": 0,
          "zone_11_flight_median_ms": 0,
          "keyclass_alpha_freq": 1,
          "keyclass_number_freq": 0,
          "keyclass_symbol_freq": 0,
          "keyclass_space_freq": 0,
          "keyclass_enter_freq": 0,
          "keyclass_backspace_freq": 0,
          "keyclass_delete_freq": 0,
          "keyclass_tab_freq": 0,
          "keyclass_escape_freq": 0,
          "keyclass_arrow_freq": 0,
          "keyclass_modifier_freq": 0,
          "keyclass_function_freq": 0,
          "keyclass_unknown_freq": 0,
          "event_count": 23,
          "duration_ms": 8925.099999999627,
          "dwell_count": 23,
          "flight_count": 10,
          "interkey_count": 22,
          "keyup_count": 23,
          "missing_keyup_ratio": 0,
          "overlap_ratio": 0.5454545454545454,
          "negative_dwell_ratio": 0,
          "min_dwell_ratio": 0,
          "quantized_ratio_10ms": 0.2727272727272727,
          "quantized_ratio_16ms": 0.18181818181818182,
          "quantized_ratio_max": 0.2727272727272727,
          "pause_count_500ms": 6,
          "pause_rate_500ms": 0.2727272727272727,
          "overlong_hold_ratio": 0,
          "repeat_rate": 0,
          "untrusted_rate": 0,
          "composed_rate": 0,
          "modified_rate": 0,
          "caps_lock_rate": 0,
          "num_lock_rate": 0,
          "scroll_lock_rate": 0,
          "same_finger_delta": -0.9824113856067477,
          "alternation_rate": 0,
          "zone_max_freq": 0.4782608695652174,
          "correction_rate": 0,
          "correction_cv": 0,
          "backspace_rate": 0,
          "delete_rate": 0,
          "key_class_entropy": 0,
          "zone_entropy": 1.509871837193956,
          "zone_transition_entropy": 2.4632431204148597,
          "digraph_repeat_max": 1,
          "interkey_jitter_ratio": 2.129864388255625,
          "dwell_flight_ratio": 0.3276961592726287,
          "dwell_interkey_ratio": 0.48341048912868806,
          "flight_interkey_ratio": 1.4751789895911227,
          "avg_pressure": 0.5,
          "pressure_std": 0,
          "pressure_cv": 0,
          "source_std_ratio": 1,
          "source_pad_ratio": 0,
          "source_virtual_ratio": 0,
          "source_touch_ratio": 0,
          "zone_left_ratio": 1,
          "zone_right_ratio": 0,
          "zone_unknown_ratio": 0
        },
        "quality": {
          "score": 1,
          "event_count": 23,
          "missing_keyup_ratio": 0,
          "composed_rate": 0,
          "vector_norm": 10207.252339684186
        },
        "sample_count": 23,
        "vector_id": null,
        "components": {
          "gated": false
        }
      },
      "mouse": {
        "status": "insufficient_data",
        "vector_id": null,
        "vector_dim": 256,
        "model_version": "fastproj_v1",
        "feature_version": "mouse_v1",
        "sample_count": 0,
        "components": {
          "feature_count": 0,
          "feature_names": [],
          "features": {},
          "vector_norm": 0,
          "gated": false
        }
      }
    },
    "ai_scores": {
      "keyboard_bot_score": 13.302656253625935,
      "mouse_bot_score": 0,
      "device_network_bot_score": 3.444519566621117,
      "keyboard_behavior_score": 10.066500387454601,
      "mouse_behavior_score": 0,
      "behavioral_ensemble_score": 10.066500387454601,
      "behavioral_anomaly_score_100": 10.066500387454601,
      "behavioral_anomaly_level": "low",
      "overall_score_100": 13.302656253625935,
      "overall_score": 0.13302656253625936,
      "anomaly_level": "low",
      "components": {
        "keyboard_profile_distance": 0.021521392063034828,
        "keyboard_cluster_distance": 0.021521392063034828,
        "mouse_profile_distance": null,
        "mouse_cluster_distance": null,
        "keyboard_behavior_confidence": 1,
        "mouse_behavior_confidence": 0.2,
        "ensemble_confidence": 0.7,
        "keyboard_neighbors": [],
        "mouse_neighbors": []
      },
      "context": {
        "session_id": "sess_5d8ffc7b-4623-4c4f-ac0e-4f3acef79bb5",
        "session_pulse": 2,
        "org_id": "11111111-1111-1111-1111-111111111111",
        "workspace_id": "22222222-2222-2222-2222-222222222222",
        "user_id": 1
      },
      "score_id": null
    },
    "vector_store": {
      "status": "deferred"
    }
  },
  "policy_checks": {}
}`;

const viralChips = [
  "Session 6 unlocks scoring",
  "256D behavioral fingerprint",
  "Cosine distance to profiles",
  "Behavior anomaly level",
  "P95 vectorization < 10 ms",
  "Qdrant neighbors k=5",
  "Low / medium / high rating",
  "Global + time-of-day profiles"
];

export default function DeepAiPage() {
  return (
    <div className="page">
      <section className="hero deep-ai-hero">
        <div className="hero-grid">
          <div>
            <span className="badge">Deep AI</span>
            <h1>Session 6 turns typing into a behavioral fingerprint.</h1>
            <p>
              Five sessions build the baseline. From session 6 onward, the backend
              converts timing into 256-dim embeddings, compares them against profile
              vectors and clusters, and emits explainable anomaly scores in milliseconds.
            </p>
            <div className="hero-actions">
              <Link className="btn primary" href="/sdk-data/demo">
                View Live Payloads
              </Link>
              <Link className="btn ghost" href="/bot-detection">
                Bot Detection Rules
              </Link>
            </div>
            <div className="hero-sparkline">
              <div>
                <span>Cutover</span>
                <strong>5 sessions</strong>
              </div>
              <div>
                <span>Vector dim</span>
                <strong>256D</strong>
              </div>
              <div>
                <span>Anomaly labels</span>
                <strong>Low / Medium / High</strong>
              </div>
            </div>
          </div>
          <div className="signal-stack">
            <div className="signal-card">
              <strong>Vectorization</strong>
              <span>Deterministic feature extraction + 256D embedding.</span>
            </div>
            <div className="signal-card">
              <strong>Profiles</strong>
              <span>Global, day-type, time-of-day, rolling 7d/30d.</span>
            </div>
            <div className="signal-card">
              <strong>Low latency</strong>
              <span>P95 vectorization &lt; 10 ms. P95 search &lt; 15 ms.</span>
            </div>
            <div className="signal-card">
              <strong>Cutover point</strong>
              <span>Sessions 1-5 learn. Session 6+ emits scores.</span>
            </div>
          </div>
        </div>
      </section>

      <section className="viral-strip">
        <div className="viral-track">
          {viralChips.map((chip) => (
            <span className="viral-chip" key={`chip-a-${chip}`}>
              {chip}
            </span>
          ))}
          {viralChips.map((chip) => (
            <span className="viral-chip" key={`chip-b-${chip}`}>
              {chip}
            </span>
          ))}
        </div>
      </section>

      <section className="section viral-impact">
        <div className="section-head">
          <div>
            <span className="pill">Moment of truth</span>
            <h2>When the model locks onto you, scores turn on.</h2>
            <p>
              Deep AI does not guess early. It waits, learns, and then flips to
              real-time anomaly scoring with confidence and context.
            </p>
          </div>
        </div>
        <div className="impact-grid">
          <div className="impact-card">
            <span className="impact-label">Signal density</span>
            <strong className="impact-value">256D</strong>
            <p className="impact-note">Embeddings capture cadence, zones, and dynamics.</p>
          </div>
          <div className="impact-card">
            <span className="impact-label">Decision latency</span>
            <strong className="impact-value">&lt; 25 ms</strong>
            <p className="impact-note">Vectorize, search, and score in milliseconds.</p>
          </div>
          <div className="impact-card">
            <span className="impact-label">Behavior anomaly</span>
            <strong className="impact-value">Low / Med / High</strong>
            <p className="impact-note">Rated from profile + cluster distances.</p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Pipeline</span>
            <h2>From telemetry to similarity score.</h2>
          </div>
        </div>
        <div className="card-grid">
          <div className="card">
            <h3>Clean + normalize</h3>
            <p>Cap dwell/flight to 5s, handle invalid timestamps, split long gaps.</p>
          </div>
          <div className="card">
            <h3>Vectorize</h3>
            <p>Generate 256D embeddings from normalized timing, zones, and dynamics.</p>
          </div>
          <div className="card">
            <h3>Score</h3>
            <p>Cosine distance to profiles and clusters feeds a sigmoid score.</p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Learning to Scoring</span>
            <h2>What flips after session 5.</h2>
            <p>
              Sessions 1-5 seed baseline profiles. Starting with session 6, Deep AI
              returns distances, behavior scores, and anomaly labels.
            </p>
          </div>
        </div>
        <div className="card-grid">
          <div className="card">
            <div className="json-wrap json-has-head">
              <div className="json-head">
                <span>Learning response (sessions 1-5)</span>
                <div className="json-actions">
                  <CopyButton text={learningSample} />
                </div>
              </div>
              <pre className="json-block">{learningSample}</pre>
            </div>
          </div>
          <div className="card">
            <div className="json-wrap json-has-head">
              <div className="json-head">
                <span>Trained response (session 6+)</span>
                <div className="json-actions">
                  <CopyButton text={trainedSummary} />
                </div>
              </div>
              <pre className="json-block">{trainedSummary}</pre>
            </div>
          </div>
          <div className="card">
            <span className="tag">Training cutover</span>
            <h3>What changes</h3>
            <ul className="card-list">
              <li>
                <strong>deep_ai.status</strong> becomes clean and learning flips to false.
              </li>
              <li>
                <strong>Profile + cluster distances</strong> become available for scoring.
              </li>
              <li>
                <strong>Behavior scores</strong> are computed from distances (0-100).
              </li>
              <li>
                <strong>Ensemble + overall</strong> scores roll up to anomaly_level.
              </li>
              <li>
                <strong>Neighbors</strong> are returned when Qdrant is enabled (k=5).
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Deep AI Scores</span>
            <h2>Every score you get after training.</h2>
            <p>
              All scores are 0-100 unless noted. Higher means more anomalous. Distances
              are cosine distances in embedding space and are converted to scores via a
              sigmoid curve (threshold 0.35, scale 0.15) with profile/cluster weights
              of 0.6 / 0.4.
            </p>
          </div>
        </div>
        <div className="card-grid">
          <div className="card">
            <span className="tag">Bot checks</span>
            <h3>keyboard_bot_score</h3>
            <p>Rule-based keyboard risk score from bot checks.</p>
          </div>
          <div className="card">
            <span className="tag">Bot checks</span>
            <h3>mouse_bot_score</h3>
            <p>Rule-based mouse risk score. Zero when mouse data is missing.</p>
          </div>
          <div className="card">
            <span className="tag">Bot checks</span>
            <h3>device_network_bot_score</h3>
            <p>Device + network anomaly score (headless, drift, geo, etc.).</p>
          </div>
          <div className="card">
            <span className="tag">Behavioral AI</span>
            <h3>keyboard_behavior_score</h3>
            <p>Sigmoid score from keyboard profile + cluster distances.</p>
          </div>
          <div className="card">
            <span className="tag">Behavioral AI</span>
            <h3>mouse_behavior_score</h3>
            <p>Sigmoid score from mouse profile + cluster distances.</p>
          </div>
          <div className="card">
            <span className="tag">Behavioral AI</span>
            <h3>behavioral_ensemble_score</h3>
            <p>Weighted blend of keyboard + mouse behavior scores.</p>
          </div>
          <div className="card">
            <span className="tag">Behavioral AI</span>
            <h3>behavioral_anomaly_score_100</h3>
            <p>Overall behavior anomaly score (same scale as ensemble score).</p>
          </div>
          <div className="card">
            <span className="tag">Behavioral AI</span>
            <h3>behavioral_anomaly_level</h3>
            <p>High/medium/low rating derived from behavioral_anomaly_score_100.</p>
          </div>
          <div className="card">
            <span className="tag">Rollup</span>
            <h3>overall_score_100</h3>
            <p>Worst-case score: max of bot + behavioral scores.</p>
          </div>
          <div className="card">
            <span className="tag">Rollup</span>
            <h3>overall_score</h3>
            <p>Normalized overall_score_100 as a 0-1 float.</p>
          </div>
          <div className="card">
            <span className="tag">Rollup</span>
            <h3>anomaly_level</h3>
            <p>Low/medium/high label from overall_score_100 thresholds.</p>
          </div>
        </div>
        <div className="stat-row">
          <div className="stat-card">
            <span>Low</span>
            <strong>0-39</strong>
          </div>
          <div className="stat-card">
            <span>Medium</span>
            <strong>40-69</strong>
          </div>
          <div className="stat-card">
            <span>High</span>
            <strong>70-100</strong>
          </div>
          <div className="stat-card">
            <span>Ensemble weights</span>
            <strong>Keyboard 0.55 / Mouse 0.45</strong>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Distances + Confidence</span>
            <h2>How the behavior scores are built.</h2>
            <p>
              Distances compare the current vector to the user profile and nearest
              cluster. Confidence reflects how many distances are available.
            </p>
          </div>
        </div>
        <div className="card-grid">
          <div className="card">
            <h3>keyboard_profile_distance</h3>
            <p>Cosine distance to the user global keyboard profile vector.</p>
          </div>
          <div className="card">
            <h3>keyboard_cluster_distance</h3>
            <p>Cosine distance to the nearest active keyboard cluster centroid.</p>
          </div>
          <div className="card">
            <h3>mouse_profile_distance</h3>
            <p>Cosine distance to the user global mouse profile vector.</p>
          </div>
          <div className="card">
            <h3>mouse_cluster_distance</h3>
            <p>Cosine distance to the nearest active mouse cluster centroid.</p>
          </div>
          <div className="card">
            <h3>keyboard_behavior_confidence</h3>
            <p>1.0 when both distances exist, 0.7 for one, 0.2 for none.</p>
          </div>
          <div className="card">
            <h3>mouse_behavior_confidence</h3>
            <p>Confidence for mouse behavior score using the same rules.</p>
          </div>
          <div className="card">
            <h3>ensemble_confidence</h3>
            <p>1.0 for keyboard + mouse, 0.7 if one, 0.2 if none.</p>
          </div>
          <div className="card">
            <h3>keyboard_neighbors / mouse_neighbors</h3>
            <p>Nearest vectors (k=5) from Qdrant when enabled.</p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Deep AI Payload</span>
            <h2>What each Deep AI field means.</h2>
          </div>
        </div>
        <div className="section-split">
          <div className="card">
            <h3>deep_ai (top-level)</h3>
            <dl className="definition-list">
              <dt>status</dt>
              <dd>learning until session 5 is complete, clean afterwards.</dd>
              <dt>learning</dt>
              <dd>Boolean flag mirroring the status cutover.</dd>
              <dt>sessions_required</dt>
              <dd>Training threshold (default 5).</dd>
              <dt>sessions_seen</dt>
              <dd>Current session count for the user.</dd>
              <dt>sessions_remaining</dt>
              <dd>Max(0, required - seen).</dd>
            </dl>
          </div>
          <div className="card">
            <h3>deep_ai.keyboard / deep_ai.mouse</h3>
            <dl className="definition-list">
              <dt>status</dt>
              <dd>ok, learning, skipped, or insufficient_data.</dd>
              <dt>vector_dim</dt>
              <dd>Embedding dimension (256).</dd>
              <dt>model_version</dt>
              <dd>Vectorization model version.</dd>
              <dt>feature_version</dt>
              <dd>Feature schema version.</dd>
              <dt>vector_id</dt>
              <dd>Stored vector record id (null if not saved).</dd>
              <dt>sample_count</dt>
              <dd>Number of events used for the vector.</dd>
              <dt>quality.score</dt>
              <dd>0-1 quality score based on events + penalties.</dd>
              <dt>quality.vector_norm</dt>
              <dd>L2 norm of the raw (pre-normalized) vector.</dd>
              <dt>components.gated</dt>
              <dd>True when vectorization is skipped or blocked.</dd>
            </dl>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Feature Dictionary</span>
            <h2>Explain every keyboard feature in the vector.</h2>
            <p>
              Feature names follow consistent prefixes + suffixes. Use the legend
              below to decode every field in deep_ai.keyboard.features.
            </p>
          </div>
        </div>
        <div className="card-grid">
          <div className="card">
            <h3>Timing families (prefix)</h3>
            <ul className="card-list">
              <li><strong>dwell_*</strong>: keydown to keyup duration.</li>
              <li><strong>flight_*</strong>: keyup to next keydown gap.</li>
              <li><strong>interkey_*</strong>: keydown to next keydown gap.</li>
              <li><strong>keyup_*</strong>: keyup to next keyup gap.</li>
            </ul>
          </div>
          <div className="card">
            <h3>Statistical suffixes</h3>
            <ul className="card-list">
              <li><strong>mean/median/std</strong>: central tendency + spread.</li>
              <li><strong>cv</strong>: coefficient of variation (std / mean).</li>
              <li><strong>p10/p25/p75/p90</strong>: percentile cutoffs.</li>
              <li><strong>min/max/iqr/mad</strong>: range + robust spread.</li>
              <li><strong>skew/kurtosis</strong>: shape + tail weight.</li>
              <li><strong>trimmed_mean_10</strong>: mean with 10% tails removed.</li>
              <li><strong>winsor_mean_10</strong>: mean with 10% winsorization.</li>
              <li><strong>entropy/gini</strong>: distribution diversity/inequality.</li>
              <li><strong>burstiness</strong>: burstiness coefficient.</li>
              <li><strong>trend_slope/trend_r2</strong>: linear drift over time.</li>
              <li><strong>autocorr_lag1/2</strong>: short-term dependence.</li>
              <li><strong>rmssd</strong>: successive-diff variability.</li>
            </ul>
          </div>
          <div className="card">
            <h3>Zones + key classes</h3>
            <ul className="card-list">
              <li><strong>zone_XX_freq</strong>: zone hit ratio.</li>
              <li><strong>zone_XX_dwell_*</strong>: dwell stats per zone.</li>
              <li><strong>zone_XX_flight_*</strong>: flight stats per zone.</li>
              <li><strong>zone_max_freq</strong>: busiest zone ratio.</li>
              <li><strong>zone_entropy</strong>: spread across zones.</li>
              <li><strong>zone_transition_entropy</strong>: zone-switch diversity.</li>
              <li><strong>keyclass_*_freq</strong>: alpha/number/symbol/etc.</li>
              <li><strong>key_class_entropy</strong>: diversity of key classes.</li>
              <li><strong>zone_left/right/unknown_ratio</strong>: hand balance.</li>
            </ul>
          </div>
          <div className="card">
            <h3>Counts + duration</h3>
            <ul className="card-list">
              <li><strong>event_count</strong>: raw key events.</li>
              <li><strong>duration_ms</strong>: session window length.</li>
              <li><strong>dwell/flight/interkey/keyup_count</strong>: sample sizes.</li>
              <li><strong>sample_count</strong>: vectorization sample size.</li>
            </ul>
          </div>
          <div className="card">
            <h3>Corrections + anomalies</h3>
            <ul className="card-list">
              <li><strong>correction_rate/cv</strong>: correction frequency/variance.</li>
              <li><strong>backspace_rate/delete_rate</strong>: error editing rate.</li>
              <li><strong>missing_keyup_ratio</strong>: missing keyup events.</li>
              <li><strong>overlap_ratio</strong>: overlapping key presses.</li>
              <li><strong>negative_dwell_ratio</strong>: invalid dwell timing.</li>
              <li><strong>min_dwell_ratio</strong>: near-zero dwell share.</li>
              <li><strong>quantized_ratio_*</strong>: timing grid snapping.</li>
              <li><strong>pause_count/rate_500ms</strong>: micro-pause density.</li>
              <li><strong>overlong_hold_ratio</strong>: long key holds.</li>
              <li><strong>repeat_rate</strong>: repeated key frequency.</li>
              <li><strong>untrusted_rate</strong>: untrusted events.</li>
              <li><strong>same_finger_delta</strong>: same-finger penalty index.</li>
              <li><strong>alternation_rate</strong>: hand alternation rate.</li>
              <li><strong>digraph_repeat_max</strong>: max repeated digraphs.</li>
              <li><strong>interkey_jitter_ratio</strong>: jitter relative to RMSSD.</li>
              <li><strong>dwell/flight/interkey ratios</strong>: timing proportions.</li>
            </ul>
          </div>
          <div className="card">
            <h3>Pressure + source</h3>
            <ul className="card-list">
              <li><strong>avg_pressure/pressure_std/cv</strong>: key pressure stats.</li>
              <li><strong>source_std/pad/virtual/touch_ratio</strong>: input source mix.</li>
            </ul>
          </div>
          <div className="card">
            <h3>Quality gates</h3>
            <ul className="card-list">
              <li><strong>quality.score</strong>: event count vs min events.</li>
              <li><strong>missing_keyup_ratio &gt; 0.2</strong>: quality penalty.</li>
              <li><strong>composed_rate &gt; 0.4</strong>: quality penalty.</li>
              <li><strong>components.gated</strong>: vector skipped/blocked.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Payload Map</span>
            <h2>Everything else in the SDK decision payload.</h2>
            <p>Use this map when you read the full sample output below.</p>
          </div>
        </div>
        <div className="card-grid">
          <div className="card">
            <span className="tag">bot_checks</span>
            <h3>Rule-based bot signals</h3>
            <p>Keyboard, mouse, and device rules with triggered flags and scores.</p>
          </div>
          <div className="card">
            <span className="tag">historical_checks</span>
            <h3>Trust + history</h3>
            <p>Known device/IP history, stability, and trust score with rule flags.</p>
          </div>
          <div className="card">
            <span className="tag">deep_ai</span>
            <h3>Vectors + features</h3>
            <p>Keyboard/mouse embeddings, feature vectors, and quality metadata.</p>
          </div>
          <div className="card">
            <span className="tag">ai_scores</span>
            <h3>Behavior scores</h3>
            <p>Profile/cluster distances, behavior scores, and anomaly level.</p>
          </div>
          <div className="card">
            <span className="tag">vector_store</span>
            <h3>Qdrant status</h3>
            <p>Vector store status (disabled, deferred, or ready).</p>
          </div>
          <div className="card">
            <span className="tag">policy_checks</span>
            <h3>Policy enforcement</h3>
            <p>Customer-specific policy evaluations (empty if none).</p>
          </div>
        </div>
      </section>

      <section className="section notice">
        <h2>Need the raw vectors?</h2>
        <p>
          The backend stores every vector in SQL and upserts into Qdrant for fast search.
        </p>
        <div className="hero-actions">
          <Link className="btn primary" href="/sdk-data/features">
            View Feature Matrix
          </Link>
          <Link className="btn ghost" href="/sdk-data/behavioral">
            Behavioral Overview
          </Link>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Sample Output</span>
            <h2>Full payload after training (session 6).</h2>
            <p>
              This is a full SDK decision payload containing bot checks, historical
              trust, deep AI vectors, and AI scores. Use the glossary above to decode
              each field.
            </p>
          </div>
        </div>
        <div className="json-wrap json-has-head">
          <div className="json-head">
            <span>Full JSON payload</span>
            <div className="json-actions">
              <CopyButton text={trainedSampleOutput} />
            </div>
          </div>
          <pre className="json-block json-block-full">{trainedSampleOutput}</pre>
        </div>
      </section>
    </div>
  );
}
