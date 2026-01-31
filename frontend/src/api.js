/**
 * Safe parse of fetch response. Avoids "Unexpected end of JSON input" when
 * body is empty or non-JSON (e.g. server error, zip stream).
 */
export async function parseJsonResponse(res) {
  const text = await res.text();
  if (!text || !text.trim()) {
    const msg = res.ok ? 'Empty response from server' : `Request failed (${res.status})`;
    throw new Error(msg);
  }
  try {
    return JSON.parse(text);
  } catch (_) {
    throw new Error(res.ok ? 'Invalid JSON from server' : (text.slice(0, 200) || `Request failed (${res.status})`));
  }
}
