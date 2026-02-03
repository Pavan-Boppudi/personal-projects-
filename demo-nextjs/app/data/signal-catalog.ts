export type SignalItem = {
  name: string;
  description: string;
  stability?: string;
  why?: string;
};

export type SignalGroup = {
  title: string;
  description?: string;
  items: SignalItem[];
};

export type SignalSection = {
  id: string;
  title: string;
  description: string;
  groups: SignalGroup[];
};

export type VectorItem = {
  name: string;
  description: string;
  signals: string;
};

export type VectorSection = {
  id: string;
  title: string;
  description: string;
  items: VectorItem[];
};

export const SIGNAL_SECTIONS: SignalSection[] = [
  {
    id: "device",
    title: "Device fingerprint signals (device_alpha)",
    description:
      "Deterministic device telemetry grouped by software, hardware, probes, and capabilities. These fields power long-lived fingerprinting and integrity checks.",
    groups: [
      {
        title: "Screen + viewport (signals.screen)",
        items: [
          {
            name: "screen.width / screen.height",
            description: "Physical screen size in CSS pixels.",
            stability: "semi-stable",
            why: "Device class and monitor fingerprinting."
          },
          {
            name: "screen.avail_width / screen.avail_height",
            description: "Usable screen bounds after OS UI chrome.",
            stability: "semi-stable",
            why: "Detects dock/taskbar layouts."
          },
          {
            name: "screen.color_depth",
            description: "Screen color depth in bits.",
            stability: "stable",
            why: "GPU and display characteristic."
          },
          {
            name: "screen.pixel_ratio",
            description: "devicePixelRatio for the primary display.",
            stability: "semi-stable",
            why: "DPI and display class hint."
          },
          {
            name: "viewport.width / viewport.height",
            description: "Current viewport size.",
            stability: "volatile",
            why: "Layout and windowing context."
          }
        ]
      },
      {
        title: "Navigator baseline (signals.navigator)",
        items: [
          {
            name: "navigator.user_agent",
            description: "Legacy user agent string.",
            stability: "semi-stable",
            why: "Browser/OS detection (low trust)."
          },
          {
            name: "navigator.language",
            description: "Primary UI language.",
            stability: "semi-stable",
            why: "Locale fingerprinting."
          },
          {
            name: "navigator.languages_count",
            description: "Number of languages reported.",
            stability: "semi-stable",
            why: "Locale entropy."
          },
          {
            name: "navigator.platform",
            description: "Platform family string.",
            stability: "semi-stable",
            why: "OS family hint."
          },
          {
            name: "navigator.hardware_concurrency",
            description: "Logical CPU core count.",
            stability: "semi-stable",
            why: "Device class fingerprint."
          },
          {
            name: "navigator.device_memory_gb",
            description: "Approx RAM in GB (where exposed).",
            stability: "semi-stable",
            why: "Device class fingerprint."
          },
          {
            name: "navigator.max_touch_points",
            description: "Number of supported touch points.",
            stability: "semi-stable",
            why: "Input capability and form factor."
          }
        ]
      },
      {
        title: "Timezone (signals.timezone)",
        items: [
          {
            name: "timezone.iana",
            description: "IANA timezone string.",
            stability: "semi-stable",
            why: "Geo/timezone consistency."
          },
          {
            name: "timezone.offset_minutes",
            description: "Timezone offset from UTC.",
            stability: "semi-stable",
            why: "Geo/timezone consistency."
          }
        ]
      },
      {
        title: "Capabilities (signals.capabilities)",
        items: [
          {
            name: "capabilities.storage.*",
            description: "local_storage, indexed_db, cookies, service_worker and failure reasons.",
            stability: "semi-stable",
            why: "Storage environment integrity."
          },
          {
            name: "capabilities.graphics.*",
            description: "canvas, webgl, webgl2 availability.",
            stability: "semi-stable",
            why: "GPU feature baseline."
          },
          {
            name: "capabilities.audio.web_audio",
            description: "Web Audio API availability.",
            stability: "semi-stable",
            why: "Audio probe eligibility."
          },
          {
            name: "capabilities.input.*",
            description: "pointer, touch, keyboard support.",
            stability: "semi-stable",
            why: "Input modality validation."
          },
          {
            name: "capabilities.performance.*",
            description: "resource_timing and long_tasks support.",
            stability: "semi-stable",
            why: "Perf telemetry eligibility."
          }
        ]
      },
      {
        title: "Software profile (signals.software)",
        items: [
          {
            name: "software.user_agent",
            description: "Legacy UA string (redundant to navigator baseline).",
            stability: "semi-stable",
            why: "Cross-checks UA consistency."
          },
          {
            name: "software.platform",
            description: "Platform family string.",
            stability: "semi-stable",
            why: "OS family hint."
          },
          {
            name: "software.language",
            description: "Primary UI language.",
            stability: "semi-stable",
            why: "Locale fingerprinting."
          },
          {
            name: "software.languages[]",
            description: "Full language list.",
            stability: "semi-stable",
            why: "Locale entropy."
          },
          {
            name: "software.timezone",
            description: "IANA timezone string.",
            stability: "semi-stable",
            why: "Geo/timezone consistency."
          },
          {
            name: "software.locale",
            description: "Intl locale string.",
            stability: "semi-stable",
            why: "Locale fingerprinting."
          },
          {
            name: "software.intl.*",
            description: "calendar, numbering_system, hour_cycle, time_zone_name.",
            stability: "semi-stable",
            why: "Locale and region hints."
          },
          {
            name: "software.do_not_track",
            description: "Browser DNT value when present.",
            stability: "semi-stable",
            why: "Privacy preference hint."
          },
          {
            name: "software.cookie_enabled",
            description: "Cookie support boolean.",
            stability: "stable",
            why: "Capability check."
          },
          {
            name: "software.webdriver",
            description: "Automation hint flag.",
            stability: "semi-stable",
            why: "Bot detection signal."
          },
          {
            name: "software.plugins_length",
            description: "Plugin count (legacy).",
            stability: "semi-stable",
            why: "Legacy fingerprint entropy."
          },
          {
            name: "software.mime_types_length",
            description: "MIME types count (legacy).",
            stability: "semi-stable",
            why: "Legacy fingerprint entropy."
          },
          {
            name: "software.pdf_viewer_enabled",
            description: "Built-in PDF viewer availability.",
            stability: "semi-stable",
            why: "Browser capability hint."
          },
          {
            name: "software.features.*",
            description: "webassembly, shared_array_buffer, cross_origin_isolated.",
            stability: "semi-stable",
            why: "Runtime feature integrity."
          },
          {
            name: "software.user_agent_data.*",
            description: "UA-CH brands, mobile, platform, platformVersion, architecture, model, uaFullVersion, bitness, fullVersionList (if exposed).",
            stability: "semi-stable",
            why: "Higher-entropy UA confirmation."
          }
        ]
      },
      {
        title: "WebGL / GPU (signals.webgl)",
        items: [
          {
            name: "webgl.vendor / webgl.renderer",
            description: "GPU vendor and renderer strings.",
            stability: "semi-stable",
            why: "Strong fingerprinting signal."
          },
          {
            name: "webgl.unmasked_vendor / webgl.unmasked_renderer",
            description: "Debug renderer/vendor when allowed.",
            stability: "semi-stable",
            why: "High-entropy GPU fingerprint."
          },
          {
            name: "webgl.version",
            description: "WebGL version string.",
            stability: "stable",
            why: "Capability detection."
          },
          {
            name: "webgl.shading_language_version",
            description: "GLSL version string.",
            stability: "stable",
            why: "Capability detection."
          },
          {
            name: "webgl.limits.*",
            description: "Texture/renderbuffer limits and GL caps.",
            stability: "semi-stable",
            why: "GPU capability fingerprint."
          }
        ]
      },
      {
        title: "Probe summaries (signals.summaries)",
        items: [
          {
            name: "summaries.canvas_hash",
            description: "Hashed canvas probe output (hash mode).",
            stability: "semi-stable",
            why: "Canvas fingerprinting."
          },
          {
            name: "summaries.webgl_hash",
            description: "Hashed WebGL probe output (hash mode).",
            stability: "semi-stable",
            why: "GPU fingerprinting."
          },
          {
            name: "summaries.audio_hash",
            description: "Hashed audio probe output (hash mode).",
            stability: "semi-stable",
            why: "Audio pipeline fingerprinting."
          }
        ]
      },
      {
        title: "Probe raw payloads (signals.raw)",
        items: [
          {
            name: "raw.canvas",
            description: "Raw canvas stats or sample vector (raw mode).",
            stability: "semi-stable",
            why: "Verification and advanced matching."
          },
          {
            name: "raw.webgl",
            description: "Raw WebGL stats, limits, or sample vector (raw mode).",
            stability: "semi-stable",
            why: "Verification and advanced matching."
          },
          {
            name: "raw.audio",
            description: "Raw audio sample vector (raw mode).",
            stability: "semi-stable",
            why: "Verification and advanced matching."
          }
        ]
      },
      {
        title: "Hardware profile (signals.hardware)",
        items: [
          {
            name: "hardware.cpu.hardware_concurrency",
            description: "Logical CPU core count.",
            stability: "semi-stable",
            why: "Device class fingerprint."
          },
          {
            name: "hardware.memory.device_memory_gb",
            description: "Approx RAM in GB.",
            stability: "semi-stable",
            why: "Device class fingerprint."
          },
          {
            name: "hardware.memory.js_heap_limit.*",
            description: "JS heap size metrics when available.",
            stability: "volatile",
            why: "Runtime environment hint."
          },
          {
            name: "hardware.display.screen.*",
            description: "Screen width, height, color_depth, pixel_depth, pixel_ratio, orientation.",
            stability: "semi-stable",
            why: "Display fingerprinting."
          },
          {
            name: "hardware.display_preferences.*",
            description: "prefers_dark/light, reduced_motion, contrast, forced_colors, color_gamut, hdr_support.",
            stability: "semi-stable",
            why: "Display and accessibility profile."
          }
        ]
      },
      {
        title: "Network + storage + battery (signals.hardware)",
        items: [
          {
            name: "hardware.network.*",
            description: "effective_type, downlink, rtt, save_data (if enabled).",
            stability: "volatile",
            why: "Latency and bandwidth context."
          },
          {
            name: "hardware.storage.*",
            description: "Storage estimate quota and usage (if enabled).",
            stability: "volatile",
            why: "Device class hint."
          },
          {
            name: "hardware.battery.*",
            description: "present, charging, level, level_percent, charging_time, discharging_time.",
            stability: "volatile",
            why: "Power state context."
          }
        ]
      },
      {
        title: "Peripherals + permissions (signals.hardware.peripherals)",
        items: [
          {
            name: "peripherals.bluetooth_api / usb_api / hid_api / serial_api",
            description: "API availability flags.",
            stability: "stable",
            why: "Hardware capability hints."
          },
          {
            name: "peripherals.gamepad_api / gamepads_count",
            description: "Gamepad API presence and connected count.",
            stability: "volatile",
            why: "Peripheral context."
          },
          {
            name: "peripherals.media_devices_count",
            description: "Counts by media device kind (camera/mic/speaker).",
            stability: "semi-stable",
            why: "Peripheral fingerprinting."
          },
          {
            name: "peripherals.media_devices_labels_visible",
            description: "Whether media labels are visible (permission state hint).",
            stability: "permissioned",
            why: "Permission gating insight."
          },
          {
            name: "peripherals.media_devices",
            description: "Optional device ids/labels when probe mode allows.",
            stability: "permissioned",
            why: "High-entropy peripheral fingerprint."
          },
          {
            name: "peripherals.permissions.*",
            description: "camera, microphone, geolocation, notifications state.",
            stability: "semi-stable",
            why: "Permission context."
          }
        ]
      },
      {
        title: "Probe metadata (signals.capture_mode, signals.probe_timings_ms)",
        items: [
          {
            name: "capture_mode",
            description: "raw or hash probe mode.",
            stability: "stable",
            why: "Explains payload granularity."
          },
          {
            name: "probe_timings_ms.*",
            description: "Per-probe runtime timing for canvas/webgl/audio/extended.",
            stability: "volatile",
            why: "Budget and timeout diagnostics."
          }
        ]
      },
      {
        title: "Extended probes (signals.extended)",
        items: [
          {
            name: "extended.media_devices_count",
            description: "Device count from extended collection tier.",
            stability: "semi-stable",
            why: "Additional entropy when enabled."
          },
          {
            name: "extended.cpu_timing_ticks",
            description: "Short CPU timing loop ticks.",
            stability: "volatile",
            why: "Execution environment hint."
          }
        ]
      }
    ]
  },
  {
    id: "keyboard",
    title: "Keyboard biometrics signals (keyboard_alpha)",
    description:
      "Behavioral key telemetry as fixed tuples. No typed content, keycodes, or DOM values are captured.",
    groups: [
      {
        title: "Payload envelope",
        items: [
          {
            name: "telemetry.keyboard.batch_id",
            description: "Unique batch identifier for the buffered keystrokes.",
            stability: "volatile",
            why: "Batch grouping and integrity checks."
          },
          {
            name: "telemetry.keyboard.events",
            description: "Fixed 9-field tuples per keystroke.",
            stability: "volatile",
            why: "Core behavioral signal."
          },
          {
            name: "telemetry.keyboard.timing",
            description: "Optional timing tuples for drift and integrity checks.",
            stability: "volatile",
            why: "Clock drift and instrumentation quality."
          },
          {
            name: "telemetry.keyboard.field_context",
            description: "Optional field-level context snapshots.",
            stability: "volatile",
            why: "Input intent context without content."
          },
          {
            name: "telemetry.keyboard.suppression",
            description: "Suppression counters by reason.",
            stability: "volatile",
            why: "Privacy guardrail audit."
          },
          {
            name: "telemetry.keyboard.integrity",
            description: "Dropped event counters.",
            stability: "volatile",
            why: "Quality and loss detection."
          }
        ]
      },
      {
        title: "Event tuple schema",
        items: [
          {
            name: "zone_id",
            description: "Physical zone bucket id (no key identity).",
            stability: "volatile",
            why: "Hand/zone distribution modeling."
          },
          {
            name: "zone_type",
            description: "Coarse zone class (ALPHA, NUMBER, NAV_EDIT, etc).",
            stability: "volatile",
            why: "Biomechanical modeling."
          },
          {
            name: "key_class",
            description: "Key category (ALPHA, ENTER, BACKSPACE, MODIFIER, etc).",
            stability: "volatile",
            why: "Cadence and correction modeling."
          },
          {
            name: "ts_origin_ms",
            description: "Origin Date.now() for the batch.",
            stability: "volatile",
            why: "Clock drift analysis."
          },
          {
            name: "ts_keydown_ms",
            description: "performance.now() at keydown.",
            stability: "volatile",
            why: "Latency precision."
          },
          {
            name: "ts_keyup_ms",
            description: "performance.now() at keyup (0 if missing).",
            stability: "volatile",
            why: "Dwell time and keyup integrity."
          },
          {
            name: "pressure",
            description: "Normalized key pressure when supported.",
            stability: "volatile",
            why: "Biomechanical variation."
          },
          {
            name: "input_source",
            description: "STD, PAD, VIRTUAL, or TOUCH.",
            stability: "volatile",
            why: "Input modality validation."
          },
          {
            name: "flags",
            description: "Bitmask for repeat, composed, untrusted, modifiers, locks.",
            stability: "volatile",
            why: "Integrity and automation checks."
          }
        ]
      },
      {
        title: "Field context entries",
        items: [
          {
            name: "field_id_hash",
            description: "Hashed field identifier.",
            stability: "semi-stable",
            why: "Cross-field behavioral profiles."
          },
          {
            name: "field_kind",
            description: "Inferred field type (email, password, etc).",
            stability: "volatile",
            why: "Context without raw content."
          },
          {
            name: "autocomplete_present",
            description: "Autocomplete attribute detection.",
            stability: "semi-stable",
            why: "Input context hint."
          },
          {
            name: "masked_input",
            description: "True for password-like inputs.",
            stability: "semi-stable",
            why: "Privacy suppression validation."
          },
          {
            name: "focus_ts_ms / blur_ts_ms",
            description: "Focus window timing for the field.",
            stability: "volatile",
            why: "Form interaction patterns."
          },
          {
            name: "keystroke_count_bucket",
            description: "Bucketed keystroke count.",
            stability: "volatile",
            why: "Interaction volume without exact counts."
          },
          {
            name: "backspace_count_bucket",
            description: "Bucketed backspace count.",
            stability: "volatile",
            why: "Correction behavior."
          },
          {
            name: "paste_detected",
            description: "Paste was detected in the field.",
            stability: "volatile",
            why: "Automation and risk signal."
          }
        ]
      },
      {
        title: "Suppression + integrity",
        items: [
          {
            name: "suppression.consent / redacted / password / route",
            description: "Counters for suppressed events by reason.",
            stability: "volatile",
            why: "Privacy gate transparency."
          },
          {
            name: "integrity.dropped_counts.keyboard",
            description: "Dropped keystroke count when buffers overflow.",
            stability: "volatile",
            why: "Telemetry quality signal."
          }
        ]
      }
    ]
  },
  {
    id: "mouse",
    title: "Mouse and pointer signals (mouse_alpha)",
    description:
      "Gesture-level tuples only. No raw coordinates, selectors, or DOM content are sent.",
    groups: [
      {
        title: "Payload envelope",
        items: [
          {
            name: "telemetry.mouse.batch_id",
            description: "Unique batch identifier for the gesture buffer.",
            stability: "volatile",
            why: "Batch grouping and integrity checks."
          },
          {
            name: "telemetry.mouse.gestures",
            description: "Fixed tuple per gesture (no coordinates).",
            stability: "volatile",
            why: "Core behavioral signal."
          },
          {
            name: "telemetry.mouse.batch_aggregates",
            description: "Aggregate stats across the gesture batch.",
            stability: "volatile",
            why: "Summarized motion context."
          },
          {
            name: "telemetry.mouse.suppression",
            description: "Suppression counters by reason.",
            stability: "volatile",
            why: "Privacy gate transparency."
          },
          {
            name: "telemetry.mouse.integrity",
            description: "Dropped gesture counters.",
            stability: "volatile",
            why: "Telemetry quality signal."
          }
        ]
      },
      {
        title: "Gesture tuple schema",
        items: [
          {
            name: "origin_ts_ms",
            description: "Gesture start timestamp (Date.now).",
            stability: "volatile",
            why: "Inter-gesture timing."
          },
          {
            name: "duration_ms",
            description: "Gesture duration in ms.",
            stability: "volatile",
            why: "Speed and cadence modeling."
          },
          {
            name: "path_length_px",
            description: "Total path length in px.",
            stability: "volatile",
            why: "Movement complexity."
          },
          {
            name: "displacement_px",
            description: "Straight-line displacement in px.",
            stability: "volatile",
            why: "Path efficiency."
          },
          {
            name: "avg_velocity_px_ms",
            description: "Average velocity for the gesture.",
            stability: "volatile",
            why: "Speed profile."
          },
          {
            name: "peak_velocity_px_ms",
            description: "Peak velocity for the gesture.",
            stability: "volatile",
            why: "Speed profile."
          },
          {
            name: "peak_accel_px_ms2",
            description: "Peak acceleration magnitude.",
            stability: "volatile",
            why: "Biomechanical variation."
          },
          {
            name: "jerk_energy",
            description: "High-frequency motion energy.",
            stability: "volatile",
            why: "Smoothness detection."
          },
          {
            name: "curvature_ratio",
            description: "Path curvature vs straightness.",
            stability: "volatile",
            why: "Geometry realism."
          },
          {
            name: "tremor",
            description: "Micro-oscillation energy.",
            stability: "volatile",
            why: "Human micro-movement."
          },
          {
            name: "overshoot",
            description: "Overshoot/undershoot correction metric.",
            stability: "volatile",
            why: "Human correction behavior."
          },
          {
            name: "click_type",
            description: "Click classification for the gesture.",
            stability: "volatile",
            why: "Click cadence rules."
          },
          {
            name: "scroll_delta_px",
            description: "Normalized scroll delta in px.",
            stability: "volatile",
            why: "Scroll cadence rules."
          },
          {
            name: "trusted",
            description: "1 if event.isTrusted, else 0.",
            stability: "volatile",
            why: "Automation integrity."
          }
        ]
      },
      {
        title: "Batch aggregates",
        items: [
          {
            name: "batch_aggregates.gesture_count",
            description: "Total gesture count in the batch.",
            stability: "volatile",
            why: "Activity intensity."
          },
          {
            name: "batch_aggregates.click_count",
            description: "Click gesture count.",
            stability: "volatile",
            why: "Click-heavy behavior detection."
          },
          {
            name: "batch_aggregates.duration_ms_p50 / p90",
            description: "Gesture duration percentiles.",
            stability: "volatile",
            why: "Cadence distribution."
          },
          {
            name: "batch_aggregates.velocity_p50 / p90",
            description: "Velocity percentiles.",
            stability: "volatile",
            why: "Speed distribution."
          },
          {
            name: "batch_aggregates.gestures_per_second",
            description: "Gesture rate over the batch window.",
            stability: "volatile",
            why: "Automation throughput detection."
          }
        ]
      },
      {
        title: "Suppression + integrity",
        items: [
          {
            name: "suppression.consent / redacted / route",
            description: "Counters for suppressed gestures by reason.",
            stability: "volatile",
            why: "Privacy gate transparency."
          },
          {
            name: "integrity.dropped_counts.mouse",
            description: "Dropped gesture count when buffers overflow.",
            stability: "volatile",
            why: "Telemetry quality signal."
          }
        ]
      }
    ]
  },
  {
    id: "network",
    title: "Network signals (network_alpha)",
    description:
      "Connection hints, first-party RTT, and aggregate resource timing. No URLs or identifiers are collected.",
    groups: [
      {
        title: "Connection hints",
        items: [
          {
            name: "connection.type",
            description: "Reported network type (wifi/cellular/ethernet/unknown).",
            stability: "semi-stable",
            why: "Coarse environment hint."
          },
          {
            name: "connection.effective_type",
            description: "Effective type (slow-2g, 2g, 3g, 4g).",
            stability: "semi-stable",
            why: "Latency/bandwidth class."
          },
          {
            name: "connection.rtt_ms",
            description: "Estimated RTT in ms.",
            stability: "volatile",
            why: "Latency context."
          },
          {
            name: "connection.downlink_mbps",
            description: "Estimated downlink in Mbps.",
            stability: "volatile",
            why: "Throughput context."
          },
          {
            name: "connection.downlink_max_mbps",
            description: "Reported max downlink when exposed.",
            stability: "semi-stable",
            why: "Upper bound hint."
          },
          {
            name: "connection.is_cellular",
            description: "Derived cellular boolean.",
            stability: "semi-stable",
            why: "Mobile context."
          },
          {
            name: "connection.is_mobile",
            description: "UA/UA-CH mobile hint.",
            stability: "semi-stable",
            why: "Mobile context."
          },
          {
            name: "connection.save_data",
            description: "Save-Data preference.",
            stability: "semi-stable",
            why: "Data-saver hint."
          },
          {
            name: "online",
            description: "navigator.onLine state.",
            stability: "volatile",
            why: "Offline vs online."
          },
          {
            name: "wifi.ssid / vpn.status / proxy.status",
            description: "Not exposed by browsers (recorded as unavailable).",
            stability: "n/a",
            why: "Explicitly marked unavailable."
          }
        ]
      },
      {
        title: "Endpoint RTT",
        items: [
          {
            name: "endpoint_rtt_ms",
            description: "RTT for SDK API calls (first-party only).",
            stability: "volatile",
            why: "Delivery health + latency check."
          }
        ]
      },
      {
        title: "Resource timing summary",
        items: [
          {
            name: "resource_timing_summary.count",
            description: "Number of sampled resources.",
            stability: "volatile",
            why: "Sample confidence."
          },
          {
            name: "dns_ms_p50 / dns_ms_p90",
            description: "DNS time percentiles.",
            stability: "volatile",
            why: "Network quality."
          },
          {
            name: "connect_ms_p50 / connect_ms_p90",
            description: "Connect time percentiles.",
            stability: "volatile",
            why: "Network quality."
          },
          {
            name: "ttfb_ms_p50 / ttfb_ms_p90",
            description: "TTFB percentiles.",
            stability: "volatile",
            why: "Server + network latency."
          },
          {
            name: "response_ms_p50 / response_ms_p90",
            description: "Response time percentiles.",
            stability: "volatile",
            why: "Throughput context."
          }
        ]
      },
      {
        title: "WebRTC availability",
        items: [
          {
            name: "webrtc.available",
            description: "RTCPeerConnection availability flag.",
            stability: "semi-stable",
            why: "Capability hint."
          }
        ]
      }
    ]
  },
  {
    id: "location",
    title: "Location signals (location_alpha)",
    description:
      "Permissioned geolocation with backend IP enrichment. Use as a supporting signal.",
    groups: [
      {
        title: "location_extracted (browser geolocation)",
        items: [
          {
            name: "location_extracted.status",
            description: "ok, no_permission, unavailable, timeout, error.",
            stability: "volatile",
            why: "Explains location availability."
          },
          {
            name: "location_extracted.detail",
            description: "permission_required, permission_denied, unavailable.",
            stability: "volatile",
            why: "Granular error reason."
          },
          {
            name: "location_extracted.permission_state",
            description: "Permissions API state.",
            stability: "semi-stable",
            why: "Consent state."
          },
          {
            name: "location_extracted.coords.latitude / longitude",
            description: "Geolocation coordinates.",
            stability: "volatile",
            why: "Geo anchor (permissioned)."
          },
          {
            name: "location_extracted.coords.accuracy",
            description: "Accuracy radius in meters.",
            stability: "volatile",
            why: "Confidence of reading."
          },
          {
            name: "location_extracted.coords.altitude / altitude_accuracy",
            description: "Altitude and accuracy when available.",
            stability: "volatile",
            why: "Additional geo signal."
          },
          {
            name: "location_extracted.coords.heading / speed",
            description: "Movement vector when available.",
            stability: "volatile",
            why: "Motion anomalies."
          },
          {
            name: "location_extracted.timestamp",
            description: "Browser-reported timestamp.",
            stability: "volatile",
            why: "Correlation timing."
          }
        ]
      },
      {
        title: "location_ip (server-enriched)",
        items: [
          {
            name: "location_ip.address",
            description: "Client IP observed by backend.",
            stability: "semi-stable",
            why: "Network/ASN fingerprinting."
          },
          {
            name: "location_ip.lookup_status",
            description: "ok, not_configured, missing.",
            stability: "volatile",
            why: "IP geo enrichment health."
          },
          {
            name: "location_ip.geo.*",
            description: "Provider fields (city/region/country/isp/asn).",
            stability: "volatile",
            why: "Geo and ISP context."
          },
          {
            name: "location_ip.source",
            description: "Provenance (server).",
            stability: "stable",
            why: "Source attribution."
          }
        ]
      }
    ]
  },
  {
    id: "identity",
    title: "Identity + privacy gates",
    description:
      "Identity fields that anchor every payload plus consent, tier, and suppression metadata.",
    groups: [
      {
        title: "Identity envelope",
        items: [
          {
            name: "identity.device_id",
            description: "Client device identifier.",
            stability: "stable",
            why: "Primary device anchor."
          },
          {
            name: "identity.session_id",
            description: "Per-tab session identifier.",
            stability: "volatile",
            why: "Session grouping."
          },
          {
            name: "identity.session_pulse",
            description: "Monotonic counter per transmission.",
            stability: "volatile",
            why: "Event ordering."
          },
          {
            name: "identity.user.user_id_hash",
            description: "Hashed user id when provided.",
            stability: "stable",
            why: "User binding without PII."
          },
          {
            name: "identity.user.user_handle_hash",
            description: "Hashed user handle when provided.",
            stability: "stable",
            why: "Alternate user binding."
          }
        ]
      },
      {
        title: "Payload metadata",
        items: [
          {
            name: "schema_version",
            description: "Payload schema identifier.",
            stability: "stable",
            why: "Deterministic parsing."
          },
          {
            name: "payload_id",
            description: "Unique payload UUID.",
            stability: "volatile",
            why: "Deduplication and tracing."
          },
          {
            name: "mode",
            description: "continuous or single_event.",
            stability: "volatile",
            why: "Transmission context."
          },
          {
            name: "action / action_timestamp_ms",
            description: "Critical action name and timestamp when present.",
            stability: "volatile",
            why: "Event attribution."
          },
          {
            name: "payload_timestamp_ms",
            description: "Client-side timestamp for the payload.",
            stability: "volatile",
            why: "Ordering and latency checks."
          }
        ]
      },
      {
        title: "Privacy and suppression",
        items: [
          {
            name: "privacy.consent_state",
            description: "granted or denied.",
            stability: "semi-stable",
            why: "Consent gating."
          },
          {
            name: "privacy.collection_tier",
            description: "minimal, standard, extended.",
            stability: "semi-stable",
            why: "Controls signal breadth."
          },
          {
            name: "keyboard/mouse suppression counters",
            description: "Counts for consent/redacted/password/route suppression.",
            stability: "volatile",
            why: "Privacy auditability."
          },
          {
            name: "missing_signals[].reason",
            description: "TIMEOUT, UNAVAILABLE_OR_BLOCKED, DISABLED_BY_TIER, DISABLED_BY_CONSENT, PERMISSION_REQUIRED, PERMISSION_DENIED, ERROR, BUDGET_EXCEEDED.",
            stability: "volatile",
            why: "Explains absent signals."
          }
        ]
      }
    ]
  }
];

