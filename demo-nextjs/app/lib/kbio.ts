import { getClient, initialize, type KBioConfig } from "kbio-web-sdk";

type RuntimeEnv = {
  apiBaseUrl?: string;
  orgCode?: string;
  workspaceCode?: string;
  orgId?: string;
  workspaceId?: string;
};

const runtimeEnv: RuntimeEnv | undefined =
  typeof window !== "undefined"
    ? ((window as unknown as { __KBIO_ENV?: RuntimeEnv }).__KBIO_ENV ?? undefined)
    : undefined;

const pickRuntime = (value?: string) => (value && value.trim() ? value : undefined);

export const KBIO_ENV = {
  apiBaseUrl:
    pickRuntime(runtimeEnv?.apiBaseUrl) ||
    process.env.NEXT_PUBLIC_KBIO_API_BASE_URL ||
    "https://kp-bio-demo.kreesalis.com",
  orgCode:
    pickRuntime(runtimeEnv?.orgCode) ||
    process.env.NEXT_PUBLIC_KBIO_ORG_CODE ||
    "11111111-1111-1111-1111-111111111111",
  workspaceCode:
    pickRuntime(runtimeEnv?.workspaceCode) ||
    process.env.NEXT_PUBLIC_KBIO_WORKSPACE_CODE ||
    "22222222-2222-2222-2222-222222222222",
  orgId: pickRuntime(runtimeEnv?.orgId) || process.env.NEXT_PUBLIC_KBIO_ORG_ID,
  workspaceId:
    pickRuntime(runtimeEnv?.workspaceId) || process.env.NEXT_PUBLIC_KBIO_WORKSPACE_ID
};

const isLocalApi =
  KBIO_ENV.apiBaseUrl.includes("localhost") || KBIO_ENV.apiBaseUrl.includes("127.0.0.1");
const debugEnabled = process.env.NEXT_PUBLIC_KBIO_DEBUG === "true" || isLocalApi;

const CONFIG: KBioConfig = {
  apiBaseUrl: KBIO_ENV.apiBaseUrl,
  orgId: KBIO_ENV.orgId,
  orgCode: KBIO_ENV.orgCode,
  workspaceId: KBIO_ENV.workspaceId,
  workspaceCode: KBIO_ENV.workspaceCode,
  debug: debugEnabled,
  emitAttemptedEvents: isLocalApi,
  transmission: {
    enabled: true,
    autoSend: true,
    sendIntervalMs: 10000,
    criticalActions: [
      { name: "login_attempt", selector: "#login-btn", event: "click" },
      { name: "login_attempt", selector: "#login-form", event: "submit" },
      { name: "signup_submit", selector: "#signup-btn", event: "click" },
      { name: "signup_submit", selector: "#signup-form", event: "submit" },
      { name: "transfer_submit", selector: "#transfer-btn", event: "click" },
      { name: "transfer_submit", selector: "#transfer-form", event: "submit" }
    ],
    pageConfigs: [],
    continuousAuthDisabledRoutes: ["/login", "/signup", "/sdk-data/login", "/sdk-data/signup"],
    minKeyboardEventsForPulse: 20,
    minContinuousIntervalMs: 30000,
    requireUserIdentity: true
  },
  usernameSelectors: [
    { selector: 'input[name="username"]', url: "/sdk-data/login" },
    { selector: 'input[name="phoneNumber"]', url: "/sdk-data/login" },
    { selector: 'input[name="username"]', url: "/sdk-data/signup" },
    { selector: 'input[name="phoneNumber"]', url: "/sdk-data/signup" }
  ],
  usernameValueMode: "raw",
  mouseTelemetry: {
    idleThresholdMs: 5000,
    maxDurationMs: 5000,
    minDurationMs: 5000,
    sampleHz: 30
  },
  decisionPolling: {
    enabled: true,
    delayMs: 1000,
    maxAttempts: 3,
    intervalMs: 1000,
    includeVectors: false,
    userIdStorageKey: "kbio_user_id",
    userUuidStorageKey: "kbio_user_uuid"
  },
  collectionDisabledRoutes: []
};

export function getSdk() {
  return getClient() || initialize(CONFIG);
}
