// DARE Repository Registry
// Configure public DSpace repositories in the Vercel environment variable
// DARE_DSPACE_REPOSITORIES as a JSON array. Never put credentials here.
function loadRepositories() {
  try {
    const raw = process.env.DARE_DSPACE_REPOSITORIES || "[]";
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(r =>
      r && r.enabled !== false &&
      typeof r.id === "string" && /^[a-z0-9][a-z0-9-]{1,48}$/i.test(r.id) &&
      typeof r.name === "string" &&
      typeof r.apiBaseUrl === "string" &&
      /^https:\/\//i.test(r.apiBaseUrl)
    ).map(r => ({
      id: r.id,
      name: r.name,
      apiBaseUrl: r.apiBaseUrl.replace(/\/+$/, ""),
      uiBaseUrl: typeof r.uiBaseUrl === "string" && /^https:\/\//i.test(r.uiBaseUrl) ? r.uiBaseUrl.replace(/\/+$/, "") : "",
      version: r.version || "DSpace 7+",
      country: r.country || "",
      institution: r.institution || r.name,
      protocol: "DSpace REST",
      enabled: true
    }));
  } catch {
    return [];
  }
}
export default function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const repositories = loadRepositories().map(({ apiBaseUrl, ...safe }) => safe);
  return res.status(200).json({
    count: repositories.length,
    repositories,
    configured: repositories.length > 0,
    message: repositories.length ? "Configured repository connectors." : "No external DSpace repositories have been configured yet."
  });
}
