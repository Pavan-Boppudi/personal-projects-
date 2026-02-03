# Live Console Payload Streaming (Demo)

## Goal
Make the SDK demo console stream payloads live (even without a working backend)
and keep the payload panels from expanding the entire page.

## What Changed

### SDK (kbio-web-sdk)
- Added `emitAttemptedEvents` to `KBioConfig`. When enabled, the SDK emits
  `device/location/network/keyboard/mouse/telemetry` events as soon as payloads
  are built, even if the POST fails.
- Transmission keyboard threshold now treats the minimum as inclusive by
  changing the check from `<=` to `<`.

File:
- `sdk-js/src/index.ts`

### Demo App (Next.js)
- Enabled `emitAttemptedEvents` for local usage so the live console still updates
  when the backend is not reachable.
- Added support for `NEXT_PUBLIC_KBIO_ORG_ID` and `NEXT_PUBLIC_KBIO_WORKSPACE_ID`
  (numeric). For local API usage, default to `1` when the values are not set.
- Set `minKeyboardEventsForPulse` to `0` to allow immediate telemetry emission.

File:
- `demo-nextjs/app/lib/kbio.ts`

### UI (Payload Panels)
- Limited payload panel height and added inner scrolling to prevent the whole
  page from scrolling when JSON grows.

File:
- `demo-nextjs/app/globals.css`

## Behavior Summary
- Live payloads appear in the demo console immediately after events are built.
- The UI shows streaming updates even if requests fail due to local backend
  outages.
- Payload JSON panels are capped in height with scroll.

## Configuration
Optional environment variables for the demo:
- `NEXT_PUBLIC_KBIO_ORG_ID`
- `NEXT_PUBLIC_KBIO_WORKSPACE_ID`

## Verification
1. Run the demo: `cd demo-nextjs && npm run dev`
2. Visit: `https://kp-bio-demo.kreesalis.com/sdk-data/demo`
3. Type in the sandbox or click "Send test event" and confirm payloads update.
