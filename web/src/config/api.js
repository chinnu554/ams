export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "https://ams.gkce-cse.in"
).replace(/\/+$/, "");

export const apiUrl = (path) =>
  `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;

export const parseJsonSafe = async (res) => {
  const contentType = res.headers.get("content-type") || "";
  const text = await res.text();
  if (!text) return null;
  if (!contentType.includes("application/json")) {
    const trimmed = text.trim();
    if (trimmed.startsWith("<")) {
      throw new Error(`API returned HTTP ${res.status} (HTML response instead of JSON)`);
    }
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`API returned invalid JSON (HTTP ${res.status})`);
  }
};
