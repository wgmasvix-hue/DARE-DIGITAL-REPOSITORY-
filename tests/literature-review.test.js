import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {dirname,resolve} from "node:path";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const html=readFileSync(resolve(root,"literature-review.html"),"utf8");
const script=html.match(/<script>([\\s\\S]*?)<\\/script>/i);

test("Literature Review Studio has a valid inline application script",()=>{
 assert.ok(script,"Expected the Literature Review Studio application script");
 assert.doesNotThrow(()=>new Function(script[1]));
});

test("matrix captures discipline-independent research appraisal fields",()=>{
 for(const field of ["discipline","question","method","context","findings","limitations","themes","relevance","strength","verification","reviewerNotes"]) {
  assert.ok(html.includes('"'+field+'"'),"Missing matrix field "+field);
 }
 assert.match(html,/Metadata only/);
 assert.match(html,/Abstract reviewed/);
 assert.match(html,/Full text reviewed/);
});

test("source URL validation rejects non-HTTP protocols",()=>{
 assert.match(script[1],/\["http:","https:"\]/);
 assert.match(script[1],/Enter a valid HTTP\(S\) source URL/);
});

test("review matrix supports local draft persistence and portable exports",()=>{
 assert.match(script[1],/localStorage\.getItem\(KEY\)/);
 assert.match(script[1],/localStorage\.setItem\(KEY/);
 assert.match(script[1],/dare-literature-matrix\.csv/);
 assert.match(script[1],/dare-literature-review\.md/);
});

test("AI-extracted information is not falsely presented as verified",()=>{
 assert.match(html,/AI-extracted fields must be checked against the original paper/);
 assert.match(html,/Unverified/);
 assert.match(html,/Checked against source/);
});

test("main workspace links to the Literature Review Studio",()=>{
 const workspace=readFileSync(resolve(root,"workspace.html"),"utf8");
 assert.match(workspace,/href="literature-review\.html"/);
});
