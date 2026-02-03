# KBio Web SDK

A lightweight JavaScript SDK to collect web analytics and send events to the KBio backend.

## Install (local dev)

```
cd sdk-js
npm install
npm run build
```

## Usage (module)

```ts
import { initialize } from "kbio-web-sdk";

const sdk = initialize({
  apiBaseUrl: "https://kp-bio-demo.kreesalis.com",
  orgCode: "11111111-1111-1111-1111-111111111111",
  workspaceCode: "22222222-2222-2222-2222-222222222222"
});

sdk.track("cta_clicked", { location: "hero" });

sdk.identify({
  user_id: 42,
  user_uuid: "3a4f6f5e-3fb2-5a83-9b1d-1b1c63a0f7a9"
});
```

## Usage (script tag)

```html
<script src="./dist/index.global.js"></script>
<script>
  KBio.initialize({
    apiBaseUrl: "https://kp-bio-demo.kreesalis.com",
    orgCode: "11111111-1111-1111-1111-111111111111",
    workspaceCode: "22222222-2222-2222-2222-222222222222"
  });
</script>
```

## Configuration

- `apiBaseUrl` (string): Base URL for the KBio backend. Default `https://kp-bio-demo.kreesalis.com`.
- `apiUrl` (string): Full API URL override (e.g. `https://kp-bio-demo.kreesalis.com/v1`).
- `apiV1Prefix` (string): API prefix appended to `apiBaseUrl`. Default `/v1`.
- `orgId` / `workspaceId` (string UUID): Use explicit UUIDs if known.
- `orgCode` / `workspaceCode` (string): Resolve or provision IDs by code.
- `apiKey` (string): Optional API key sent as a header.
- `apiKeyHeader` (string): Header name for API key. Default `Authorization`.
- `apiKeyPrefix` (string): Prefix for API key (e.g. `Bearer`). Default `Bearer`.
- `autoProvision` (boolean): Auto-create org/workspace if missing. Default `true`.
- `autoCapture` (boolean): Enable automatic capture. Default `true`.
- `capturePageViews`, `captureClicks`, `captureErrors`, `capturePerformance` (boolean).
- `flushIntervalMs` (number): Batch flush interval. Default `5000`.
- `maxBatchSize` (number): Max events per flush. Default `25`.
- `debug` (boolean): Verbose logging (request payloads, responses, decision polling). Default `false`.
- `strictConfig` (boolean): Hard-fail if `apiBaseUrl/apiUrl` or org/workspace identifiers are missing. Default `false`.
- `respectDoNotTrack` (boolean): Disable collection when DNT is enabled. Default `true`.
- `storageKey` (string): Local storage + cookie key for device id. Default `kbio_device_id`.
- `sessionStorageKey` (string): Session id key (resets when browser closes). Default `kbio_session_id`.
- `pulseStorageKey` (string): Pulse counter key (increments per event). Default `kbio_pulse_id`.
- `privacy.collectionTier` (string): `minimal`, `standard`, or `extended`. Default `standard`.
- `privacy.consentGranted` (boolean): Gate device telemetry collection. Default `true`.
- `deviceTelemetry.enabled` (boolean): Enable device telemetry collection. Default `true`.
- `deviceTelemetry.captureMode` (string): `raw` or `hash`. Default `raw` (raw pixels are downsampled + quantized).
- `deviceTelemetry.rawPixelMode` (string): `grid`, `hotspots`, or `none`. Default `hotspots` (drops full pixel arrays).
- `deviceTelemetry.peripheralProbeMode` (string): `none`, `counts`, or `ids`. Default `counts` (no labels without permission).
- `deviceTelemetry.permissionMode` (string): `off`, `manual`, or `on_init`. Default `manual` (use `requestPeripheralAccess()`).
- `deviceTelemetry.permissionRequests` (object): Which permissioned APIs to prompt for.
- `deviceTelemetry.includeUserAgentData` (boolean): UA-CH high entropy values when available. Default `true`.
- `deviceTelemetry.includeStorageEstimate` (boolean): Storage quota/usage. Default `true`.
- `deviceTelemetry.includeNetworkInfo` (boolean): Network connection info. Default `true`.
- `deviceTelemetry.includePerformanceMemory` (boolean): JS heap stats (Chrome only). Default `true`.
- `deviceTelemetry.includeDisplayPrefs` (boolean): Color gamut, HDR, reduced motion. Default `true`.
- `deviceTelemetry.includeWebglDetails` (boolean): WebGL limits + unmasked renderer when available. Default `true`.
- `deviceTelemetry.endpointPath` (string): Endpoint path for device telemetry. Default `/device-alpha`.
- `deviceTelemetry.maxPayloadBytes` (number): Max payload bytes (standard default 120KB).
- `deviceTelemetry.standardProbeTimeoutMs` / `deviceTelemetry.extendedProbeTimeoutMs` (number): Probe timeouts.
- `deviceTelemetry.totalBudgetMs` (number): Total time budget for device probes.
- `usernameSelectors` (array): Optional login/signup field selectors to attach to telemetry context. Example:

```ts
usernameSelectors: [
  { selector: 'input[name="username"]', url: "/login" },
  { selector: 'input[name="phoneNumber"]', url: "/login" },
  { selector: 'input[name="username"]', url: "/signup" },
  { selector: 'input[name="phoneNumber"]', url: "/signup" }
]
```

- `usernameValueMode` (string): `none` (default), `hash`, or `raw` to include username input values in telemetry context.
- `transmission.requireUserIdentity` (boolean): When true, suppresses telemetry transmissions (and pulse increments) until a user id/uuid/handle or username selector value is present.
- `transmission.minContinuousIntervalMs` (number): Minimum time between continuous auth transmissions. Default `30000`.
- `decisionPolling.enabled` (boolean): After a pulse is sent, poll the backend for the decision output. Default `false`.
- `decisionPolling.endpointPath` (string): Decision endpoint path. Default `/sdk/decision`.
- `decisionPolling.delayMs` / `decisionPolling.intervalMs` / `decisionPolling.maxAttempts` (number): Polling cadence. Defaults `1000/1000/3`.
- `decisionPolling.userIdStorageKey` (string): LocalStorage key for user id (numeric or string).
- `decisionPolling.userIdProvider` (function): Optional callback to return a user id when polling.
- `decisionPolling.userUuidStorageKey` (string): LocalStorage key for user UUID (preferred when present).
- `decisionPolling.userUuidProvider` (function): Optional callback to return a user UUID when polling.

## Keyboard telemetry (bot detection readiness)

Enable keyboard telemetry to support backend bot detection rules:

```ts
initialize({
  keyboardTelemetry: {
    enabled: true,
    endpointPath: "/keyboard-alpha",
    maxBufferSize: 200,
    flushIntervalMs: 2000,
    captureTiming: true,
    captureFieldContext: true,
    capturePaste: true,
    capturePasswordFields: true
  }
});
```

See `docs/keyboard-telemetry-web-sdk.md` for tuple schema, flags, and bot detection notes.

- `keyboardTelemetry.capturePasswordFields` (boolean): Include password inputs in keyboard telemetry. Default `true`.
