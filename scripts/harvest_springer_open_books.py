#!/usr/bin/env python3
"""Harvest Springer Nature OA book records from the OAPEN Library OAI-PMH feed.

Only CC0 catalogue metadata is stored. DARE links readers to the authoritative
publisher/repository landing page; book files are never copied or rehosted.
"""
import json, time, urllib.parse, urllib.request, xml.etree.ElementTree as ET
from pathlib import Path

BASE = "https://library.oapen.org/oai/request"
NS = {
    "oai": "http://www.openarchives.org/OAI/2.0/",
    "oai_dc": "http://www.openarchives.org/OAI/2.0/oai_dc/",
    "dc": "http://purl.org/dc/elements/1.1/",
}
PUBLISHER_TERMS = ("springer", "palgrave macmillan", "a press", "apress")
OUT = Path("data/springer-open-books.json")

def fetch(params):
    url = BASE + "?" + urllib.parse.urlencode(params)
    request = urllib.request.Request(url, headers={"User-Agent": "DARE-Digital-Library/1.0"})
    with urllib.request.urlopen(request, timeout=90) as response:
        return ET.fromstring(response.read())

def values(dc, field):
    return [node.text.strip() for node in dc.findall("dc:" + field, NS)
            if node.text and node.text.strip()]

def main():
    records, token, pages = {}, None, 0
    while True:
        params = ({"verb": "ListRecords", "metadataPrefix": "oai_dc"} if not token
                  else {"verb": "ListRecords", "resumptionToken": token})
        root = fetch(params)
        error = root.find("oai:error", NS)
        if error is not None:
            raise RuntimeError("OAI-PMH error: " + (error.text or error.attrib.get("code", "unknown")))
        block = root.find("oai:ListRecords", NS)
        if block is None:
            raise RuntimeError("OAI-PMH response did not contain ListRecords")
        for record in block.findall("oai:record", NS):
            header = record.find("oai:header", NS)
            if header is None or header.attrib.get("status") == "deleted":
                continue
            metadata = record.find("oai:metadata", NS)
            dc = metadata.find("oai_dc:dc", NS) if metadata is not None else None
            if dc is None:
                continue
            publishers = values(dc, "publisher")
            if not any(term in publisher.casefold()
                       for publisher in publishers for term in PUBLISHER_TERMS):
                continue
            identifiers = values(dc, "identifier")
            links = [value for value in identifiers if value.startswith("http")]
            doi = next((value for value in identifiers if "doi.org/" in value.casefold()), "")
            oai_id = header.findtext("oai:identifier", default="", namespaces=NS)
            title = values(dc, "title")
            record_id = (oai_id or doi or (links[0] if links else "")).strip()
            item = {
                "id": record_id,
                "title": title[0] if title else "Untitled",
                "authors": values(dc, "creator"),
                "publisher": publishers,
                "date": values(dc, "date"),
                "subjects": values(dc, "subject"),
                "description": values(dc, "description"),
                "identifiers": identifiers,
                "doi": doi,
                "links": links,
                "rights": values(dc, "rights"),
                "language": values(dc, "language"),
                "type": values(dc, "type"),
                "source": "OAPEN Library",
                "source_record": "https://library.oapen.org/",
            }
            records[record_id or item["title"].casefold()] = item
        pages += 1
        node = block.find("oai:resumptionToken", NS)
        token = (node.text or "").strip() if node is not None else ""
        if not token:
            break
        if pages >= 1000:
            raise RuntimeError("Safety stop: exceeded 1,000 OAI-PMH pages")
        time.sleep(0.2)
    result = sorted(records.values(), key=lambda item: item["title"].casefold())
    OUT.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "collection": "Springer Nature Open Books",
        "source": "OAPEN Library OAI-PMH",
        "metadata_license": "CC0 1.0",
        "harvested_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "count": len(result),
        "records": result,
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Saved {len(result)} Springer Nature imprint records from {pages} OAPEN pages")

if __name__ == "__main__":
    main()
