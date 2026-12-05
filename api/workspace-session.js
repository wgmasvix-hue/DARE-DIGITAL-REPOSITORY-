// Verify a DSpace 10.x bearer token and provision its DARE profile.
// The browser must keep the bearer token in memory only; never localStorage.
import { neon } from "@neondatabase/serverless";

export function resolveAllowedOrigins(env=process.env) {
  if (!env.DARE_APP_URL) throw new Error("DARE_APP_URL is not configured.");
  const canonical = new URL(env.DARE_APP_URL);
  if (canonical.protocol !== "https:") throw new Error("DARE_APP_URL must use HTTPS.");
  const allowed = new Set([canonical.origin]);
  if (env.VERCEL_ENV === "preview" && env.VERCEL_URL) allowed.add(new URL("https://" + env.VERCEL_URL).origin);
  return allowed;
}

export function parseDspaceStatus(payload) {
  const eperson = payload?._embedded?.eperson;
  const uuid = typeof eperson?.uuid === "string" ? eperson.uuid : "";
  if (payload?.authenticated !== true || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uuid)) return null;
  return {
    uuid,
    email: typeof eperson.email === "string" ? eperson.email.slice(0,320) : null,
    displayName: [eperson.name, eperson.firstName, eperson.lastName].filter(x=>typeof x==="string" && x.trim()).join(" ").slice(0,200) || null
  };
}

const jsonHeaders={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","Vary":"Origin"};
function send(res,status,payload){res.statusCode=status;Object.entries(jsonHeaders).forEach(([k,v])=>res.setHeader(k,v));return res.end(JSON.stringify(payload));}

export default async function handler(req,res) {
  if (req.method !== "POST") { res.setHeader("Allow","POST"); return send(res,405,{error:"Method not allowed."}); }
  let allowed;
  try { allowed=resolveAllowedOrigins(); } catch(e) { return send(res,503,{error:e.message}); }
  const origin=req.headers.origin;
  if (!origin || !allowed.has(origin)) return send(res,403,{error:"Origin not allowed."});
  const match=/^Bearer ([A-Za-z0-9._~-]{20,8192})$/.exec(String(req.headers.authorization||""));
  if (!match) return send(res,401,{error:"A valid DSpace bearer token is required."});
  if (!process.env.DSPACE_API_URL) return send(res,503,{error:"DSpace API URL is not configured."});
  if (!process.env.DATABASE_URL) return send(res,503,{error:"DARE workspace database is not configured."});

  let dspace;
  try {
    const base=new URL(process.env.DSPACE_API_URL);
    if (base.protocol!=="https:" && process.env.NODE_ENV==="production") throw new Error("DSpace API must use HTTPS in production.");
    if (base.username || base.password) throw new Error("Credentials are not allowed in the DSpace API URL.");
    const statusBase=base.href.endsWith("/")?base.href.slice(0,-1):base.href;
    const statusUrl=new URL(statusBase+"/api/authn/status");
    const response=await fetch(statusUrl,{
      method:"GET",
      headers:{Accept:"application/json",Authorization:"Bearer "+match[1]},
      signal:AbortSignal.timeout(8000)
    });
    if (!response.ok) return send(res,502,{error:"Could not verify the DSpace session."});
    dspace=parseDspaceStatus(await response.json());
  } catch {
    return send(res,502,{error:"DSpace identity verification is temporarily unavailable."});
  }
  if (!dspace) return send(res,401,{error:"Your DSpace session is invalid or expired. Sign in again."});

  try {
    const sql=neon(process.env.DATABASE_URL);
    const rows=await sql`
      INSERT INTO dare_research_users (dspace_uuid,dspace_email,display_name)
      VALUES (${dspace.uuid},${dspace.email},${dspace.displayName})
      ON CONFLICT (dspace_uuid) DO UPDATE SET
        dspace_email=EXCLUDED.dspace_email,
        display_name=COALESCE(EXCLUDED.display_name,dare_research_users.display_name),
        updated_at=now()
      RETURNING id
    `;
    const userId=rows[0]?.id;
    if (!userId) throw new Error("Profile provisioning failed.");
    await sql`INSERT INTO dare_user_profiles (user_id) VALUES (${userId}) ON CONFLICT (user_id) DO NOTHING`;
    return send(res,200,{authenticated:true,user:{id:userId,dspaceUuid:dspace.uuid,email:dspace.email,displayName:dspace.displayName},persistence:"database-ready"});
  } catch {
    // Do not expose SQL, connection strings, or provider details to the client.
    return send(res,503,{error:"DARE could not load your workspace profile. Check database setup and migration 003."});
  }
}
