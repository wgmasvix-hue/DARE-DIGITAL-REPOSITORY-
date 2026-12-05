import { neon } from "@neondatabase/serverless";
const H={"Content-Type":"application/json; charset=utf-8","Cache-Control":"public, s-maxage=60, stale-while-revalidate=300"};
const TYPES=["university","polytechnic","teachers_college","research_institute","research_organisation","industrial_training_centre"];
const PROVINCES=["Harare","Bulawayo","Manicaland","Mashonaland Central","Mashonaland East","Mashonaland West","Masvingo","Matabeleland North","Matabeleland South","Midlands"];
function reply(res,status,data){res.statusCode=status;for(const [k,v] of Object.entries(H))res.setHeader(k,v);res.end(JSON.stringify(data));}
export function parseDirectoryQuery(q={}){return {q:typeof q.q==="string"?q.q.trim().slice(0,100):"",type:TYPES.includes(q.type)?q.type:null,province:PROVINCES.includes(q.province)?q.province:null,verification:["source_listed","cross_checked","needs_review","inactive"].includes(q.verification)?q.verification:null,page:Math.max(1,Math.min(1000,parseInt(q.page,10)||1)),limit:Math.max(1,Math.min(50,parseInt(q.limit,10)||20))};}
export default async function handler(req,res){
 if(req.method!=="GET"){res.setHeader("Allow","GET");return reply(res,405,{error:"Method not allowed."});}
 if(!process.env.DATABASE_URL)return reply(res,503,{error:"Institution directory is not configured. Apply migration 005 and configure DATABASE_URL."});
 try{
  const sql=neon(process.env.DATABASE_URL),f=parseDirectoryQuery(req.query||{}),offset=(f.page-1)*f.limit,term=f.q?"%"+f.q.replace(/[\\%_]/g,"\\$&")+"%":null;
  const rows=await sql`SELECT id,name,acronym,institution_type,ownership,city,province,website,source_name,source_url,source_checked_on,verification_status,notes FROM dare_institution_directory WHERE country_code='ZW' AND (${term}::text IS NULL OR name ILIKE ${term} OR COALESCE(acronym,'') ILIKE ${term} OR COALESCE(city,'') ILIKE ${term}) AND (${f.type}::text IS NULL OR institution_type=${f.type}) AND (${f.province}::text IS NULL OR province=${f.province}) AND (${f.verification}::text IS NULL OR verification_status=${f.verification}) ORDER BY CASE verification_status WHEN 'cross_checked' THEN 0 WHEN 'source_listed' THEN 1 WHEN 'needs_review' THEN 2 ELSE 3 END,name LIMIT ${f.limit} OFFSET ${offset}`;
  const count=await sql`SELECT count(*)::int AS total FROM dare_institution_directory WHERE country_code='ZW' AND (${term}::text IS NULL OR name ILIKE ${term} OR COALESCE(acronym,'') ILIKE ${term} OR COALESCE(city,'') ILIKE ${term}) AND (${f.type}::text IS NULL OR institution_type=${f.type}) AND (${f.province}::text IS NULL OR province=${f.province}) AND (${f.verification}::text IS NULL OR verification_status=${f.verification})`;
  return reply(res,200,{items:rows,total:count[0]?.total||0,page:f.page,limit:f.limit,country:"ZW"});
 }catch{return reply(res,503,{error:"Directory unavailable. Confirm migration 005 has been applied."});}
}