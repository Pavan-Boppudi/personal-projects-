export type RuleDetail = {
  id: string;
  name: string;
  detail: string;
};

export const KEYBOARD_RULES: RuleDetail[] = [
  {
    id: "KBOT-01",
    name: "Low Dwell CV",
    detail: "Key hold times are nearly identical across the session, indicating scripted down/up timing."
  },
  {
    id: "KBOT-02",
    name: "High Dwell CV",
    detail: "Hold time variance is unusually high, consistent with injected noise or unstable automation."
  },
  {
    id: "KBOT-03",
    name: "Low Flight CV",
    detail: "Inter-key flight times are overly consistent, indicating fixed pacing between keystrokes."
  },
  {
    id: "KBOT-04",
    name: "High Flight CV",
    detail: "Flight time variability is extreme for a single user session, typical of bot jitter."
  },
  {
    id: "KBOT-05",
    name: "Low Dwell Entropy",
    detail: "Dwell and flight timings cluster into a narrow band with low entropy."
  },
  {
    id: "KBOT-06",
    name: "High Dwell Entropy",
    detail: "Dwell/flight entropy is too high with no stable rhythm, suggesting synthetic randomness."
  },
  {
    id: "KBOT-07",
    name: "FFT Periodicity",
    detail: "Inter-key intervals show a dominant periodic frequency (FFT peak), a hallmark of scripts."
  },
  {
    id: "KBOT-08",
    name: "Repeated Digraph Timing",
    detail: "Common key pairs repeat with near-identical timing signatures beyond human consistency."
  },
  {
    id: "KBOT-09",
    name: "Fixed Cadence",
    detail: "Segmented windows have near-zero CV, suggesting a metronomic typing cadence."
  },
  {
    id: "KBOT-10",
    name: "Same-Finger Penalty Missing",
    detail: "Expected slowdowns on same-finger transitions are missing, implying non-biomechanical timing."
  },
  {
    id: "KBOT-11",
    name: "Alternation Extreme",
    detail: "Left/right hand alternation is too low or too high relative to human norms."
  },
  {
    id: "KBOT-12",
    name: "Zone Imbalance",
    detail: "Keystrokes are overly concentrated in a single keyboard zone."
  },
  {
    id: "KBOT-13",
    name: "Zero Corrections",
    detail: "Backspace/delete usage is near zero despite sufficient input length."
  },
  {
    id: "KBOT-14",
    name: "Perfect Correction Cadence",
    detail: "Corrections occur at fixed intervals or bursts with low variance."
  },
  {
    id: "KBOT-15",
    name: "Untrusted Event Rate",
    detail: "A large fraction of events are untrusted (`isTrusted=false`)."
  },
  {
    id: "KBOT-16",
    name: "Repeat Rate Anomaly",
    detail: "Key repeat flags appear at anomalous rates given overall cadence."
  },
  {
    id: "KBOT-17",
    name: "Clock Drift Inconsistency",
    detail: "Drift between `event.timeStamp`, `performance.now`, and `Date.now` is unstable."
  },
  {
    id: "KBOT-18",
    name: "Missing Keyup Ratio",
    detail: "Keyup events are missing above threshold, common in synthetic keydown streams."
  },
  {
    id: "KBOT-19",
    name: "No Micro-Pauses",
    detail: "Natural micro-pauses are rare, indicating continuous automation."
  },
  {
    id: "KBOT-20",
    name: "Session Consistency Extreme",
    detail: "Consistency across segments is too rigid or too erratic for human typing."
  },
  {
    id: "KBOT-21",
    name: "Inter-key Jitter Low",
    detail: "Inter-key RMSSD/mean ratio is below the minimum threshold."
  },
  {
    id: "KBOT-22",
    name: "Inter-key Jitter High",
    detail: "Inter-key RMSSD/mean ratio is above the maximum threshold."
  },
  {
    id: "KBOT-23",
    name: "Overlong Holds",
    detail: "Excessive dwell durations pile up near the max cap."
  }
];

