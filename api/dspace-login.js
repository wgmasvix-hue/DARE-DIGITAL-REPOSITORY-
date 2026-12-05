// Same-origin login proxy for DSpace 10.x.
// Credentials are forwarded only to the configured DSpace API and are never stored or logged.
const HEADERS={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"};
function reply(res,status,data){res.statusCode=status;Object.entries(HEADERS).forEach(([k,v])=>res.setHeader(k,v));return res.end(JSON.stringify(data));}
function allowedOrigins(env=process.env){
  if(!env.DARE_APP_URL)throw new Error("DARE_APP_URL is not configured.");
  const app=new URL(env.DARE_APP_URL);if(app.protocol!=="https:")throw new Error("DARE_APP_URL must use HTTPS.");
  const allowed=new Set([app.origin]);
  if(env.VERCEL_ENV==="preview"&&env.VERCEL_URL)allowed.add(new URL("https://"+env.VERCEL_URL).origin);
  return allowed;
}
export default async function handler(req,res){
  if(req.method!=="POST"){res.setHeader("Allow","POST");return reply(res,405,{error:"Method not allowed."});}
  let allowed;try{allowed=allowedOrigins();}catch(e){return reply(res,503,{error:e.message});}
  if(!req.headers.origin||!allowed.has(req.headers.origin))return reply(res,403,{error:"Origin not allowed."});
  const email=typeof req.body?.email==="string"?req.body.email.trim():"";
  const password=typeof req.body?.password==="string"?req.body.password:"";
  if(!email||email.length>320||!password||password.length>1024)return reply(res,400,{error:"Enter your DSpace email and password."});
  if(!process.env.DSPACE_API_URL)return reply(res,503,{error:"DSpace API URL is not configured."});
  try{
    const base=new URL(process.env.DSPACE_API_URL);
    if(base.username||base.password||(process.env.NODE_ENV==="production"&&base.protocol!=="https:"))return reply(res,503,{error:"Invalid DSpace API configuration."});
    const root=base.href.endsWith("/")?base.href.slice(0,-1):base.href;
    const response=await fetch(new URL(root+"/api/authn/login"),{
      method:"POST",
      headers:{"Content-Type":"application/x-www-form-urlencoded","Accept":"application/json"},
      body:new URLSearchParams({user:email,password}),
      redirect:"manual",
      signal:AbortSignal.timeout(10000)
    });
    const auth=response.headers.get("authorization")||"";
    const token=/^Bearer ([A-Za-z0-9._~-]{20,8192})$/.exec(auth);
    if(response.status===401||response.status===403)return reply(res,401,{error:"The DSpace email or password was not accepted."});
    if(!response.ok||!token)return reply(res,502,{error:"DSpace did not return a usable session. Check the DSpace login endpoint and version."});
    return reply(res,200,{authenticated:true,token:token[1]});
  }catch{return reply(res,502,{error:"Could not reach DSpace. Confirm the server is online and its API URL is correct."});}
}
