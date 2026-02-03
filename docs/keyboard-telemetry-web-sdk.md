# Keyboard Behavioral Biometrics (Web SDK)

**Status:** Draft  
**Owner:** KBio Engineering Team  
**Last Updated:** 2026-02-02

This document describes the keyboard telemetry collector implemented in the web SDK. It captures **timing + biomechanics metadata only** (no typed characters, no key codes, no DOM values).

---

## Config

```ts
initialize({
  keyboardTelemetry: {
    enabled: true,
    endpointPath: "/keyboard-alpha",
    maxBufferSize: 200,
    flushIntervalMs: 2000,
    captureTiming: true,
    captureFieldContext: true,
    captureSensors: false,
    capturePaste: true,
    capturePasswordFields: true,
    redactRoutes: ["/payment", "/settings/security"]
  }
});
```

---

## Privacy suppression

Keyboard capture is **suppressed** (no buffering) when:

- consent is not granted,
- `input[type="password"]` when `capturePasswordFields=false`,
- element is inside `.kbio-redact` or `[data-kbio-redact="true"]`,
- current route is in `keyboardTelemetry.redactRoutes`.

Suppression counters are included in the payload.

---

## Payload (keyboard_alpha)

```json
{
  "device_client_id": "dev_...",
  "fingerprint_id": "fp_kb_...",
  "keyboard_alpha_payload": {
    "telemetry": {
      "keyboard": {
        "batch_id": "kb_k_...",
        "events": [
          [11, "NAV_EDIT", "ENTER", 1738367709000, 1234.12, 1235.01, 0.5, "STD", 0]
        ],
        "timing": [[0, 1234.12, 1234.12, 1738367709000]],
        "field_context": [
          {
            "field_id_hash": "habc123",
            "field_kind": "email",
            "autocomplete_present": true,
            "masked_input": false,
            "focus_ts_ms": 1200.1,
            "blur_ts_ms": 1400.8,
            "keystroke_count_bucket": "1-5",
            "backspace_count_bucket": "0",
            "paste_detected": false
          }
        ],
        "suppression": {
          "keyboard_suppressed_events": 2,
          "consent": 0,
          "redacted": 2,
          "password": 0,
          "route": 0
        }
      }
    }
  },
  "org_id": 1,
  "workspace_id": 1
}
```

Notes:
- `events` are fixed 9‑field tuples (no key identity).
- `timing` is optional and stores `[eventIndex, performanceNow, event.timeStamp, Date.now]`.
- `field_context` is omitted in `privacy.collection_tier=minimal`.
- `sensors` are included only when `captureSensors=true` and `collection_tier=extended`.

---

## Event tuple schema

Each `events` entry is a fixed 9-field tuple:

```
[zone_id, zone_type, key_class, ts_origin_ms, ts_keydown_ms, ts_keyup_ms, pressure, input_source, flags]
```

Field notes:
- `zone_id`: integer physical zone bucket (no key identity).
- `zone_type`: coarse zone class (`ALPHA`, `NUMBER`, `SYMBOL_STD`, `NAV_EDIT`, etc).
- `key_class`: coarse key category (`ALPHA`, `ENTER`, `BACKSPACE`, `MODIFIER`, etc).
- `ts_origin_ms`: origin `Date.now()` captured on first keydown for the batch.
- `ts_keydown_ms`: `performance.now()` when keydown fired.
- `ts_keyup_ms`: `performance.now()` when keyup fired (0 if missing).
- `pressure`: 0-1 when supported (else 0/0.5 defaults).
- `input_source`: `STD`, `PAD`, `VIRTUAL`, or `TOUCH` when available.
- `flags`: bitmask for integrity + modifier state.

### Flag bitmask
- `REPEAT = 1 << 0` (key repeat)
- `COMPOSED = 1 << 1` (IME composition)
- `UNTRUSTED = 1 << 2` (synthetic event)
- `MODIFIED = 1 << 3` (shift/ctrl/alt/meta active)
- `CAPS_LOCK = 1 << 4`
- `NUM_LOCK = 1 << 5`
- `SCROLL_LOCK = 1 << 6`

---

## Bot detection readiness

To support keyboard bot detection rules:
- Keep `keyboardTelemetry.enabled = true`.
- Keep `captureTiming = true` to enable clock drift checks (`KBOT-17`).
- Avoid suppressing keyups when possible; missing keyup rates drive integrity rules.
- Preserve `flags` (repeat, untrusted, composed) for integrity and automation rules.
