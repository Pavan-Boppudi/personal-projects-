import type { ConsentInput, ConsentSnapshot, ConsentState } from "../types";
import type { ResolvedConfig } from "./config";
import { nowIso } from "./time";

export interface PrivacySnapshot {
  consent_state: ConsentState;
  consent_source?: string;
  consent_updated_at?: string;
  collection_tier: ResolvedConfig["privacy"]["collection_tier"];
  respect_privacy_signals: boolean;
  privacy_signals: { dnt: boolean; gpc: boolean };
  suppression: { keyboard_suppressed_events: number; mouse_suppressed_windows: number; redacted_elements_seen: number };
}

export class PrivacyManager {
  private consentState: ConsentState = "unknown";
  private consentSource?: string;
  private consentUpdatedAt?: string;
  private collectionTier: ResolvedConfig["privacy"]["collection_tier"];
  private respectPrivacySignals: boolean;
  private redactionSelectors: string[];
  private routeRedactionPrefixes: string[];
  private urlQueryAllowlist: string[];
  private readonly privacySignals: { dnt: boolean; gpc: boolean };
  private suppression = { keyboard_suppressed_events: 0, mouse_suppressed_windows: 0, redacted_elements_seen: 0 };

  constructor(config: ResolvedConfig) {
    this.collectionTier = config.privacy.collection_tier;
    this.respectPrivacySignals = config.privacy.respect_privacy_signals;
    this.redactionSelectors = config.privacy.redaction_selectors;
    this.routeRedactionPrefixes = config.privacy.route_redaction.path_prefixes;
    this.urlQueryAllowlist = config.privacy.url_query_allowlist;
    this.privacySignals = detectPrivacySignals();

    if (config.privacy.consent_mode === "required") {
      this.consentState = "unknown";
    } else {
      this.consentState = "granted";
      this.consentSource = "implicit";
      this.consentUpdatedAt = nowIso();
    }

    if (this.respectPrivacySignals && (this.privacySignals.dnt || this.privacySignals.gpc)) {
      this.consentState = "denied";
      this.consentSource = "privacy_signal";
      this.consentUpdatedAt = nowIso();
    }
  }

  applyConfig(config: ResolvedConfig): void {
    this.collectionTier = config.privacy.collection_tier;
    this.respectPrivacySignals = config.privacy.respect_privacy_signals;
    this.redactionSelectors = config.privacy.redaction_selectors;
    this.routeRedactionPrefixes = config.privacy.route_redaction.path_prefixes;
    this.urlQueryAllowlist = config.privacy.url_query_allowlist;
  }

  resetForMode(config: ResolvedConfig): void {
    this.collectionTier = config.privacy.collection_tier;
    this.respectPrivacySignals = config.privacy.respect_privacy_signals;
    this.redactionSelectors = config.privacy.redaction_selectors;
    this.routeRedactionPrefixes = config.privacy.route_redaction.path_prefixes;
    this.urlQueryAllowlist = config.privacy.url_query_allowlist;
    this.suppression = { keyboard_suppressed_events: 0, mouse_suppressed_windows: 0, redacted_elements_seen: 0 };

    if (config.privacy.consent_mode === "required") {
      this.consentState = "unknown";
      this.consentSource = undefined;
      this.consentUpdatedAt = undefined;
    } else {
      this.consentState = "granted";
      this.consentSource = "implicit";
      this.consentUpdatedAt = nowIso();
    }

    if (this.respectPrivacySignals && (this.privacySignals.dnt || this.privacySignals.gpc)) {
      this.consentState = "denied";
      this.consentSource = "privacy_signal";
      this.consentUpdatedAt = nowIso();
    }
  }

  getConsentSnapshot(): ConsentSnapshot {
    return { state: this.consentState, updatedAt: this.consentUpdatedAt, source: this.consentSource };
  }

  getPrivacyBlock(): PrivacySnapshot {
    return {
      consent_state: this.consentState,
      consent_source: this.consentSource,
      consent_updated_at: this.consentUpdatedAt,
      collection_tier: this.collectionTier,
      respect_privacy_signals: this.respectPrivacySignals,
      privacy_signals: { ...this.privacySignals },
      suppression: { ...this.suppression }
    };
  }

  setConsent(consent: ConsentInput, source?: string): ConsentState {
    this.consentState = consent.fraudPrevention ? "granted" : "denied";
    this.consentSource = source ?? "api";
    this.consentUpdatedAt = nowIso();
    return this.consentState;
  }

  optIn(source?: string): ConsentState {
    this.consentState = "granted";
    this.consentSource = source ?? "api";
    this.consentUpdatedAt = nowIso();
    return this.consentState;
  }

  optOut(source?: string): ConsentState {
    this.consentState = "denied";
    this.consentSource = source ?? "api";
    this.consentUpdatedAt = nowIso();
    return this.consentState;
  }

  isCollectionAllowed(): boolean {
    return this.consentState === "granted";
  }

  getCollectionTier(): ResolvedConfig["privacy"]["collection_tier"] {
    return this.collectionTier;
  }

  getUrlQueryAllowlist(): string[] {
    return [...this.urlQueryAllowlist];
  }

  getTargetSuppressionReason(target: EventTarget | null): "redacted_route" | "password" | "redacted_element" | null {
    if (typeof window === "undefined") return null;
    if (this.isRouteRedacted()) return "redacted_route";
    if (!(target instanceof Element)) return null;

    // Always suppress password inputs.
    if (target instanceof HTMLInputElement) {
      const type = (target.type || "").toLowerCase();
      if (type === "password") return "password";
      const ac = (target.getAttribute("autocomplete") || "").toLowerCase();
      if (ac === "current-password" || ac === "new-password") return "password";
    }

    for (const sel of this.redactionSelectors) {
      try {
        if (sel && target.closest(sel)) return "redacted_element";
      } catch {
        // ignore invalid selectors
      }
    }

    return null;
  }

  shouldSuppressTarget(target: EventTarget | null, kind: "keyboard" | "mouse"): boolean {
    if (typeof window === "undefined") return false;
    const reason = this.getTargetSuppressionReason(target);
    if (!reason) return false;
    if (reason === "redacted_element") this.incSuppression("redacted_elements_seen", 1);
    this.incSuppression(kind === "keyboard" ? "keyboard_suppressed_events" : "mouse_suppressed_windows", 1);
    return true;
  }

  incSuppression(counter: keyof PrivacySnapshot["suppression"], by = 1): void {
    this.suppression[counter] = Math.max(0, this.suppression[counter] + by);
  }

  private isRouteRedacted(): boolean {
    try {
      if (!this.routeRedactionPrefixes.length) return false;
      const path = window.location?.pathname ?? "";
      for (const p of this.routeRedactionPrefixes) {
        if (p && path.startsWith(p)) return true;
      }
      return false;
    } catch {
      return false;
    }
  }
}

function detectPrivacySignals(): { dnt: boolean; gpc: boolean } {
  if (typeof window === "undefined") return { dnt: false, gpc: false };
  const nav = navigator as any;
  const rawDnt = nav.doNotTrack ?? (window as any).doNotTrack ?? nav.msDoNotTrack;
  const dnt = rawDnt === "1" || rawDnt === 1;
  const gpc = nav.globalPrivacyControl === true;
  return { dnt, gpc };
}
