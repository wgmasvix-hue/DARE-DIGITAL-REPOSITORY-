// Authenticated DARE workspace CRUD. Every request is re-verified against DSpace;
// all reads and writes are scoped to the verified DSpace EPerson mapping.
import { neon } from "@neondatabase/serverless";

const HEADERS={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"};
function reply(res,status,data){res.statusCode=status;Object.entries(HEADERS).forEach(([k,v])=>res.setHeader(k,v));return res.end(JSON.stringify(data));}
const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function validateWorkspaceInput(kind,body={}){
  const text=(v,max)=>typeof v==="string"&&v.trim().length>0&&v.length<=max?v.trim():null;
  if(kind==="projects"){
    const title=text(body.title,200); if(!title)return {error:"Project title is required (maximum 200 characters)."};
    return {value:{title,question:typeof body.research_question==="string"?body.research_question.slice(0,5000):"",discipline:text(body.discipline,120)||"Multidisciplinary"}};
  }
  if(kind==="notes"){
    const title=text(body.title,300),content=typeof body.body==="string"?body.body:null;
    if(!title||content===null||content.length>50000)return {error:"A title and note body (maximum 50,000 characters) are required."};
    const types=["research","idea","reading","meeting","draft"];
    return {value:{title,body:content,noteType:types.includes(body.note_type)?body.note_type:"research",projectId:uuidPattern.test(body.project_id||"")?body.project_id:null}};
  }
  if(kind==="tasks"){
    const title=text(body.title,500); if(!title)return {error:"Task title is required (maximum 500 characters)."};
    const statuses=["open","in_progress","done","archived"];
    return {value:{title,description:typeof body.description==="string"?body.description.slice(0,5000):"",status:statuses.includes(body.status)?body.status:"open",projectId:uuidPattern.test(body.project_id||"")?body.project_id:null,dueAt:typeof body.due_at==="string"&& !Number.isNaN(Date.parse(body.due_at))?new Date(body.due_at).toISOString():null}};
  }
  if(kind==="resources"){
    const title=text(body.title,1000),url=text(body.url,2048);
    let parsed;try{parsed=new URL(url);}catch{return {error:"A valid HTTP or HTTPS resource URL is required."};}
    if(!title||!["http:","https:"].includes(parsed.protocol))return {error:"A title and HTTP(S) resource URL are required."};
    return {value:{title,url:parsed.href,doi:text(body.doi,150),provider:text(body.provider,100),year:text(String(body.year||""),30),authors:Array.isArray(body.authors)?body.authors.filter(x=>typeof x==="string").slice(0,30):[]}};
  }
  return {error:"Unknown workspace resource."};
}
export async function verify(req){
  const env=process.env;
  if(!env.DARE_APP_URL||!env.DSPACE_API_URL||!env.DATABASE_URL)throw Object.assign(new Error("Workspace authentication is not configured."),{status:503});
  const app=new URL(env.DARE_APP_URL);if(app.protocol!=="https:")throw Object.assign(new Error("Secure app origin is required."),{status:503});
  const allowed=new Set([app.origin]);
  if(env.VERCEL_ENV==="preview"&&env.VERCEL_URL)allowed.add(new URL("https://"+env.VERCEL_URL).origin);
  if(!req.headers.origin||!allowed.has(req.headers.origin))throw Object.assign(new Error("Origin not allowed."),{status:403});
  const match=/^Bearer ([A-Za-z0-9._~-]{20,8192})$/.exec(String(req.headers.authorization||""));
  if(!match)throw Object.assign(new Error("A DSpace bearer token is required."),{status:401});
  const base=new URL(env.DSPACE_API_URL);
  if(base.username||base.password||(env.NODE_ENV==="production"&&base.protocol!=="https:"))throw Object.assign(new Error("Invalid DSpace API configuration."),{status:503});
  const root=base.href.endsWith("/")?base.href.slice(0,-1):base.href;
  const response=await fetch(new URL(root+"/api/authn/status"),{headers:{Accept:"application/json",Authorization:"Bearer "+match[1]},signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Object.assign(new Error("DSpace session is invalid or expired."),{status:401});
  const payload=await response.json(),eperson=payload?._embedded?.eperson,uuid=eperson?.uuid;
  if(payload?.authenticated!==true||typeof uuid!=="string"||!uuidPattern.test(uuid))throw Object.assign(new Error("DSpace session is invalid or expired."),{status:401});
  const sql=neon(env.DATABASE_URL);
  const rows=await sql`INSERT INTO dare_research_users (dspace_uuid,dspace_email,display_name)
    VALUES (${uuid},${typeof eperson.email==="string"?eperson.email.slice(0,320):null},${typeof eperson.name==="string"?eperson.name.slice(0,200):null})
    ON CONFLICT(dspace_uuid) DO UPDATE SET dspace_email=EXCLUDED.dspace_email,display_name=COALESCE(EXCLUDED.display_name,dare_research_users.display_name),updated_at=now()
    RETURNING id`;
  if(!rows[0]?.id)throw Object.assign(new Error("Workspace profile unavailable."),{status:503});
  return {sql,userId:rows[0].id};
}
const allowedKinds=new Set(["projects","notes","tasks","resources"]);
export default async function handler(req,res){
  if(!["GET","POST","PATCH","DELETE"].includes(req.method)){res.setHeader("Allow","GET, POST, PATCH, DELETE");return reply(res,405,{error:"Method not allowed."});}
  let auth;try{auth=await verify(req);}catch(e){return reply(res,e.status||502,{error:e.status?e.message:"Could not verify your DSpace session."});}
  const {sql,userId}=auth,kind=String(req.query?.type||"");
  if(!allowedKinds.has(kind))return reply(res,400,{error:"Choose projects, notes, tasks or resources."});
  const id=typeof req.query?.id==="string"&&uuidPattern.test(req.query.id)?req.query.id:null;
  try{
    if(req.method==="GET"){
      if(kind==="projects"){const rows=await sql`SELECT id,title,research_question,discipline,status,created_at,updated_at FROM research_projects WHERE owner_id=${userId} AND status<>'deleted' ORDER BY updated_at DESC LIMIT 200`;return reply(res,200,{items:rows});}
      if(kind==="notes"){const rows=await sql`SELECT id,project_id,title,body,note_type,created_at,updated_at FROM dare_workspace_notes WHERE owner_id=${userId} ORDER BY updated_at DESC LIMIT 200`;return reply(res,200,{items:rows});}
      if(kind==="tasks"){const rows=await sql`SELECT id,project_id,title,description,status,due_at,created_at,updated_at FROM dare_workspace_tasks WHERE owner_id=${userId} ORDER BY due_at NULLS LAST,created_at DESC LIMIT 200`;return reply(res,200,{items:rows});}
      const rows=await sql`SELECT id,project_id,title,resource_url,doi,authors,publication_year,provider,resource_type,rights_statement,saved_at FROM dare_saved_resources WHERE owner_id=${userId} ORDER BY saved_at DESC LIMIT 300`;return reply(res,200,{items:rows});
    }
    if(req.method==="POST"){
      const checked=validateWorkspaceInput(kind,req.body||{});if(checked.error)return reply(res,400,{error:checked.error});const v=checked.value;
      if(v.projectId){const own=await sql`SELECT id FROM research_projects WHERE id=${v.projectId} AND owner_id=${userId} AND status<>'deleted'`;if(!own.length)return reply(res,404,{error:"Project not found."});}
      if(kind==="projects"){const rows=await sql`INSERT INTO research_projects(owner_id,title,research_question,discipline) VALUES(${userId},${v.title},${v.question},${v.discipline}) RETURNING id,title,research_question,discipline,status,created_at,updated_at`;return reply(res,201,{item:rows[0]});}
      if(kind==="notes"){const rows=await sql`INSERT INTO dare_workspace_notes(owner_id,project_id,title,body,note_type) VALUES(${userId},${v.projectId},${v.title},${v.body},${v.noteType}) RETURNING id,project_id,title,body,note_type,created_at,updated_at`;return reply(res,201,{item:rows[0]});}
      if(kind==="tasks"){const rows=await sql`INSERT INTO dare_workspace_tasks(owner_id,project_id,title,description,status,due_at) VALUES(${userId},${v.projectId},${v.title},${v.description},${v.status},${v.dueAt}) RETURNING id,project_id,title,description,status,due_at,created_at,updated_at`;return reply(res,201,{item:rows[0]});}
      const rows=await sql`INSERT INTO dare_saved_resources(owner_id,title,resource_url,doi,authors,publication_year,provider) VALUES(${userId},${v.title},${v.url},${v.doi},${JSON.stringify(v.authors)}::jsonb,${v.year},${v.provider}) ON CONFLICT(owner_id,resource_url) DO UPDATE SET title=EXCLUDED.title RETURNING id,title,resource_url,doi,authors,publication_year,provider,saved_at`;return reply(res,201,{item:rows[0]});
    }
    if(!id)return reply(res,400,{error:"A valid resource id is required."});
    if(req.method==="DELETE"){
      let rows;
      if(kind==="projects")rows=await sql`UPDATE research_projects SET status='deleted',updated_at=now() WHERE id=${id} AND owner_id=${userId} RETURNING id`;
      if(kind==="notes")rows=await sql`DELETE FROM dare_workspace_notes WHERE id=${id} AND owner_id=${userId} RETURNING id`;
      if(kind==="tasks")rows=await sql`DELETE FROM dare_workspace_tasks WHERE id=${id} AND owner_id=${userId} RETURNING id`;
      if(kind==="resources")rows=await sql`DELETE FROM dare_saved_resources WHERE id=${id} AND owner_id=${userId} RETURNING id`;
      return rows?.length?reply(res,200,{deleted:true}):reply(res,404,{error:"Resource not found."});
    }
    const body=req.body||{};
    if(kind==="projects"){const title=typeof body.title==="string"?body.title.trim():null;if(!title||title.length>200)return reply(res,400,{error:"A project title is required."});const rows=await sql`UPDATE research_projects SET title=${title},research_question=${typeof body.research_question==="string"?body.research_question.slice(0,5000):""},discipline=${typeof body.discipline==="string"?body.discipline.slice(0,120):"Multidisciplinary"},updated_at=now() WHERE id=${id} AND owner_id=${userId} AND status<>'deleted' RETURNING id,title,research_question,discipline,status,updated_at`;return rows.length?reply(res,200,{item:rows[0]}):reply(res,404,{error:"Project not found."});}
    if(kind==="notes"){const title=typeof body.title==="string"?body.title.trim():null,content=typeof body.body==="string"?body.body:null;if(!title||title.length>300||content===null||content.length>50000)return reply(res,400,{error:"A title and note body (maximum 50,000 characters) are required."});const rows=await sql`UPDATE dare_workspace_notes SET title=${title},body=${content},updated_at=now() WHERE id=${id} AND owner_id=${userId} RETURNING id,title,body,project_id,note_type,updated_at`;return rows.length?reply(res,200,{item:rows[0]}):reply(res,404,{error:"Note not found."});}
    if(kind==="tasks"){const status=["open","in_progress","done","archived"].includes(body.status)?body.status:"open";const rows=await sql`UPDATE dare_workspace_tasks SET status=${status},updated_at=now() WHERE id=${id} AND owner_id=${userId} RETURNING id,title,status,project_id,due_at,updated_at`;return rows.length?reply(res,200,{item:rows[0]}):reply(res,404,{error:"Task not found."});}
    return reply(res,405,{error:"Saved resources can be removed but not edited yet."});
  }catch{return reply(res,503,{error:"Workspace storage is temporarily unavailable. Confirm migrations 001 and 003 are applied."});}
}
