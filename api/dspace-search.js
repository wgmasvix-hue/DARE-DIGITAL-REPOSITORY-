// DARE federated DSpace REST bridge (DSpace 7, 8, 9 and 10).
// Only queries explicitly configured HTTPS endpoints; this is not an open proxy.
function repositories() {
  try {
    const value = JSON.parse(process.env.DARE_DSPACE_REPOSITORIES || "[]");
    if (!Array.isArray(value)) return [];
    return value.filter(r => r && r.enabled !== false &&
      typeof r.id === "string" && typeof r.name === "string" &&
      typeof r.apiBaseUrl === "string" && /^https:\/\//i.test(r.apiBaseUrl));
  } catch { return []; }
}
const clean = value => typeof value === "string" ? value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() : "";
function values(metadata, key) {
  const entries = metadata?.[key];
  return Array.isArray(entries) ? entries.map(x => clean(x?.value)).filter(Boolean) : [];
}
function normalize(hit, repository) {
  const item = hit?._embedded?.indexableObject || hit;
  const metadata = item?.metadata || {};
  const uuid = item?.uuid || item?.id || "";
  const title = clean(item?.name) || values(metadata, "dc.title")[0] || "Untitled repository item";
  const uiBase = typeof repository.uiBaseUrl === "string" && /^https:\/\//i.test(repository.uiBaseUrl)
    ? repository.uiBaseUrl.replace(/\/+$/, "") : "";
  const self = item?._links?.self?.href || "";
  const recordUrl = uiBase && uuid ? uiBase + "/items/" + encodeURIComponent(uuid) :
    (self ? self.replace(/\/server\/api\/.*/, "/") + (uuid ? "items/" + encodeURIComponent(uuid) : "") : "");
  return {
    id: repository.id + ":" + (uuid || encodeURIComponent(title)),
    title,
    description: (values(metadata, "dc.description.abstract")[0] || values(metadata, "dc.description")[0] || "").slice(0, 900),
    authors: values(metadata, "dc.contributor.author").slice(0, 8),
    date: values(metadata, "dc.date.issued")[0] || "",
    doi: values(metadata, "dc.identifier.doi")[0] || "",
    type: values(metadata, "dc.type")[0] || "Repository item",
    rights: values(metadata, "dc.rights")[0] || "Check the original repository record",
    repository: repository.name,
    institution: repository.institution || repository.name,
    country: repository.country || "",
    version: repository.version || "DSpace 7+",
    url: recordUrl || uiBase || repository.homepage || "",
    apiRecord: self || ""
  };
}
async function searchOne(repository, query, size) {
  const base = repository.apiBaseUrl.replace(/\/+$/, "");
  const url = base + "/api/discover/search/objects?dsoType=item&query=" +
    encodeURIComponent(query) + "&size=" + size + "&page=0";
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "DARE-Digital-Library/1.0" },
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error("HTTP " + response.status);
  const payload = await response.json();
  const root = payload?._embedded?.searchResult || payload;
  const objects = root?._embedded?.objects;
  if (!Array.isArray(objects)) throw new Error("Unrecognised DSpace discovery response");
  return objects.map(hit => normalize(hit, repository));
}
export async function searchDspaceRepositories(query, requestedId = "") {
  const normalized = clean(String(query || "")).slice(0, 180);
  if (normalized.length < 2) throw new Error("Enter at least two characters.");
  const configured = repositories();
  const targets = requestedId ? configured.filter(r => r.id === requestedId) : configured;
  if (requestedId && !targets.length) throw new Error("Repository is not registered.");
  if (!targets.length) return { query: normalized, count: 0, results: [], repositories: [],
    message: "No DSpace repositories are configured. Add public DSpace REST endpoints to DARE_DSPACE_REPOSITORIES." };
  const settled = await Promise.allSettled(targets.map(r => searchOne(r, normalized, 10)));
  const results = [];
  const sources = settled.map((result, index) => {
    const repository = targets[index];
    if (result.status === "fulfilled") {
      results.push(...result.value);
      return { id: repository.id, name: repository.name, status: "ok", count: result.value.length };
    }
    return { id: repository.id, name: repository.name, status: "unavailable", count: 0, error: String(result.reason?.message || "Repository unavailable") };
  });
  return { query: normalized, count: results.length, results, repositories: sources,
    generatedAt: new Date().toISOString(),
    notice: "DARE returns repository metadata and links to original records. Access, full text and reuse rights remain controlled by each institution." };
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=120, stale-while-revalidate=300");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const query = clean(String(req.query.q || "")).slice(0, 180);
  if (query.length < 2) return res.status(400).json({ error: "Enter at least two characters." });
  return res.status(200).json(await searchDspaceRepositories(query, clean(String(req.query.repository || ""))));
}
