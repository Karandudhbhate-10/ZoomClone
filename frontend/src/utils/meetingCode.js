/**
 * Extracts a clean meeting room code from either a raw code ("shh-bzch-ufk")
 * or a pasted invite URL ("http://localhost:3000/shh-bzch-ufk").
 */
export function extractMeetingCode(rawInput = "") {
  const trimmed = rawInput.trim();
  if (!trimmed) return "";

  try {
    if (/^https?:\/\//i.test(trimmed)) {
      const url = new URL(trimmed);
      const segments = url.pathname.split("/").filter(Boolean);
      return segments[segments.length - 1] || "";
    }
  } catch {
    // Fall back to slash-splitting if URL parsing fails
  }

  const withoutQuery = trimmed.split("?")[0].split("#")[0];
  const segments = withoutQuery.split("/").filter(Boolean);
  return segments[segments.length - 1] || "";
}
