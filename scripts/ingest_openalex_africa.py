#!/usr/bin/env python3
"""Resumable OpenAlex Africa-wide metadata harvester for DARE.

Streams records directly into PostgreSQL in bounded batches. One country
partition at a time means restarts resume from a saved cursor. This ingests
bibliographic metadata only; it does not download or republish article files.
"""
from __future__ import annotations
import json, os, sys, time, urllib.parse, urllib.request
from datetime import datetime, timezone
from typing import Any

AFRICAN_COUNTRIES = [
 "DZ","AO","BJ","BW","BF","BI","CV","CM","CF","TD","KM","CG","CD","CI","DJ",
 "EG","GQ","ER","SZ","ET","GA","GM","GH","GN","GW","KE","LS","LR","LY","MG",
 "MW","ML","MR","MU","MA","MZ","NA","NE","NG","RW","ST","SN","SC","SL","SO",
 "ZA","SS","SD","TZ","TG","TN","UG","ZM","ZW"
]
API = "https://api.openalex.org/works"
SOURCE = "openalex"
PAGE_SIZE = 200
BATCH_SIZE = 200
USER_AGENT = "DARE-African-Research-Index/1.0 (metadata indexing; https://library.dare.co.zw)"
SELECT = ",".join([
 "id","doi","title","publication_year","type","authorships","primary_location",
 "open_access","cited_by_count","abstract_inverted_index","language","primary_topic",
 "topics","updated_date"
])

def abstract_from_index(index: Any) -> str:
    if not isinstance(index, dict): return ""
    words: list[str] = []
    for word, positions in index.items():
        if not isinstance(positions, list): continue
        for pos in positions:
            if isinstance(pos, int) and 0 <= pos < 20000:
                if pos >= len(words): words.extend([""] * (pos + 1 - len(words)))
                words[pos] = word
    return " ".join(w for w in words if w)

def norm_doi(value: Any) -> str | None:
    if not isinstance(value, str) or not value.strip(): return None
    value=value.strip().lower()
    for prefix in ("https://doi.org/","http://doi.org/","https://dx.doi.org/","http://dx.doi.org/"):
        if value.startswith(prefix): value=value[len(prefix):]
    return value or None

def normalize(work: dict, country: str) -> dict:
    authorships=work.get("authorships") or []
    authors=[]; institutions=[]; countries=set([country.lower()])
    for a in authorships:
        author=a.get("author") or {}
        name=author.get("display_name")
        if name: authors.append({"name":name,"orcid":author.get("orcid")})
        for inst in a.get("institutions") or []:
            institutions.append({"id":inst.get("id"),"name":inst.get("display_name"),
                                 "ror":inst.get("ror"),"type":inst.get("type")})
            for code in inst.get("country_code") and [inst.get("country_code")] or []:
                countries.add(code.lower())
        for code in a.get("countries") or []:
            if code: countries.add(code.lower())
    loc=work.get("primary_location") or {}
    source=loc.get("source") or {}
    oa=work.get("open_access") or {}
    topic=work.get("primary_topic") or {}
    doi=norm_doi(work.get("doi"))
    record_id=work.get("id") or ""
    if not record_id: raise ValueError("OpenAlex work has no stable ID")
    return {
      "record_key":"openalex:"+record_id.rsplit("/",1)[-1],
      "source":SOURCE,"source_record_id":record_id,"doi":work.get("doi"),
      "doi_normalized":doi,"title":(work.get("title") or "Untitled scholarly work")[:2000],
      "abstract":abstract_from_index(work.get("abstract_inverted_index"))[:12000],
      "publication_year":work.get("publication_year"),"work_type":work.get("type"),
      "language":work.get("language"),"authors":authors[:100],
      "institutions":institutions[:100],"countries":sorted(countries),
      "topics":[{"id":t.get("id"),"name":t.get("display_name")} for t in (work.get("topics") or [])[:30]],
      "source_name":source.get("display_name") or "OpenAlex",
      "source_url":loc.get("landing_page_url") or work.get("doi") or record_id,
      "open_access":oa.get("is_oa"),"oa_status":oa.get("oa_status"),
      "licence":loc.get("license"),"version":loc.get("version"),
      "cited_by_count":work.get("cited_by_count") or 0,
      "metadata":{"primary_topic":topic.get("display_name"),"openalex_id":record_id},
      "source_updated_at":work.get("updated_date")
    }

