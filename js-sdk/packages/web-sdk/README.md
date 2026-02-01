# `@kbio/web-sdk`

Browser-first Web SDK with SSR-safe imports.

## Install

```bash
npm install @kbio/web-sdk
```

## Quick start

```ts
import kbio from "@kbio/web-sdk";

kbio.init({
  app_id: "app_123",
  api_key: "sk_live_...",
  endpoint: "https://kbio.example/telemetry",
  privacy: { consent_mode: "required" }
});

kbio.setConsent({ fraudPrevention: true }, "cmp");
await kbio.flush();
```

## Public API

- `init`, `updateConfig`, `destroy`
- `identify`, `clearIdentity`, `getIdentity`
- `setConsent`, `getConsent`, `optIn`, `optOut`, `reset`
- `track`, `setEventAllowlist`
- `flush`
- `getAssessment`, `getRiskScore`
- `health`, `getDiagnostics`
- `on(eventName, cb)`

## Transmission modes (continuous, event, hybrid)

```ts
kbio.init({
  app_id: "app_123",
  api_key: "sk_live_...",
  endpoint: "https://kbio.example/telemetry",
  auto_send: true, // alias for transport.mode !== "manual"
  send_interval: 10000, // alias for transport.send_interval_ms
  critical_actions: [
    { name: "login", selector: "#login", event: "click", url: "/login" },
    { name: "signup", selector: "form#signup", event: "submit", url_pattern: "^/signup" }
  ],
  page_configs: [
    { match: { path_exact: "/login" }, config: { auto_send: false } },
    { match: { path_prefix: "/dashboard" }, config: { auto_send: true, send_interval: 5000 } }
  ]
});
```

Notes:
- `auto_send: false` disables the continuous timer (event-only mode).
- `critical_actions` enables single-event transmissions; omit to run continuous-only.
- `page_configs` supports `path_exact`, `path_prefix`, or `path_regex`.

## Compatibility + capability reporting

```ts
kbio.init({
  app_id: "app_123",
  api_key: "sk_live_...",
  endpoint: "https://kbio.example/telemetry",
  identity: { storage: "localstorage" }, // fallback to memory if blocked
  compatibility: {
    degradation_policy: "collect_standard", // collect_minimal | collect_standard | halt
    include_user_agent: false, // omit full UA string by default
    revalidate_on_pageshow: true
  }
});
```

Notes:
- Every payload includes `capabilities` and optional `missing_signals[]`.
- Safari/WebKit often lacks `navigator.connection`; resource timing may be limited in privacy modes.
- `degradation_policy="halt"` blocks assessments when critical capabilities are missing.

## Non-negotiables (privacy + safety)

- Never send keystroke content, DOM text, or raw input coordinates.
- Capture-time gating: if consent isn’t allowed, collectors do nothing.
- Never crash the host app: all hot-path work is bounded and best-effort.
- Only send to the configured endpoint(s); no third-party calls.

## Keyboard collector options

```ts
kbio.init({
  app_id: "app_123",
  api_key: "sk_live_...",
  endpoint: "https://kbio.example/telemetry",
  privacy: { consent_mode: "required", collection_tier: "standard" },
  collectors: {
    keyboard: {
      max_events: 2000,
      flush_threshold: 200,
      max_pending_keydowns: 500,
      timing: { enabled: true }, // standard/extended only
      field_context: { enabled: true, max_contexts: 200 }, // standard/extended only
      sensors: { enabled: true, max_hz: 15 }, // extended only
      state: { enabled: true, max_snapshots: 200, snapshot_interval_ms: 5000 },
      ime: { enabled: true },
      paste: { enabled: true },
      diagnostics: { perf_marks: false, sample_rate: 50 }
    }
  }
});
```

Notes:
- `privacy.collection_tier="minimal"` disables field context, timing, sensors, and state snapshots.
- Mobile sensors never prompt for permissions; unsupported sensors are skipped with diagnostics.

## Mouse collector options

```ts
kbio.init({
  app_id: "app_123",
  api_key: "sk_live_...",
  endpoint: "https://kbio.example/telemetry",
  privacy: {
    consent_mode: "required",
    collection_tier: "standard",
    // Required for extended pinch/rotate classification:
    extended_mouse_ack: true
  },
  collectors: {
    mouse: {
      enabled: true,
      sample_hz: 30,
      idle_threshold_ms: 500,
      max_duration_ms: 5000,
      max_gestures: 500,
      click_detection: {
        tap_max_duration_ms: 250,
        tap_max_movement_px: 12,
        double_tap_max_gap_ms: 300,
        double_tap_max_distance_px: 24,
        long_press_min_ms: 500,
        swipe_min_distance_px: 80
      },
      batch_aggregates: { enabled: false, max_gestures: 200 }
    }
  }
});
```

Notes:
- Extended multi-touch classification (pinch/rotate) is only enabled when `collection_tier="extended"` **and** `privacy.extended_mouse_ack=true`.
- Mouse payloads never include raw coordinates; only fixed-length tuples and optional aggregates.
