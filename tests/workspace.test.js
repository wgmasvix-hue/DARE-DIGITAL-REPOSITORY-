import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const html=readFileSync(new URL("../workspace.html",import.meta.url),"utf8");
test("workspace contains all six connected work areas",()=>{
 for(const view of ["overview","research","library","projects","notes","citations"]){
  assert.match(html,new RegExp('id="view-'+view+'"'));
  assert.match(html,new RegExp('data-view="'+view+'"'));
 }
});
test("workspace integrates the existing DARE discovery and research APIs",()=>{
 assert.match(html,/fetch\("\/api\/repository-search\?q=/);
 assert.match(html,/fetch\("\/api\/research-assistant"/);
 assert.match(html,/evidenceLevel/);
});
test("workspace explains local-only persistence and backend integration boundary",()=>{
 assert.match(html,/localStorage/);
 assert.match(html,/Until cloud storage is configured and connected/);
 assert.match(html,/Sign in with your DSpace account/);
 assert.match(html,/\/api\/workspace-session/);
 assert.match(html,/\/api\/dspace-login/);
});
test("workspace sanitizes source URLs before rendering links",()=>{
 assert.match(html,/const safeHref=/);
 assert.match(html,/\["https:","http:"\]/);
});
test("workspace inline JavaScript parses",()=>{
 const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]);
 assert.equal(scripts.length,1);
 assert.doesNotThrow(()=>new vm.Script(scripts[0]));
});

test("authenticated workspace writes projects, notes, tasks and resources to cloud APIs",()=>{
 assert.match(html,/async function cloudCreate/);
 assert.match(html,/async function cloudUpdate/);
 assert.match(html,/async function cloudDelete/);
 assert.match(html,/apiCall\("\/api\/workspace\?type=/);
 assert.match(html,/method:"POST"/);
 assert.match(html,/method:"PATCH"/);
 assert.match(html,/method:"DELETE"/);
});
test("cloud sign-in preserves unsynced local drafts rather than overwriting them",()=>{
 assert.match(html,/const localDrafts=\{projects:state\.projects\.filter\(x=>!x\._remote\)/);
 assert.match(html,/concat\(localDrafts\.projects\)/);
 assert.match(html,/concat\(localDrafts\.notes\)/);
 assert.match(html,/concat\(localDrafts\.tasks\)/);
 assert.match(html,/concat\(localDrafts\.resources\)/);
});
