#!/usr/bin/env python3
"""Harvest public dataset metadata from openAFRICA's CKAN API.

DARE stores descriptive metadata and source resource links only. It does not
mirror files or change source licences. A failed/empty upstream response never
overwrites the last known-good catalogue.
"""
import json
import os
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

API = "https://www.open.africa/en_GB/api/action/package_search"
OUT = Path("data/african-datasets.json")
PAGE_SIZE = 100
MAX_PAGES = 100
QUERIES = [
    "africa", "Zimbabwe", "agriculture", "climate", "health",
    "education", "economy", "environment", "population", "water",
]

def get_json(url):
    request = urllib.request.Request(url, headers={
        "Accept": "application/json",
        "User-Agent": "DARE-Digital-Library/1.0 (metadata discovery; contact: repository maintainers)"
    })
    with urllib.request.urlopen(request, timeout=60) as response:
        payload = json.loads(response.read().decode("utf-8"))
    if not isinstance(payload, dict) or payload.get("success") is not True:
        raise RuntimeError("Upstream CKAN API did not return success=true")
    return payload.get("result") or {}

def clean_resource(resource):
    return {
        "name": resource.get("name") or resource.get("description") or "Dataset resource",
        "description": resource.get("description") or "",
        "url": resource.get("url") or "",
        "format": resource.get("format") or "",
        "mimetype": resource.get("mimetype") or "",
        "size": resource.get("size"),
        "created": resource.get("created"),
        "last_modified": resource.get("last_modified"),
        "resource_type": resource.get("resource_type") or "",
    }

def normalize(item):
    name = item.get("name") or item.get("id") or ""
    return {
        "id": item.get("id") or name,
        "name": name,
        "title": item.get("title") or name,
        "notes": item.get("notes") or "",
        "url": item.get("url") or ("https://www.open.africa/en_GB/dataset/" + urllib.parse.quote(name)),
        "publisher": (item.get("organization") or {}).get("title") or "",
        "publisher_name": (item.get("organization") or {}).get("name") or "",
        "author": item.get("author") or "",
        "maintainer": item.get("maintainer") or "",
        "country": item.get("country") or item.get("spatial") or "",
        "tags": [tag.get("display_name") or tag.get("name") for tag in item.get("tags", []) if isinstance(tag, dict)],
        "groups": [group.get("title") or group.get("name") for group in item.get("groups", []) if isinstance(group, dict)],
        "license": item.get("license_title") or "",
        "license_id": item.get("license_id") or "",
        "metadata_created": item.get("metadata_created") or "",
        "metadata_modified": item.get("metadata_modified") or "",
        "resources": [clean_resource(r) for r in item.get("resources", []) if isinstance(r, dict)],
        "source": "openAFRICA",
        "source_api": API,
    }

def main():
    unique = {}
    query_counts = {}
    for query in QUERIES:
        start, total = 0, None
        for _ in range(MAX_PAGES):
            params = urllib.parse.urlencode({"q": query, "rows": PAGE_SIZE, "start": start})
            result = get_json(API + "?" + params)
            records = result.get("results") or []
            total = int(result.get("count") or 0)
            if not isinstance(records, list):
                raise RuntimeError("Unexpected CKAN results shape")
            for record in records:
                if isinstance(record, dict):
                    normalized = normalize(record)
                    if normalized["id"]:
                        unique[normalized["id"]] = normalized
            start += len(records)
            if not records or start >= total:
                break
            time.sleep(0.2)
        else:
            raise RuntimeError("Pagination safety limit reached for query " + query)
        query_counts[query] = total
        print(f"{query}: {total} source matches scanned")

    if not unique:
        raise RuntimeError("Upstream returned zero usable dataset records; preserving existing catalogue")
    records = sorted(unique.values(), key=lambda x: (x["title"] or "").casefold())
    payload = {
        "collection": "DARE African Data Commons",
        "source": "openAFRICA CKAN API",
        "harvested_at": datetime.now(timezone.utc).isoformat(),
        "count": len(records),
        "queries": query_counts,
        "records": records,
        "rights_notice": "Metadata discovery only. Dataset files, licences and access conditions remain with the original publisher; verify each record before reuse."
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    temp = OUT.with_suffix(".json.tmp")
    temp.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    json.loads(temp.read_text(encoding="utf-8"))
    if OUT.exists():
        backup = OUT.with_suffix(".json.previous")
        backup.write_bytes(OUT.read_bytes())
    temp.replace(OUT)
    print(f"Saved {len(records)} unique dataset records to {OUT}")

if __name__ == "__main__":
    main()
