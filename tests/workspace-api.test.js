import test from "node:test";
import assert from "node:assert/strict";
import {validateWorkspaceInput} from "../api/workspace.js";

test("accepts bounded multidisciplinary research projects",()=>{
 const r=validateWorkspaceInput("projects",{title:"Food systems and climate",research_question:"How do climate shocks affect food systems?",discipline:"Agriculture"});
 assert.equal(r.value.title,"Food systems and climate");
 assert.equal(r.value.discipline,"Agriculture");
});
test("rejects blank or oversized project titles",()=>{
 assert.ok(validateWorkspaceInput("projects",{title:" "}).error);
 assert.ok(validateWorkspaceInput("projects",{title:"x".repeat(201)}).error);
});
test("validates notes and safely defaults note type",()=>{
 const r=validateWorkspaceInput("notes",{title:"Reading note",body:"A useful observation",note_type:"unexpected"});
 assert.equal(r.value.noteType,"research");
 assert.ok(validateWorkspaceInput("notes",{title:"Note",body:"x".repeat(50001)}).error);
});
test("validates tasks and normalizes valid due dates",()=>{
 const r=validateWorkspaceInput("tasks",{title:"Check sources",status:"in_progress",due_at:"2026-12-10"});
 assert.equal(r.value.status,"in_progress");
 assert.match(r.value.dueAt,/2026-12-10/);
 assert.ok(validateWorkspaceInput("tasks",{title:""}).error);
});
test("only accepts HTTP(S) saved-resource URLs",()=>{
 assert.equal(validateWorkspaceInput("resources",{title:"Paper",url:"javascript:alert(1)"}).error!==undefined,true);
 assert.equal(validateWorkspaceInput("resources",{title:"Paper",url:"https://doi.org/10.1000/test"}).value.url,"https://doi.org/10.1000/test");
});
test("rejects unknown workspace resource types",()=>{
 assert.ok(validateWorkspaceInput("admin",{title:"x"}).error);
});
