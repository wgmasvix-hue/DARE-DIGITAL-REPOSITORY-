// DARE same-origin proxy for openAFRICA CKAN search.
// The response preserves CKAN's success/result shape for the frontend.
const BASE = "https://www.open.africa/en_GB/api/action/package_search";
const clean = value => String(value || "").replace(/[<>]/g, "").trim().slice(0, 160);
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=180, stale-while-revalidate=600");
  if (req.method !== "GET") return res.status(405).json({ success: false, error: "Method not allowed" });
  const query = clean(req.query.q);
  if (query.length < 2) return res.status(400).json({ success: false, error: "Enter at least two characters." });
  const params = new URLSearchParams({ q: query, rows: "12", start: "0" });
  try {
    const response = await fetch(BASE + "?" + params.toString(), {
      headers: { Accept: "application/json", "User-Agent": "DARE-Digital-Library/1.0 (dataset discovery)" },
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error("openAFRICA returned HTTP " + response.status);
    const payload = await response.json();
    if (payload?.success !== true || !payload?.result || !Array.isArray(payload.result.results)) {
      throw new Error("openAFRICA returned an unexpected catalogue response");
    }
    return res.status(200).json(payload);
  } catch (error) {
    return res.status(502).json({ success: false, error: "Live openAFRICA search is temporarily unavailable.", detail: String(error.message || error) });
  }
}
