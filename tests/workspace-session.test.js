import test from "node:test";
import assert from "node:assert/strict";
import {parseDspaceStatus,resolveAllowedOrigins} from "../api/workspace-session.js";

test("accepts only authenticated DSpace status with a valid EPerson UUID",()=>{
 const user=parseDspaceStatus({authenticated:true,_embedded:{eperson:{uuid:"2245f2c5-1bed-414b-a313-3fd2d2ec89d6",email:"reader@example.org",name:"Reader"}}});
 assert.equal(user.uuid,"2245f2c5-1bed-414b-a313-3fd2d2ec89d6");
 assert.equal(user.email,"reader@example.org");
});
test("rejects unauthenticated, missing and malformed DSpace identities",()=>{
 assert.equal(parseDspaceStatus({authenticated:false,_embedded:{eperson:{uuid:"2245f2c5-1bed-414b-a313-3fd2d2ec89d6"}}}),null);
 assert.equal(parseDspaceStatus({authenticated:true,_embedded:{eperson:{uuid:"not-a-uuid"}}}),null);
 assert.equal(parseDspaceStatus({authenticated:true}),null);
});
test("requires HTTPS canonical DARE origin and allows only the active preview host",()=>{
 assert.throws(()=>resolveAllowedOrigins({DARE_APP_URL:"http://library.dare.co.zw"}),/HTTPS/);
 const allowed=resolveAllowedOrigins({DARE_APP_URL:"https://library.dare.co.zw",VERCEL_ENV:"preview",VERCEL_URL:"dare-preview.vercel.app"});
 assert.deepEqual([...allowed].sort(),["https://dare-preview.vercel.app","https://library.dare.co.zw"]);
});
