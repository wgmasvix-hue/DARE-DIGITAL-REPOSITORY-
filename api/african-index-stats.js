import { neon } from "@neondatabase/serverless";
const HEADERS={"Content-Type":"application/json; charset=utf-8","Cache-Control":"public, s-maxage=60, stale-while-revalidate=300"};
const TARGET=10_000_000;
function send(res,status,payload){res.statusCode=status;for(const [k,v] of Object.entries(HEADERS))res.setHeader(k,v);return res.end(JSON.stringify(payload));}
export default async function handler(req,res){
 if(req.method!=="GET"){res.setHeader("Allow","GET");return send(res,405,{error:"Method not allowed."});}
 if(!process.env.DATABASE_URL)return send(res,503,{error:"African Research Index is not configured. Apply migration 002 and configure DATABASE_URL."});
 try{
  const sql=neon(process.env.DATABASE_URL);
  const [totals,sources,countries,harvesting]=await Promise.all([
   sql`SELECT COUNT(*)::bigint AS total FROM dare_research_records`,
   sql`SELECT source,COUNT(*)::bigint AS records FROM dare_research_records GROUP BY source ORDER BY records DESC,source`,
   sql`SELECT country,COUNT(DISTINCT record_key)::bigint AS records FROM dare_research_records CROSS JOIN LATERAL unnest(countries) AS country GROUP BY country ORDER BY records DESC,country`,
   sql`SELECT source,status,COUNT(*)::int AS partitions,COALESCE(SUM(records_seen),0)::bigint AS records_seen,COALESCE(SUM(pages_completed),0)::bigint AS pages_completed FROM dare_harvest_partitions GROUP BY source,status ORDER BY source,status`
  ]);
  const total=Number(totals[0]?.total||0);
  return send(res,200,{index:"DARE African Research Index",targetRecords:TARGET,verifiedUniqueRecords:total,progressPercent:Math.min(100,Number((total/TARGET*100).toFixed(4))),remainingToTarget:Math.max(0,TARGET-total),sources:sources.map(x=>({source:x.source,records:Number(x.records)})),countries:countries.map(x=>({country:x.country,records:Number(x.records)})),harvesting:harvesting.map(x=>({source:x.source,status:x.status,partitions:x.partitions,recordsSeen:Number(x.records_seen),pagesCompleted:Number(x.pages_completed)})),generatedAt:new Date().toISOString(),countingRule:"Distinct stored record keys after source-level upsert. Country and source totals overlap and must not be added together.",rightsNotice:"This index stores bibliographic metadata and source links. Full-text access and reuse remain governed by each source and item licence."});
 }catch{return send(res,503,{error:"African Research Index statistics are unavailable. Confirm migration 002 and database connectivity."});}
}
