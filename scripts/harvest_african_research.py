#!/usr/bin/env python3
"""Harvest a modest, reproducible African-scholarship discovery index from OpenAlex.

Only bibliographic metadata and source landing-page URLs are stored. OpenAlex
metadata is CC0; underlying articles and files retain their own rights.
"""
import json
import os
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

API = "https://api.openalex.org/works"
OUT = Path("data/african-research.json")
PAGE_SIZE = 50
PAGES_PER_QUERY = 2
QUERIES = [
    "African agriculture and food systems",
    "Zimbabwe",
    "African climate change adaptation",
    "food security Africa",
    "African public health",
    "African education research",
    "renewable energy Africa",
    "water resources Africa",
    "African biodiversity conservation",
    "African economics development",
]
SELECT = ",".join([
    "id", "doi", "title", "publication_year", "type", "authorships",
    "primary_location", "open_access", "cited_by_count", "abstract_inverted_index",
    "language", "primary_topic"
])

def fetch(query, page):
    params = {
        "search": query,
        "per-page": PAGE_SIZE,
        "page": page,
        "select": SELECT,
        "sort": "relevance_score:desc",
    }
    api_key = os.getenv("OPENALEX_API_KEY")
    if api_key:
        params["api_key"] = api_key
    request = urllib.request.Request(
        API + "?" + urllib.parse.urlencode(params),
        headers={"Accept": "application/json", "User-Agent": "DARE-Digital-Library/1.0 (metadata discovery)"}
    )
    with urllib.request.urlopen(request, timeout=45) as response:
        payload = json.loads(response.read().decode("utf-8"))
    if not isinstance(payload, dict) or not isinstance(payload.get("results"), list):
        raise RuntimeError("OpenAlex returned an unexpected response")
    return payload

def abstract_from_index(index):
    if not isinstance(index, dict):
        return ""
    words = []
    for word, positions in index.items():
        for position in positions if isinstance(positions, list) else []:
            if isinstance(position, int) and position >= 0:
                if position >= len(words):
                    words.extend([""] * (position + 1 - len(words)))
                words[position] = word
    return " ".join(word for word in words if word)

def normalize(work, query):
    location = work.get("primary_location") or {}
    source = location.get("source") or {}
    landing = location.get("landing_page_url") or work.get("doi") or work.get("id")
    authors = []
    for authorship in work.get("authorships") or []:
        name = ((authorship.get("author") or {}).get("display_name") or "").strip()
        if name and name not in authors:
            authors.append(name)
    topic = (work.get("primary_topic") or {}).get("display_name") or ""
    return {
        "id": work.get("id", ""),
        "doi": work.get("doi", ""),
        "title": work.get("title") or "Untitled scholarly work",
        "authors": authors[:8],
        "year": work.get("publication_year"),
        "type": work.get("type") or "scholarly work",
        "abstract": abstract_from_index(work.get("abstract_inverted_index"))[:1200],
        "topic": topic,
        "language": work.get("language") or "",
        "source_name": source.get("display_name") or "OpenAlex",
        "source_url": landing,
        "open_access": bool((work.get("open_access") or {}).get("is_oa")),
        "oa_status": (work.get("open_access") or {}).get("oa_status") or "",
        "version": (location.get("version") or ""),
        "license": location.get("license") or "",
        "cited_by_count": work.get("cited_by_count") or 0,
        "matched_query": query,
        "metadata_source": "OpenAlex",
    }

def main():
    unique = {}
    counts = {}
    for query in QUERIES:
        query_total = 0
        for page in range(1, PAGES_PER_QUERY + 1):
            payload = fetch(query, page)
            batch = payload["results"]
            query_total = int((payload.get("meta") or {}).get("count") or query_total)
            for work in batch:
                record = normalize(work, query)
                key = (record["doi"] or record["id"] or record["title"]).lower()
                if key:
                    unique[key] = record
            if len(batch) < PAGE_SIZE or page * PAGE_SIZE >= query_total:
                break
            time.sleep(0.25)
        counts[query] = query_total
        print(f"{query}: {query_total:,} total matches; harvested current page window")

    if not unique:
        raise RuntimeError("No usable OpenAlex records; preserving previous catalogue")
    records = sorted(unique.values(), key=lambda item: (item["year"] or 0, item["title"].casefold()), reverse=True)
    payload = {
        "collection": "DARE African Research Discovery",
        "source": "OpenAlex Works API",
        "metadata_license": "CC0 1.0",
        "harvested_at": datetime.now(timezone.utc).isoformat(),
        "count": len(records),
        "query_totals": counts,
        "records": records,
        "rights_notice": "OpenAlex metadata is CC0. This does not change the copyright or licence of the underlying publication. Follow the source landing page and verify item-level access and reuse terms."
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    temporary = OUT.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    json.loads(temporary.read_text(encoding="utf-8"))
    if OUT.exists():
        OUT.with_suffix(".json.previous").write_bytes(OUT.read_bytes())
    temporary.replace(OUT)
    print(f"Saved {len(records):,} unique metadata records to {OUT}")

if __name__ == "__main__":
    main()
