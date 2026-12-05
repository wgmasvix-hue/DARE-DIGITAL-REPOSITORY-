import test from "node:test";
import assert from "node:assert/strict";
import { parseDirectoryQuery } from "../api/institutions.js";
test("accepts supported filters and clamps pagination",()=>assert.deepEqual(parseDirectoryQuery({q:" UZ ",type:"university",province:"Harare",verification:"cross_checked",page:"0",limit:"500"}),{q:"UZ",type:"university",province:"Harare",verification:"cross_checked",page:1,limit:50}));
test("ignores invalid filters and bounds search text",()=>{const v=parseDirectoryQuery({q:"x".repeat(150),type:"fake",province:"Mars",verification:"admin",page:"-2",limit:"0"});assert.equal(v.q.length,100);assert.equal(v.type,null);assert.equal(v.province,null);assert.equal(v.verification,null);assert.equal(v.page,1);assert.equal(v.limit,20);});
test("supports all institution categories",()=>{for(const type of ["university","polytechnic","teachers_college","research_institute","research_organisation","industrial_training_centre"])assert.equal(parseDirectoryQuery({type}).type,type);});