def fetch_page(country: str, cursor: str) -> dict:
    params={"filter":f"authorships.countries:{country.lower()}","per-page":PAGE_SIZE,
            "cursor":cursor,"select":SELECT,"mailto":os.getenv("OPENALEX_MAILTO","")}
    key=os.getenv("OPENALEX_API_KEY")
    if key: params["api_key"]=key
    req=urllib.request.Request(API+"?"+urllib.parse.urlencode(params),
        headers={"Accept":"application/json","User-Agent":USER_AGENT})
    with urllib.request.urlopen(req,timeout=90) as response:
        payload=json.loads(response.read().decode("utf-8"))
    if not isinstance(payload,dict) or not isinstance(payload.get("results"),list):
        raise RuntimeError("Unexpected OpenAlex response")
    return payload

UPSERT_SQL = """
INSERT INTO dare_research_records
(record_key,source,source_record_id,doi,doi_normalized,title,abstract,publication_year,
 work_type,language,authors,institutions,countries,topics,source_name,source_url,
 open_access,oa_status,licence,version,cited_by_count,metadata,source_updated_at,last_seen_at)
VALUES (%(record_key)s,%(source)s,%(source_record_id)s,%(doi)s,%(doi_normalized)s,
 %(title)s,%(abstract)s,%(publication_year)s,%(work_type)s,%(language)s,
 %(authors)s::jsonb,%(institutions)s::jsonb,%(countries)s,%(topics)s::jsonb,
 %(source_name)s,%(source_url)s,%(open_access)s,%(oa_status)s,%(licence)s,
 %(version)s,%(cited_by_count)s,%(metadata)s::jsonb,%(source_updated_at)s,now())
ON CONFLICT(record_key) DO UPDATE SET
 doi=COALESCE(EXCLUDED.doi,dare_research_records.doi),
 doi_normalized=COALESCE(EXCLUDED.doi_normalized,dare_research_records.doi_normalized),
 title=EXCLUDED.title,abstract=CASE WHEN EXCLUDED.abstract<>'' THEN EXCLUDED.abstract ELSE dare_research_records.abstract END,
 publication_year=COALESCE(EXCLUDED.publication_year,dare_research_records.publication_year),
 authors=EXCLUDED.authors,institutions=EXCLUDED.institutions,
 countries=ARRAY(SELECT DISTINCT unnest(dare_research_records.countries || EXCLUDED.countries)),
 topics=EXCLUDED.topics,source_name=EXCLUDED.source_name,source_url=EXCLUDED.source_url,
 open_access=COALESCE(EXCLUDED.open_access,dare_research_records.open_access),
 oa_status=COALESCE(EXCLUDED.oa_status,dare_research_records.oa_status),
 licence=COALESCE(EXCLUDED.licence,dare_research_records.licence),
 cited_by_count=GREATEST(dare_research_records.cited_by_count,EXCLUDED.cited_by_count),
 metadata=EXCLUDED.metadata,source_updated_at=EXCLUDED.source_updated_at,last_seen_at=now()
"""

