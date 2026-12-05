// DARE federated scholarly discovery API.
// Aggregates metadata only; every record links to its originating platform.
const SOURCES = [
  { id: "openalex", name: "OpenAlex", url: "https://openalex.org", kind: "Global scholarly catalogue" },
  { id: "africarxiv", name: "AfricArXiv", url: "https://africarxiv.org", base: "https://repository.africarxiv.org/server", kind: "African research repository" },
  { id: "zenodo", name: "Zenodo", url: "https://zenodo.org", base: "https://zenodo.org/api/records", kind: "Open research repository" },
  { id: "datacite", name: "DataCite", url: "https://datacite.org", base: "https://api.datacite.org/dois", kind: "Research DOI metadata" },
  { id: "crossref", name: "Crossref", url: "https://www.crossref.org", base: "https://api.crossref.org/works", kind: "Scholarly DOI metadata" }
];
const headers = { Accept: "application/json", "User-Agent": "DARE-Digital-Library/1.1 (metadata discovery; https://library.dare.co.zw)" };
const clean = value => typeof value === "string" ? value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() : "";
async function json(url) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(9000) });
  if (!response.ok) throw new Error("HTTP " + response.status);
  return response.json();
}
function abstractFromIndex(index) {
  if (!index || typeof index !== "object") return "";
  const words = [];
  for (const [word, positions] of Object.entries(index)) {
    for (const position of Array.isArray(positions) ? positions : []) {
      if (Number.isInteger(position) && position >= 0) words[position] = word;
    }
  }
  return words.filter(Boolean).join(" ");
}
function openAlexRecords(payload) {
  return (payload?.results || []).map(work => ({
    title: clean(work.title) || "Untitled scholarly work",
    description: clean(work.abstract || abstractFromIndex(work.abstract_inverted_index)).slice(0, 700),
    authors: (work.authorships || []).slice(0, 5).map(a => a.author?.display_name).filter(Boolean),
    year: work.publication_year || "",
    doi: work.doi || "",
    url: work.primary_location?.landing_page_url || work.doi || work.id || SOURCES[0].url,
    source: SOURCES[0].name,
    sourceUrl: SOURCES[0].url,
    type: work.type || "Scholarly work",
    licence: work.primary_location?.license || (work.open_access?.is_oa ? "Open access; verify item-level terms" : "Not stated"),
    openAccess: Boolean(work.open_access?.is_oa),
    citations: work.cited_by_count || 0
  }));
}
function dspaceRecords(payload) {
  const root = payload?._embedded?.searchResult || payload;
  return (root?._embedded?.objects || []).map(hit => {
    const item = hit?._embedded?.indexableObject || hit;
    const links = item?._links || {};
    const href = links.self?.href;
    const metadata = item?.metadata || {};
    const value = key => (metadata[key] || []).map(x => x.value).filter(Boolean);
    return {
      title: clean(item?.name || value("dc.title")[0]) || "Untitled repository item",
      description: clean(value("dc.description.abstract")[0] || value("dc.description")[0] || "").slice(0, 700),
      authors: value("dc.contributor.author"),
      year: value("dc.date.issued")[0] || "",
      doi: value("dc.identifier.doi")[0] || "",
      url: href ? new URL(href, SOURCES[1].base).href : SOURCES[1].url,
      source: SOURCES[1].name,
      sourceUrl: SOURCES[1].url,
      type: "Repository item",
      licence: value("dc.rights")[0] || "Check source record"
    };
  });
}
function zenodoRecords(payload) {
  return (payload?.hits?.hits || []).map(hit => {
    const m = hit.metadata || {};
    return {
      title: clean(m.title) || "Untitled Zenodo record",
      description: clean(m.description).slice(0, 700),
      authors: (m.creators || []).map(x => x.name).filter(Boolean),
      year: m.publication_date || "",
      doi: m.doi || "",
      url: hit.links?.html || hit.links?.self_html || (m.doi ? "https://doi.org/" + String(m.doi).replace("https://doi.org/", "").replace("http://doi.org/", "") : hit.links?.self || SOURCES[2].url),
      source: SOURCES[2].name,
      sourceUrl: SOURCES[2].url,
      type: m.resource_type?.title || "Research output",
      licence: m.license?.id || "Check source record",
      files: (hit.files || []).slice(0, 6).map(f => ({ name: f.key, url: f.links?.self, size: f.size }))
    };
  });
}
function dataciteRecords(payload) {
  return (payload?.data || []).map(hit => {
    const a = hit.attributes || {};
    return {
      title: clean(a.titles?.[0]?.title) || "Untitled DOI record",
      description: clean(a.descriptions?.[0]?.description).slice(0, 700),
      authors: (a.creators || []).map(x => x.name).filter(Boolean),
      year: a.publicationYear || "",
      doi: a.doi || "",
      url: a.url || "https://doi.org/" + a.doi,
      source: SOURCES[3].name,
      sourceUrl: SOURCES[3].url,
      type: a.types?.resourceTypeGeneral || "Research output",
      licence: (a.rightsList || []).map(x => x.rights).filter(Boolean).join(", ") || "Check source record"
    };
  });
}
function crossrefRecords(payload) {
  return (payload?.message?.items || []).map(item => ({
    title: clean(item.title?.[0]) || "Untitled Crossref record",
    description: clean(item.abstract || "").slice(0, 700),
    authors: (item.author || []).slice(0, 5).map(a => [a.given, a.family].filter(Boolean).join(" ")).filter(Boolean),
    year: item.published?.["date-parts"]?.[0]?.[0] || item.created?.["date-parts"]?.[0]?.[0] || "",
    doi: item.DOI || "",
    url: item.URL || (item.DOI ? "https://doi.org/" + item.DOI : SOURCES[4].url),
    source: SOURCES[4].name,
    sourceUrl: SOURCES[4].url,
    type: item.type || "Scholarly work",
    licence: (item.license || []).map(x => x.URL).filter(Boolean).join(", ") || "Not stated"
  }));
}
function deduplicate(records) {
  const seen = new Set();
  return records.filter(record => {
    const key = (record.doi || record.title + "|" + record.year).toLowerCase().replace("https://doi.org/", "").replace("http://doi.org/", "");
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
export async function searchRepositoryRecords(query) {
  const normalized = clean(String(query || "")).slice(0, 180);
  if (normalized.length < 2) throw new Error("Enter at least two characters.");
  const q = encodeURIComponent(normalized);
  const requests = [
    json("https://api.openalex.org/works?search=" + q + "&per_page=10&sort=relevance_score:desc&select=id,doi,title,publication_year,type,authorships,primary_location,open_access,cited_by_count,abstract_inverted_index").then(openAlexRecords),
    json(SOURCES[1].base + "/api/discover/search/objects?dsoType=item&query=" + q + "&size=8&page=0").then(dspaceRecords),
    json(SOURCES[2].base + "?q=" + q + "&page=1&size=8").then(zenodoRecords),
    json(SOURCES[3].base + "?query=" + q + "&page%5Bsize%5D=8").then(dataciteRecords),
    json(SOURCES[4].base + "?query=" + q + "&rows=8&select=DOI,title,author,published,created,type,URL,abstract,license").then(crossrefRecords)
  ];
  const settled = await Promise.allSettled(requests);
  const records = [];
  const providers = settled.map((result, index) => {
    const source = SOURCES[index];
    if (result.status === "fulfilled") {
      records.push(...result.value);
      return { id: source.id, name: source.name, status: "ok", returned: result.value.length, url: source.url };
    }
    return { id: source.id, name: source.name, status: "unavailable", returned: 0, error: String(result.reason?.message || "Source unavailable"), url: source.url };
  });
  const results = deduplicate(records);
  return { query: normalized, count: results.length, results, providers, generatedAt: new Date().toISOString(),
    notice: "DARE displays source-attributed metadata. Full-text access, item licences and reuse rights are determined by each original record." };
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=900");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const query = clean(String(req.query.q || "")).slice(0, 180);
  if (query.length < 2) return res.status(400).json({ error: "Enter at least two characters." });
  return res.status(200).json(await searchRepositoryRecords(query));
}
