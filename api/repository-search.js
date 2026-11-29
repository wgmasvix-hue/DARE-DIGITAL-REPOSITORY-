// Vercel serverless endpoint: live, source-attributed African repository discovery.
const SOURCES = [
  { id: "africarxiv", name: "AfricArXiv", kind: "DSpace repository", base: "https://repository.africarxiv.org/server", url: "https://repository.africarxiv.org" },
  { id: "zenodo", name: "Zenodo", kind: "Open research repository", base: "https://zenodo.org/api/records", url: "https://zenodo.org" },
  { id: "datacite", name: "DataCite", kind: "Research DOI metadata", base: "https://api.datacite.org/dois", url: "https://datacite.org" }
];
const headers = { "Accept": "application/json", "User-Agent": "DARE-Digital-Library/1.0 (+https://library.dare.co.zw)" };
const clean = (v) => typeof v === "string" ? v.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() : "";
async function json(url) {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}
function dspaceRecords(payload) {
  const root = payload?._embedded?.searchResult || payload;
  const objects = root?._embedded?.objects || [];
  return objects.map(hit => {
    const item = hit?._embedded?.indexableObject || hit;
    const links = item?._links || {};
    const href = links.self?.href || links.bitstreams?.href;
    const title = item?.name || item?.metadata?.["dc.title"]?.[0]?.value || "Untitled repository item";
    const authors = (item?.metadata?.["dc.contributor.author"] || []).map(x => x.value).filter(Boolean);
    return { title, description: clean((item?.metadata?.["dc.description.abstract"] || [])[0]?.value || ""), authors, year: (item?.metadata?.["dc.date.issued"] || [])[0]?.value || "", doi: (item?.metadata?.["dc.identifier.doi"] || [])[0]?.value || "", url: href ? new URL(href, SOURCES[0].base).href : SOURCES[0].url, source: SOURCES[0].name, sourceUrl: SOURCES[0].url, type: "Repository item" };
  });
}
function zenodoRecords(payload) {
  return (payload?.hits?.hits || []).map(hit => {
    const m = hit.metadata || {};
    const files = hit.files || [];
    return { title: clean(m.title) || "Untitled Zenodo record", description: clean(m.description).slice(0, 650), authors: (m.creators || []).map(x => x.name).filter(Boolean), year: m.publication_date || "", doi: m.doi || "", url: hit.links?.html || "https://zenodo.org", source: SOURCES[1].name, sourceUrl: SOURCES[1].url, type: m.resource_type?.title || "Research output", licence: m.license?.id || "", files: files.map(f => ({ name: f.key, url: f.links?.self, size: f.size })).slice(0, 8) };
  });
}
function dataciteRecords(payload) {
  return (payload?.data || []).map(hit => {
    const a = hit.attributes || {};
    return { title: clean(a.titles?.[0]?.title) || "Untitled DOI record", description: clean(a.descriptions?.[0]?.description).slice(0, 650), authors: (a.creators || []).map(x => x.name).filter(Boolean), year: a.publicationYear || "", doi: a.doi || "", url: a.url || "https://datacite.org", source: SOURCES[2].name, sourceUrl: SOURCES[2].url, type: a.types?.resourceTypeGeneral || "Research output", licence: (a.rightsList || []).map(x => x.rights).filter(Boolean).join(", ") };
  });
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=900");
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const q = clean(String(req.query.q || "")).slice(0, 180);
  if (q.length < 2) return res.status(400).json({ error: "Enter at least two characters." });
  const encoded = encodeURIComponent(q);
  const tasks = [
    json(SOURCES[0].base + "/api/discover/search/objects?dsoType=item&query=" + encoded + "&size=8&page=0").then(dspaceRecords),
    json(SOURCES[1].base + "?q=" + encoded + "&page=1&size=8").then(zenodoRecords),
    json(SOURCES[2].base + "?query=" + encoded + "&page%5Bsize%5D=8").then(dataciteRecords)
  ];
  const settled = await Promise.allSettled(tasks);
  const results = [];
  const providers = [];
  settled.forEach((item, i) => {
    const source = SOURCES[i];
    if (item.status === "fulfilled") {
      results.push(...item.value);
      providers.push({ id: source.id, name: source.name, status: "ok", returned: item.value.length, url: source.url });
    } else {
      providers.push({ id: source.id, name: source.name, status: "unavailable", error: String(item.reason?.message || "Source unavailable"), url: source.url });
    }
  });
  return res.status(200).json({ query: q, count: results.length, results, providers, generatedAt: new Date().toISOString(), notice: "Search results are live metadata from independent source platforms. Access, download and reuse terms are set by each source record." });
}