export const MOUSE_RULES: RuleDetail[] = [
  {
    id: "MBOT-01",
    name: "Overly Smooth Motion",
    detail: "Jerk CV and curvature variance are too low, indicating scripted easing."
  },
  {
    id: "MBOT-02",
    name: "Overly Jittery Motion",
    detail: "Excessive jerk with low path efficiency signals noisy automation."
  },
  {
    id: "MBOT-03",
    name: "Missing Micro-Corrections",
    detail: "Micro-movement rate is below threshold despite long sessions."
  },
  {
    id: "MBOT-04",
    name: "Straight-Line Dominance",
    detail: "Most gestures are near-perfect straight lines, lacking natural curvature."
  },
  {
    id: "MBOT-05",
    name: "Cornering Repetition",
    detail: "Turn angles repeat at a high ratio, indicating templated paths."
  },
  {
    id: "MBOT-06",
    name: "Teleporting Jumps",
    detail: "Large displacement occurs in too little time or max speed exceeds limits."
  },
  {
    id: "MBOT-07",
    name: "Uniform Intervals",
    detail: "Inter-gesture intervals have very low CV, consistent with scheduled events."
  },
  {
    id: "MBOT-08",
    name: "Fixed Click Cadence",
    detail: "Click-to-click intervals remain nearly constant across the session."
  },
  {
    id: "MBOT-09",
    name: "Fixed Double-Click Cadence",
    detail: "Double-click gaps show extremely low standard deviation."
  },
  {
    id: "MBOT-10",
    name: "Scroll Step Regularity",
    detail: "Scroll deltas repeat the same magnitude, indicating scripted scroll steps."
  },
  {
    id: "MBOT-11",
    name: "Scroll Cadence Regularity",
    detail: "Scroll interval CV is too low, suggesting fixed timing between scrolls."
  },
  {
    id: "MBOT-12",
    name: "Identical Swipe Lengths",
    detail: "Swipe displacement CV is below threshold across gestures."
  },
  {
    id: "MBOT-13",
    name: "Pinch Symmetry",
    detail: "Pinch scale and velocity symmetry is too perfect when touch data is available."
  },
  {
    id: "MBOT-14",
    name: "Pressure Flatline",
    detail: "Touch pressure variance is near zero when pressure is supported."
  },
  {
    id: "MBOT-15",
    name: "Untrusted Events",
    detail: "Untrusted event rate exceeds the configured maximum."
  },
  {
    id: "MBOT-16",
    name: "Sampling Too High",
    detail: "Gesture sampling rate exceeds plausible device limits."
  },
  {
    id: "MBOT-17",
    name: "Periodic Sampling",
    detail: "Inter-event intervals align to a tight period across the session."
  },
  {
    id: "MBOT-18",
    name: "Input Source Mismatch",
    detail: "Touch-only on desktop or mouse-only on mobile based on inferred profile."
  },
  {
    id: "MBOT-19",
    name: "Click-Only Dominance",
    detail: "Most gestures are clicks with negligible motion."
  },
  {
    id: "MBOT-20",
    name: "Gesture Template Reuse",
    detail: "Repeated identical gesture vectors exceed the reuse threshold."
  },
  {
    id: "MBOT-21",
    name: "Uniform Velocity",
    detail: "Average velocity CV is too low across gestures (constant speed)."
  },
  {
    id: "MBOT-22",
    name: "Flat Peak/Average Velocity Ratio",
    detail: "Peak velocity stays too close to average velocity across gestures."
  },
  {
    id: "MBOT-23",
    name: "Duration Quantization",
    detail: "Gesture durations collapse into a single timing bin (frame-locked)."
  },
  {
    id: "MBOT-24",
    name: "Path Length Quantization",
    detail: "Path lengths repeat within a small set of bins."
  },
  {
    id: "MBOT-25",
    name: "Overshoot Missing",
    detail: "Long gestures rarely overshoot or correct, unlike human movement."
  },
  {
    id: "MBOT-26",
    name: "Gesture Rate Too High",
    detail: "Gestures per second exceed expected human throughput."
  }
];

export const DEVICE_NETWORK_RULES: RuleDetail[] = [
  {
    id: "BOT-01",
    name: "WebDriver Flag",
    detail: "navigator.webdriver is true, indicating automation control."
  },
  {
    id: "BOT-02",
    name: "Software Renderer",
    detail: "WebGL renderer matches known software/virtual renderers."
  },
  {
    id: "BOT-03",
    name: "UA vs UA-CH Mismatch",
    detail: "UA OS family conflicts with UA-CH platform family."
  },
  {
    id: "BOT-04",
    name: "Missing Probes Combo",
    detail: "WebGL/audio/canvas probes are missing beyond the allowed count."
  },
  {
    id: "BOT-05",
    name: "Untrusted Event Rate",
    detail: "Untrusted input event rate exceeds the maximum threshold."
  },
  {
    id: "BOT-06",
    name: "Plugin/MT Low Count",
    detail: "Desktop UA reports zero plugins and mime types."
  },
  {
    id: "BOT-07",
    name: "Cloud ASN",
    detail: "ASN is in a known hosting or datacenter provider list."
  },
  {
    id: "BOT-08",
    name: "IP Geo vs TZ Mismatch",
    detail: "Timezone offset conflicts with IP geolocation."
  },
  {
    id: "BOT-09",
    name: "Device Churn per IP",
    detail: "Too many device IDs seen from a single IP in a short window."
  },
  {
    id: "BOT-10",
    name: "Account Churn per IP",
    detail: "Too many accounts seen from a single IP in a short window."
  },
  {
    id: "BOT-11",
    name: "Low-Entropy Device Reuse",
    detail: "Identical device hashes appear across multiple accounts."
  },
  {
    id: "BOT-12",
    name: "RTT Mismatch",
    detail: "Endpoint RTT conflicts with connection RTT beyond tolerance."
  },
  {
    id: "BOT-13",
    name: "Low-Latency Stability",
    detail: "Latency is persistently low with unusually low variance."
  },
  {
    id: "BOT-14",
    name: "IP/ASN Change In-Session",
    detail: "Multiple IPs or ASNs appear within a single session."
  },
  {
    id: "BOT-15",
    name: "Device Drift High",
    detail: "Device vector drift exceeds the high-risk threshold."
  },
  {
    id: "BOT-16",
    name: "Device Drift Medium",
    detail: "Device drift exceeds the medium threshold across consecutive sessions."
  },
  {
    id: "BOT-17",
    name: "Screen/Viewport Impossible",
    detail: "Viewport exceeds screen bounds beyond the allowed ratio."
  },
  {
    id: "BOT-18",
    name: "Mobile UA + No Touch",
    detail: "Mobile UA reports no touch capability."
  },
  {
    id: "BOT-19",
    name: "Desktop UA + Touch-Only Inputs",
    detail: "Desktop UA receives touch-only input events."
  },
  {
    id: "BOT-20",
    name: "Network Profile Clone",
    detail: "Identical network fingerprint repeats across unrelated accounts."
  }
];

