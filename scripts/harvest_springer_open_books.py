#!/usr/bin/env python3
"""Harvest Springer Nature open-book metadata deposited in OAPEN.

OAPEN exposes its catalogue metadata under CC0. Springer Nature states that it
deposits the full text of all its OA books/chapters in DOAB. This harvester
keeps bibliographic metadata and source URLs only; it does not mirror PDFs.
"""
import json, time, urllib.parse, urllib.request, xml.etree.ElementTree as ET
from pathlib import Path

BASE = "https://library.oapen.org/oai/"
NS = {"oai":"http://www.openarchives.org/OAI/2.0/","dc":"http://purl.org/dc/elements/1.1/"}
PUBLISHERS = ("springer", "palgrave macmillan", "apress", "atlantis press")
OUT = Path("data/springer-open-books.json")

def fetch(params):
    url = BASE + "request?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent":"DARE-Digital-Library/1.0 (metadata harvesting; contact: library.dare.co.zw)"})
    with urllib.request.urlopen(req, timeout=60) as response:
        return ET.fromstring(response.read())

def vals(node, name):
    return [x.text.strip() for x in node.findall("oai:metadata/oai:oai_dc/dc:" + name, NS) if x.text and x.text.strip()]

def main():
    records, token, pages = {}, None, 0
    while True:
        root = fetch({"verb":"ListRecords","metadataPrefix":"oai_dc"} if not token else {"verb":"ListRecords","resumptionToken":token})
        err = root.find("oai:error", NS)
        if err is not None:
            raise RuntimeError("OAI-PMH error: " + (err.text or err.attrib.get("code","unknown")))
        block = root.find("oai:ListRecords", NS)
        if block is None:
            raise RuntimeError("OAI response has no ListRecords block")
        for rec in block.findall("oai:record", NS):
            header = rec.find("oai:header", NS)
            if header is None or header.attrib.get("status") == "deleted":
                continue
            metadata = rec.find("oai:metadata", NS)
            if metadata is None: continue
            dc = metadata.find("oai:oai_dc", NS)
            if dc is None: continue
            publishers = [x.text.strip() for x in dc.findall("dc:publisher", NS) if x.text and x.text.strip()]
            if not any(any(tag in p.lower() for tag in PUBLISHERS) for p in publishers):
                continue
            identifier = (header.findtext("oai:identifier", default="", namespaces=NS)).strip()
            titles=vals(rec,"title"); ids=vals(rec,"identifier"); rights=vals(rec,"rights")
            links=[x for x in ids if x.startswith("http")]
            doi=next((x for x in ids if "doi.org/" in x.lower()), "")
            item={
                "id": identifier or (doi or (links[0] if links else "")),
                "title": titles[0] if titles else "Untitled",
                "authors": vals(rec,"creator"),
                "publisher": publishers,
                "date": vals(rec,"date"),
                "subjects": vals(rec,"subject"),
                "description": vals(rec,"description"),
                "identifiers": ids,
                "doi": doi,
                "links": links,
                "rights": rights,
                "language": vals(rec,"language"),
                "type": vals(rec,"type"),
                "source": "OAPEN Library",
                "source_record": "https://library.oapen.org/",
            }
            key=item["id"] or item["title"].lower()
            records[key]=item
        pages += 1
        token_node=block.find("oai:resumptionToken",NS)
        token=(token_node.text or "").strip() if token_node is not None else ""
        if not token: break
        if pages >= 1000: raise RuntimeError("Safety stop: over 1000 OAI pages")
        time.sleep(0.2)
    result=sorted(records.values(),key=lambda x:(x["title"] or "").casefold())
    OUT.parent.mkdir(parents=True,exist_ok=True)
    OUT.write_text(json.dumps({"collection":"Springer Nature Open Books","source":"OAPEN Library OAI-PMH","metadata_license":"CC0 1.0","harvested_at":time.strftime("%Y-%m-%dT%H:%M:%SZ",time.gmtime()),"count":len(result),"records":result},ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(f"Saved {len(result)} Springer Nature open-book records from {pages} OAPEN pages")

if __name__ == "__main__": main()
