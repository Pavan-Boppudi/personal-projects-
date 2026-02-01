# US-4: Audio Fingerprinting

**Feature**: Device Fingerprinting Data Collection
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

Collect comprehensive audio-based device signals using Web Audio API including full oscillator output samples, frequency domain data (FFT), audio context properties, and processing latency measurements. Audio fingerprinting exploits subtle hardware differences in audio processing.

## Acceptance Criteria

- [ ] Collect 1000 raw audio samples from oscillator
- [ ] Capture FFT frequency domain data
- [ ] Record all audio context properties (sample rate, latency, channel count)
- [ ] Measure audio processing latency
- [ ] Handle Web Audio API unavailability gracefully
- [ ] Complete collection in <80ms
- [ ] Return structured raw data (raw samples, not hash)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Create AudioContext or webkitAudioContext (S)
- [ ] Create oscillator node with specific frequency (S)
- [ ] Create analyzer node for FFT (S)
- [ ] Capture oscillator output (1000 samples) (M)
- [ ] Capture FFT frequency data (S)
- [ ] Extract audio context properties (XS)
- [ ] Measure processing latency (S)
- [ ] Handle Safari's AudioContext restrictions (S)
- [ ] Build audio signal payload (S)

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Happy Path
- **TC-001**: Audio context created successfully
- **TC-002**: Oscillator generates 1000 samples
- **TC-003**: FFT frequency data captured
- **TC-004**: Audio properties extracted (sampleRate, channelCount, baseLatency)
- **TC-005**: Collection completes in <80ms

### Error Cases
- **TC-010**: Web Audio API unavailable
- **TC-011**: AudioContext creation fails
- **TC-012**: Safari blocks AudioContext (requires user interaction)
- **TC-013**: Oscillator start() fails

### Edge Cases
- **TC-020**: Audio in headless browser
- **TC-021**: Multiple audio contexts
- **TC-022**: Audio with different sample rates
- **TC-023**: Audio context suspended state

### Performance Tests
- **TC-030**: Audio collection <80ms
- **TC-031**: Memory usage <5MB
- **TC-032**: No audio playback (silent collection)

### Cross-Platform Tests
- **TC-040**: Chrome Windows (48kHz sample rate)
- **TC-041**: Safari macOS (44.1kHz sample rate)
- **TC-042**: Firefox (different audio stack)
- **TC-043**: Mobile browsers

### Additional Coverage (Audit)

- **TC-EX-001**: US-4: Audio Fingerprinting works in default configuration without errors.
- **TC-EX-002**: US-4: Audio Fingerprinting works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-4: Audio Fingerprinting produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

```javascript
function collectAudioSignals() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;

  const audioContext = new AudioContext();
  const oscillator = audioContext.createOscillator();
  const analyser = audioContext.createAnalyser();
  const scriptProcessor = audioContext.createScriptProcessor(4096, 1, 1);

  oscillator.type = 'triangle';
  oscillator.frequency.value = 10000;
  oscillator.connect(analyser);
  analyser.connect(scriptProcessor);
  scriptProcessor.connect(audioContext.destination);

  const samples = [];
  scriptProcessor.onaudioprocess = (e) => {
    const output = e.inputBuffer.getChannelData(0);
    samples.push(...output);
    if (samples.length >= 1000) {
      oscillator.stop();
    }
  };

  oscillator.start();

  const frequencyData = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(frequencyData);

  return {
    oscillatorOutput: samples.slice(0, 1000),
    frequencyData: Array.from(frequencyData),
    sampleRate: audioContext.sampleRate,
    channelCount: audioContext.destination.maxChannelCount,
    baseLatency: audioContext.baseLatency,
    contextState: audioContext.state
  };
}
```

## Related Stories

- Blocked By: US-1
- Blocks: US-10, US-20 (Audio Noise Floor)
