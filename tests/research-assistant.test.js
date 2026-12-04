import test from "node:test";
import assert from "node:assert/strict";
import {validateQuestion,buildEvidence,buildResearchMessages,extractAssistantText,resolveAppOrigins,isResearchAssistantEnabled,validateCitationMarkers} from "../api/research-assistant.js";

test("validates question type and length",()=>{
 assert.equal(validateQuestion(null).ok,false);
 assert.equal(validateQuestion("short").ok,false);
 assert.equal(validateQuestion("  What evidence exists for food loss?  ").question,"What evidence exists for food loss?");
 assert.equal(validateQuestion("x".repeat(501)).ok,false);
});
test("filters unsafe or missing links and deduplicates DOI",()=>{
 const result=buildEvidence([{results:[
  {title:"Study A",url:"https://example.org/a",doi:"10.1/a",description:"Abstract"},
  {title:"Duplicate",url:"https://example.org/b",doi:"10.1/a"},
  {title:"Unsafe",url:"javascript:alert(1)"},{title:"No URL"}
 ]}]);
 assert.equal(result.length,1); assert.equal(result[0].title,"Study A"); assert.equal(result[0].id,1);
});
test("caps evidence at ten records",()=>{
 const results=Array.from({length:15},(_,i)=>({title:"Record "+i,url:"https://example.org/"+i}));
 assert.equal(buildEvidence([{results}]).length,10);
});
test("prompt requires citations and discloses metadata limitation",()=>{
 const evidence=buildEvidence([{results:[{title:"Study",url:"https://example.org/study",description:"Abstract"}]}]);
 const messages=buildResearchMessages("What does the evidence say?",evidence);
 assert.match(messages[0].content,/Never invent papers/);
 assert.match(messages[1].content,/\[S1\]/);
 assert.match(messages[1].content,/not necessarily full text/);
});
test("extracts only string assistant response",()=>{
 assert.equal(extractAssistantText({choices:[{message:{content:"  Summary  "}}]}),"Summary");
 assert.equal(extractAssistantText({choices:[]}),"");
});

test("uses the current Vercel preview hostname for internal retrieval",()=>{
 const origins=resolveAppOrigins({DARE_APP_URL:"https://darelibrary.vercel.app",VERCEL_ENV:"preview",VERCEL_URL:"darelibrary-git-feature-wgmasvix.vercel.app"});
 assert.equal(origins.base,"https://darelibrary-git-feature-wgmasvix.vercel.app");
 assert.equal(origins.allowed.has("https://darelibrary.vercel.app"),true);
 assert.equal(origins.allowed.has(origins.base),true);
});
test("production accepts only the canonical HTTPS origin",()=>{
 const origins=resolveAppOrigins({DARE_APP_URL:"https://darelibrary.vercel.app",VERCEL_ENV:"production"});
 assert.equal(origins.base,"https://darelibrary.vercel.app");
 assert.equal(origins.allowed.size,1);
});

test("Research Assistant is disabled unless explicitly enabled",()=>{
 assert.equal(isResearchAssistantEnabled({}),false);
 assert.equal(isResearchAssistantEnabled({DARE_RESEARCH_ASSISTANT_ENABLED:"false"}),false);
 assert.equal(isResearchAssistantEnabled({DARE_RESEARCH_ASSISTANT_ENABLED:"true"}),true);
});

test("citation validation only permits source IDs actually returned",()=>{
 const evidence=[{id:1},{id:2},{id:3}];
 const checked=validateCitationMarkers("Supported [S1], also [S3], invented [S9].",evidence);
 assert.deepEqual(checked.citedSourceIds,[1,3]);
 assert.equal(checked.invalidMarkers.length,1);
 assert.match(checked.answer,/unverified citation removed/);
 assert.equal(checked.hasCitations,true);
});
test("citation validation flags answers without source markers",()=>{
 const checked=validateCitationMarkers("A general summary with no references.",[{id:1}]);
 assert.equal(checked.hasCitations,false);
});