export const DETECTION_VECTOR_SECTIONS: VectorSection[] = [
  {
    id: "keyboard",
    title: "Keyboard detection vectors",
    description:
      "Derived features computed from keyboard tuples and timing arrays. Used to score bot likelihood.",
    items: [
      {
        name: "Dwell time distribution",
        description: "Hold-time mean, CV, entropy, and cap behavior.",
        signals: "events.ts_keydown_ms/ts_keyup_ms"
      },
      {
        name: "Flight time distribution",
        description: "Inter-key timing mean/CV and jitter ratios.",
        signals: "events.ts_keyup_ms -> next ts_keydown_ms"
      },
      {
        name: "Cadence periodicity",
        description: "FFT peak detection for metronomic timing.",
        signals: "inter-key intervals"
      },
      {
        name: "Digraph timing consistency",
        description: "Repeated pair timing stability beyond human variance.",
        signals: "zone_id + timing deltas"
      },
      {
        name: "Zone/hand balance",
        description: "Left/right and zone distribution ratios.",
        signals: "zone_type, zone_id"
      },
      {
        name: "Correction behavior",
        description: "Backspace cadence and correction rate.",
        signals: "key_class + field_context backspace buckets"
      },
      {
        name: "Integrity flags",
        description: "Repeat, untrusted, composed, modifier/lock flags.",
        signals: "events.flags"
      },
      {
        name: "Clock drift",
        description: "Stability between performance.now, event.timeStamp, Date.now.",
        signals: "timing tuples"
      },
      {
        name: "Missing keyups",
        description: "Keyup loss ratio per session.",
        signals: "events.ts_keyup_ms"
      },
      {
        name: "Micro-pause rate",
        description: "Natural pauses between bursts of input.",
        signals: "inter-key intervals"
      }
    ]
  },
  {
    id: "mouse",
    title: "Mouse/gesture detection vectors",
    description:
      "Derived motion features from gesture tuples. Emphasizes smoothness, geometry, and cadence.",
    items: [
      {
        name: "Smoothness profile",
        description: "Jerk energy and curvature variance across gestures.",
        signals: "jerk_energy, curvature_ratio"
      },
      {
        name: "Path efficiency",
        description: "Displacement vs path_length ratios.",
        signals: "displacement_px, path_length_px"
      },
      {
        name: "Velocity profile",
        description: "Average vs peak velocity ratios and CV.",
        signals: "avg_velocity_px_ms, peak_velocity_px_ms"
      },
      {
        name: "Duration quantization",
        description: "Frame-locked gesture duration bins.",
        signals: "duration_ms"
      },
      {
        name: "Path length quantization",
        description: "Repeated path length bins.",
        signals: "path_length_px"
      },
      {
        name: "Overshoot + correction",
        description: "Human correction behavior in long gestures.",
        signals: "overshoot, tremor"
      },
      {
        name: "Gesture rate",
        description: "Gestures per second and burstiness.",
        signals: "batch_aggregates.gestures_per_second"
      },
      {
        name: "Click + scroll cadence",
        description: "Click interval CV and scroll step regularity.",
        signals: "click_type, scroll_delta_px, origin_ts_ms"
      },
      {
        name: "Untrusted event rate",
        description: "Ratio of untrusted pointer events.",
        signals: "trusted"
      }
    ]
  },
  {
    id: "device_network",
    title: "Device + network detection vectors",
    description:
      "Environment integrity features derived from device, network, and location context.",
    items: [
      {
        name: "Automation indicators",
        description: "webdriver flag and software renderer checks.",
        signals: "software.webdriver, webgl.*"
      },
      {
        name: "Probe completeness",
        description: "Missing signals beyond expected thresholds.",
        signals: "missing_signals[]"
      },
      {
        name: "UA integrity",
        description: "UA vs UA-CH platform/brand mismatch.",
        signals: "software.user_agent, software.user_agent_data"
      },
      {
        name: "Device vector drift",
        description: "Fingerprint delta across sessions.",
        signals: "device fingerprint summaries/raw"
      },
      {
        name: "Screen/viewport sanity",
        description: "Impossible viewport-to-screen ratios.",
        signals: "screen.*, hardware.display.screen.*"
      },
      {
        name: "Latency coherence",
        description: "Endpoint RTT vs connection RTT mismatch.",
        signals: "connection.rtt_ms, endpoint_rtt_ms"
      },
      {
        name: "Network profile reuse",
        description: "Repeated network fingerprint across accounts.",
        signals: "network fingerprint_id, connection.*"
      },
      {
        name: "Geo vs timezone mismatch",
        description: "IP geo region conflicts with timezone.",
        signals: "location_ip.geo.*, timezone.*"
      }
    ]
  },
  {
    id: "trust",
    title: "Historical trust vectors",
    description:
      "History-based signals that reduce false positives and detect sudden changes.",
    items: [
      {
        name: "Known device/IP/ASN",
        description: "Presence in short- and long-term history.",
        signals: "device_id, location_ip.address, location_ip.geo.asn"
      },
      {
        name: "Geo stability",
        description: "Stable centroid and velocity checks.",
        signals: "location_extracted.coords, location_ip.geo"
      },
      {
        name: "Timezone stability",
        description: "Consistent timezone across sessions.",
        signals: "timezone.iana, timezone.offset_minutes"
      },
      {
        name: "UA family stability",
        description: "Browser family and major version continuity.",
        signals: "software.user_agent_data, software.user_agent"
      },
      {
        name: "Login hour patterns",
        description: "Time-of-day consistency checks.",
        signals: "payload timestamps"
      }
    ]
  }
];
