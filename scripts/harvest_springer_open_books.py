#!/usr/bin/env python3
"""Harvest Springer-family open-access book records and original file links from OAPEN.

OAPEN publishes its catalogue metadata under CC0. Full-text files remain hosted by
OAPEN; DARE stores metadata and source URLs only, never copies book files.
"""
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

API = "https://library.oapen.org/rest/search"
OUT = Path("data/springer-open-books.json")
PUBLISHERS = ("Springer", "Springer Nature", "Palgrave Macmillan", "Apress")
PAGE_SIZE = 100
MAX_PAGES_PER_QUERY = 500

def request_json(url):
    req = urllib.request.Request(url, headers={
        "Accept": "application/json",
        "User-Agent": "DARE-Digital-Library/1.0 (open-access catalogue harvester)"
    })
    with urllib.request.urlopen(req, timeout=90) as response:
        return json.loads(response.read().decode("utf-8"))

def first(mapping, *keys):
    for key in keys:
        value = mapping.get(key)
        if value:
            return value
    return None

def metadata_map(record):
    raw = record.get("metadata") or {}
    result = {}
    if isinstance(raw, dict):
        for key, value in raw.items():
            result[key] = value if isinstance(value, list) else [value]
    elif isinstance(raw, list):
        for entry in raw:
            if not isinstance(entry, dict):
                continue
            key = entry.get("key") or entry.get("field") or entry.get("name")
            if key:
                result.setdefault(key, []).append(entry)
    return result

def values(meta, *keys):
    found = []
    for key in keys:
        for entry in meta.get(key, []):
            if isinstance(entry, dict):
                value = entry.get("value") or entry.get("text") or entry.get("display")
            else:
                value = entry
            if value is not None:
                value = str(value).strip()
                if value and value not in found:
                    found.append(value)
    return found

def unwrap_results(payload):
    if isinstance(payload, list):
        return payload, len(payload)
    if not isinstance(payload, dict):
        return [], 0
    for key in ("searchResults", "results", "items", "objects"):
        value = payload.get(key)
        if isinstance(value, list):
            total = payload.get("total", payload.get("totalElements", len(value)))
            if isinstance(value, dict):
                value = value.get("objects", [])
            return value, int(total or len(value))
        if isinstance(value, dict):
            objects = value.get("objects") or value.get("results") or []
            total = value.get("total") or value.get("totalElements") or len(objects)
            return objects, int(total)
    return [], 0

def file_records(record):
    bitstreams = record.get("bitstreams") or []
    files = []
    for bitstream in bitstreams:
        if not isinstance(bitstream, dict):
            continue
        bundle = str(bitstream.get("bundleName") or bitstream.get("bundle") or "").upper()
        if bundle and bundle not in ("ORIGINAL", "TEXT"):
            continue
        url = bitstream.get("retrieveLink") or bitstream.get("link") or bitstream.get("url")
        if not url:
            continue
        name = bitstream.get("name") or bitstream.get("filename") or "Open-access file"
        files.append({
            "name": name,
            "url": url if str(url).startswith("http") else "https://library.oapen.org" + str(url),
            "format": bitstream.get("format") or bitstream.get("mimeType") or "",
            "size": bitstream.get("sizeBytes") or bitstream.get("size") or None,
            "bundle": bundle or "ORIGINAL"
        })
    return files

def harvest_query(publisher):
    query = "publisher.name:" + publisher
    offset, records = 0, []
    for _ in range(MAX_PAGES_PER_QUERY):
        params = urllib.parse.urlencode({
            "query": query, "expand": "metadata,bitstreams",
            "limit": PAGE_SIZE, "offset": offset
        })
        payload = request_json(API + "?" + params)
        batch, total = unwrap_results(payload)
        if not batch:
            break
        records.extend(batch)
        offset += len(batch)
        if offset >= total or len(batch) < PAGE_SIZE:
            break
        time.sleep(0.15)
    else:
        raise RuntimeError("Safety stop: exceeded page limit for " + publisher)
    return records

def normalize(record):
    meta = metadata_map(record)
    title = values(meta, "dc.title", "title")
    if not title:
        title = [record.get("name") or "Untitled"]
    publishers = values(meta, "dc.publisher", "publisher.name", "publisher")
    authors = values(meta, "dc.contributor.author", "dc.creator", "dc.contributor", "creator")
    rights = values(meta, "dc.rights", "dc.rights.uri", "dc.license", "oapen.relation.license")
    identifiers = values(meta, "dc.identifier", "dc.identifier.isbn", "dc.identifier.doi")
    doi = next((v for v in identifiers if "doi.org/" in v.lower()), "")
    isbn = next((v for v in identifiers if re.search(r"97[89][0-9Xx-]{9,}", v)), "")
    handle = record.get("handle") or record.get("id") or ""
    source_url = ("https://library.oapen.org/handle/" + str(handle)) if handle and not str(handle).startswith("http") else str(handle)
    files = file_records(record)
    return {
        "id": record.get("uuid") or handle or title[0],
        "title": title[0],
        "authors": authors,
        "publisher": publishers,
        "date": values(meta, "dc.date.issued", "dc.date"),
        "subjects": values(meta, "dc.subject", "dc.subject.classification"),
        "description": values(meta, "dc.description.abstract", "dc.description"),
        "identifiers": identifiers,
        "isbn": isbn,
        "doi": doi,
        "links": [source_url] if source_url else [],
        "source_record": source_url,
        "rights": rights,
        "language": values(meta, "dc.language.iso", "dc.language"),
        "files": files,
        "access": "Full text available at OAPEN" if files else "Open-access source record",
        "source": "OAPEN Library"
    }

def main():
    unique = {}
    for publisher in PUBLISHERS:
        for raw in harvest_query(publisher):
            item = normalize(raw)
            key = str(item["id"] or item["title"]).casefold()
            if item["title"] != "Untitled":
                unique[key] = item
        print("Processed publisher search:", publisher)
    result = sorted(unique.values(), key=lambda item: item["title"].casefold())
    OUT.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "collection": "Springer Nature Open Books",
        "source": "OAPEN Library REST API",
        "metadata_license": "CC0 1.0",
        "harvested_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "count": len(result),
        "records": result
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("Saved", len(result), "publisher-matched book records")

if __name__ == "__main__":
    main()