def main() -> int:
    dsn=os.getenv("DATABASE_URL")
    if not dsn:
        print("DATABASE_URL is required; no local JSON fallback is used.",file=sys.stderr); return 2
    try:
        import psycopg
        from psycopg.types.json import Jsonb
    except ImportError:
        print("Install psycopg[binary] before running this harvester.",file=sys.stderr); return 2
    total=0
    with psycopg.connect(dsn,connect_timeout=15) as conn:
      with conn.cursor() as cur:
        cur.execute("SELECT to_regclass('public.dare_research_records')")
        if cur.fetchone()[0] is None: raise RuntimeError("Apply migration 002_african_research_index.sql first")
      conn.commit()
      for country in AFRICAN_COUNTRIES:
        with conn.cursor() as cur:
          cur.execute("SELECT cursor,status FROM dare_harvest_partitions WHERE source=%s AND partition_key=%s",(SOURCE,country))
          state=cur.fetchone()
          if state and state[1]=="complete":
              print(f"{country}: already complete"); continue
          cursor=state[0] if state and state[0] else "*"
          cur.execute("""INSERT INTO dare_harvest_partitions(source,partition_key,cursor,status,started_at)
            VALUES(%s,%s,%s,'running',now()) ON CONFLICT(source,partition_key)
            DO UPDATE SET status='running',last_error=NULL,started_at=COALESCE(dare_harvest_partitions.started_at,now()),updated_at=now()""",
            (SOURCE,country,cursor))
        conn.commit()
        page_number=0
        try:
          while True:
            started=time.time()
            payload=fetch_page(country,cursor)
            works=payload["results"]
            if not works:
                with conn.cursor() as cur:
                    cur.execute("""UPDATE dare_harvest_partitions SET status='complete',cursor=NULL,
                      completed_at=now(),updated_at=now() WHERE source=%s AND partition_key=%s""",(SOURCE,country))
                conn.commit(); break
            rows=[]
            for work in works:
                record=normalize(work,country)
                for key in ("authors","institutions","topics","metadata"):
                    record[key]=Jsonb(record[key])
                rows.append(record)
            with conn.cursor() as cur:
                cur.executemany(UPSERT_SQL,rows)
                page_number+=1
                next_cursor=(payload.get("meta") or {}).get("next_cursor")
                cur.execute("""UPDATE dare_harvest_partitions SET cursor=%s,pages_completed=pages_completed+1,
                  records_seen=records_seen+%s,records_inserted=records_inserted+%s,updated_at=now(),
                  status='running' WHERE source=%s AND partition_key=%s""",
                  (next_cursor,len(rows),len(rows),SOURCE,country))
                cur.execute("""INSERT INTO dare_harvest_events(source,partition_key,page_number,records_seen,records_upserted,elapsed_ms)
                  VALUES(%s,%s,(SELECT pages_completed FROM dare_harvest_partitions WHERE source=%s AND partition_key=%s),%s,%s,%s)
                  ON CONFLICT(source,partition_key,page_number) DO NOTHING""",
                  (SOURCE,country,SOURCE,country,len(rows),len(rows),int((time.time()-started)*1000)))
            conn.commit()
            total+=len(rows)
            print(f"{country}: page {page_number}; {len(rows)} rows; total this run {total:,}",flush=True)
            if not next_cursor or next_cursor==cursor:
                with conn.cursor() as cur:
                    cur.execute("UPDATE dare_harvest_partitions SET status='complete',cursor=NULL,completed_at=now(),updated_at=now() WHERE source=%s AND partition_key=%s",(SOURCE,country))
                conn.commit(); break
            cursor=next_cursor
            time.sleep(float(os.getenv("OPENALEX_REQUEST_DELAY_SECONDS","0.15")))
        except Exception as exc:
          conn.rollback()
          with conn.cursor() as cur:
            cur.execute("UPDATE dare_harvest_partitions SET status='failed',last_error=%s,updated_at=now() WHERE source=%s AND partition_key=%s",(str(exc)[:2000],SOURCE,country))
          conn.commit()
          raise
    print(f"OpenAlex Africa harvest complete for this run; {total:,} rows upserted. Checkpoints are stored in PostgreSQL.")
    return 0

if __name__=="__main__": raise SystemExit(main())
