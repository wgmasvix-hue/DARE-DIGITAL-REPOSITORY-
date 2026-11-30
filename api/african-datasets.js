// Same-origin African data discovery. openAFRICA is attempted first;
// World Bank Open Data provides a resilient official-statistics fallback.
const CKAN = "https://www.open.africa/en_GB/api/action/package_search";
const INDICATORS = [
  ["SP.POP.TOTL","Population, total","Demographics and population"],
  ["NY.GDP.MKTP.CD","GDP (current US$)","Economy and national accounts"],
  ["AG.LND.AGRI.ZS","Agricultural land (% of land area)","Agriculture and land use"],
  ["AG.PRD.FOOD.XD","Food production index","Agriculture and food systems"],
  ["EN.ATM.CO2E.PC","CO2 emissions (metric tons per capita)","Climate and environment"],
  ["EG.ELC.RNEW.ZS","Renewable electricity output (% of total)","Energy and climate"],
  ["SH.DYN.MORT","Mortality rate, under-5 (per 1,000 live births)","Health"],
  ["SE.ADT.LITR.ZS","Adult literacy rate","Education"],
  ["ER.H2O.FWTL.ZS","Annual freshwater withdrawals (% of internal resources)","Water resources"],
  ["SP.DYN.LE00.IN","Life expectancy at birth","Health and demographics"]
];
const clean = value => String(value || "").replace(/[<>]/g, "").trim().slice(0, 160);
async function getJson(url) {
  const response = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "DARE-Digital-Library/1.0" }, signal: AbortSignal.timeout(9000) });
  if (!response.ok) throw new Error("HTTP " + response.status);
  return response.json();
}
async function worldBankFallback(query) {
  const q = query.toLowerCase();
  const country = /zimbabwe|\bzwe\b/.test(q) ? "ZWE" : "SSF;MEA";
  let selected = INDICATORS.filter(item => (item[1] + " " + item[2] + " " + item[0]).toLowerCase().includes(q));
  if (!selected.length) {
    const topicRules = [
      [/agri|food|maize|crop|farm/, ["AG.LND.AGRI.ZS","AG.PRD.FOOD.XD"]],
      [/climat|carbon|emission|renew|energy/, ["EN.ATM.CO2E.PC","EG.ELC.RNEW.ZS"]],
      [/health|mortality|life|hospital/, ["SH.DYN.MORT","SP.DYN.LE00.IN"]],
      [/educat|literacy|school/, ["SE.ADT.LITR.ZS"]],
      [/water|rain|freshwater/, ["ER.H2O.FWTL.ZS"]],
      [/population|demograph/, ["SP.POP.TOTL"]],
      [/econom|gdp|inflation/, ["NY.GDP.MKTP.CD"]]
    ];
    const match = topicRules.find(([pattern]) => pattern.test(q));
    selected = match ? INDICATORS.filter(item => match[1].includes(item[0])) : INDICATORS;
  }
  const records = await Promise.allSettled(selected.map(async indicator => {
    const url = "https://api.worldbank.org/v2/country/" + country + "/indicator/" + indicator[0] + "?format=json&mrnev=1&per_page=2";
    const payload = await getJson(url);
    const observation = Array.isArray(payload?.[1]) ? payload[1][0] : null;
    const value = observation?.value;
    const countryName = observation?.country?.value || (country === "SSF;MEA" ? "Sub-Saharan Africa / Middle East & North Africa" : "Zimbabwe");
    const title = indicator[1] + " — " + countryName;
    const download = "https://api.worldbank.org/v2/country/" + country + "/indicator/" + indicator[0] + "?format=json&downloadformat=csv";
    return {
      id: "worldbank-" + country.toLowerCase() + "-" + indicator[0].toLowerCase(),
      name: title, title,
      notes: indicator[2] + ". Latest available observation: " + (value === null || value === undefined ? "not reported" : value) + (observation?.date ? " (" + observation.date + ")" : "") + ".",
      url: "https://data.worldbank.org/indicator/" + indicator[0],
      organization: { title: "World Bank" },
      metadata_modified: "",
      license_title: "Check World Bank data terms and cited source metadata",
      tags: [{ display_name: indicator[2] }],
      resources: [{ name: "World Bank API data (CSV ZIP)", url: download, format: "CSV", description: "Download country indicator time series" }, { name: "World Bank API (JSON)", url, format: "JSON", description: "Latest non-empty observation" }],
      source: "World Bank Open Data",
      indicator_code: indicator[0],
      country_code: country
    };
  }));
  return records.filter(item => item.status === "fulfilled").map(item => item.value);
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=900");
  if (req.method !== "GET") return res.status(405).json({ success: false, error: "Method not allowed" });
  const query = clean(req.query.q);
  if (query.length < 2) return res.status(400).json({ success: false, error: "Enter at least two characters." });
  try {
    const response = await fetch(CKAN + "?" + new URLSearchParams({ q: query, rows: "12", start: "0" }), {
      headers: { Accept: "application/json", "User-Agent": "DARE-Digital-Library/1.0 (dataset discovery)" },
      signal: AbortSignal.timeout(9000)
    });
    if (!response.ok) throw new Error("openAFRICA returned HTTP " + response.status);
    const payload = await response.json();
    if (payload?.success === true && Array.isArray(payload?.result?.results)) {
      return res.status(200).json(payload);
    }
  } catch (error) {
    // Continue to a second, independent public data source below.
  }
  try {
    const records = await worldBankFallback(query);
    if (!records.length) throw new Error("No matching World Bank indicator series were returned.");
    return res.status(200).json({
      success: true,
      result: { count: records.length, results: records, fallback: true },
      source: "World Bank Open Data",
      notice: "openAFRICA was unavailable; showing official World Bank indicator series. Values and time-series downloads link to the World Bank API."
    });
  } catch (error) {
    return res.status(502).json({ success: false, error: "African data sources are temporarily unavailable.", detail: String(error.message || error) });
  }
}