export const TRUST_RULES: RuleDetail[] = [
  {
    id: "TRUST-01",
    name: "Known Device",
    detail: "Device ID appears in history with sufficient session count."
  },
  {
    id: "TRUST-02",
    name: "Known IP",
    detail: "IP appears in history within the configured TTL window."
  },
  {
    id: "TRUST-03",
    name: "Known ASN",
    detail: "ASN is in the trusted network history."
  },
  {
    id: "TRUST-04",
    name: "Known Location",
    detail: "Geo is within the trusted centroid radius."
  },
  {
    id: "TRUST-05",
    name: "Known Device + IP Pair",
    detail: "Device and IP pair was observed previously."
  },
  {
    id: "TRUST-06",
    name: "Known Device + ASN Pair",
    detail: "Device and ASN pair was observed previously."
  },
  {
    id: "TRUST-07",
    name: "Stable Timezone",
    detail: "Timezone matches the dominant historical timezone."
  },
  {
    id: "TRUST-08",
    name: "New Device",
    detail: "Device ID is new for the user."
  },
  {
    id: "TRUST-09",
    name: "New IP",
    detail: "IP address is new for the user."
  },
  {
    id: "TRUST-10",
    name: "Geo Leap",
    detail: "Distance jump exceeds the geo-leap threshold in a short window."
  },
  {
    id: "TRUST-11",
    name: "Velocity Check",
    detail: "Implied travel speed exceeds the configured maximum."
  },
  {
    id: "TRUST-12",
    name: "Trusted IP Cap",
    detail: "Trusted IP list exceeded the maximum allowed entries."
  },
  {
    id: "TRUST-13",
    name: "Trusted Device Cap",
    detail: "Trusted device list exceeded the maximum allowed entries."
  },
  {
    id: "TRUST-14",
    name: "Device Drift",
    detail: "Device drift score exceeds the high-risk threshold."
  },
  {
    id: "TRUST-15",
    name: "Known Network Profile",
    detail: "Network fingerprint matches prior history."
  },
  {
    id: "TRUST-16",
    name: "Known Timezone",
    detail: "Timezone appears in history within TTL."
  },
  {
    id: "TRUST-17",
    name: "Timezone Drift",
    detail: "Timezone offset deviates beyond the configured hours."
  },
  {
    id: "TRUST-18",
    name: "Known UA Family",
    detail: "Browser family appears in user history."
  },
  {
    id: "TRUST-19",
    name: "UA Major Version Jump",
    detail: "Browser major version jumps by >2 in 24 hours."
  },
  {
    id: "TRUST-20",
    name: "Login Hour Consistency",
    detail: "Login hour standard deviation is within tolerance."
  },
  {
    id: "TRUST-21",
    name: "Login Hour Outlier",
    detail: "Login hour deviates far from the dominant bucket."
  },
  {
    id: "TRUST-22",
    name: "Known ISP/Carrier",
    detail: "ISP/carrier appears in prior ASN history."
  },
  {
    id: "TRUST-23",
    name: "ASN Switch",
    detail: "ASN changes twice within a 24h window."
  },
  {
    id: "TRUST-24",
    name: "Known Device+TZ Pair",
    detail: "Device and timezone pair was observed before."
  },
  {
    id: "TRUST-25",
    name: "Known Device+UA Pair",
    detail: "Device and UA family pair was observed before."
  }
];
