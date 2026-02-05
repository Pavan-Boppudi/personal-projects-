// API BASE URL configuration
export const API_BASE_URL =
  typeof window !== "undefined"
    ? (process.env.NEXT_PUBLIC_KBIO_API_BASE_URL ||
       (window.location && window.location.origin ? window.location.origin : "http://localhost:8000"))
    : (process.env.NEXT_PUBLIC_KBIO_API_BASE_URL || "http://localhost:8000");

export const API_VOICE_BASE_URL =
  typeof window !== "undefined"
    ? (process.env.NEXT_PUBLIC_KBIO_VOICE_BASE_URL ||
       (window.location && window.location.origin ? window.location.origin : "http://localhost:8001"))
    : (process.env.NEXT_PUBLIC_KBIO_VOICE_BASE_URL || "http://localhost:8001");

export async function getVoicePolicies(org_id: string, workspace_id: string, token: string) {
  const url = `${API_BASE_URL}/api/v2/voice-policies?org_id=${encodeURIComponent(org_id)}&workspace_id=${encodeURIComponent(workspace_id)}`;
  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    }
  });
  if (!response.ok) throw new Error("Failed to fetch policies");
  return response.json();
}

// Add endpoint request functions below as needed
// Example:
// export async function getSomething() {
//   const url = `${API_BASE_URL}/api/something`;
//   const response = await fetch(url);
//   return response.json();
// }
