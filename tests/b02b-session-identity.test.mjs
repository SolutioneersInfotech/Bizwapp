import assert from "node:assert/strict";
import { test } from "node:test";
import { AuthEpoch, canonicalUser, confirmedBrowserSignOut, resolveAppIdentity, safeAppReturnTo, safeIssuerLogout } from "../lib/auth-session-policy.ts";

const anon = {status:200,body:{authenticated:false}};
const oidc = {status:200,body:{authenticated:true,user:{id:"issuer-display",email:"ci@example.test"}}};
const profile = {status:200,body:{user:{id:"canonical",email:"ci@example.test",access_token:"never-display"}}};
const denied = {status:401,body:{}};
const deps = (override={}) => ({
  readOidc: async()=>oidc, readProfile:async()=>profile,
  lastMode:null, legacyBearer:"stale-legacy", current:()=>true, onOidc:()=>{},
  ...override,
});

test("verified OIDC cookie wins; no stale bearer or display-only identity", async()=>{
  const calls=[];
  const result=await resolveAppIdentity(deps({onOidc:()=>calls.push("oidc"),readProfile:async bearer=>{calls.push(bearer);return profile;}}));
  assert.deepEqual(calls,["oidc",undefined]);
  assert.deepEqual(result,{kind:"ready",mode:"oidc",bearer:false,user:{id:"canonical",email:"ci@example.test"}});
  for (const reply of [denied,{status:403,body:{code:"social_link_required"}},{status:503,body:{}},{status:200,body:{user:{id:"display"}}}]) {
    let count=0;
    const failed=await resolveAppIdentity(deps({readProfile:async bearer=>{assert.equal(bearer,undefined);count++;return reply;}}));
    assert.notEqual(failed.kind,"ready");assert.equal(count,1);
  }
  assert.deepEqual(await resolveAppIdentity(deps({readProfile:async()=>({status:403,body:{code:"social_link_required"}})})),{kind:"blocked",code:"social_link_required"});
});

test("legacy cookie-only sign in and explicit bearer compatibility",async()=>{
  assert.equal((await resolveAppIdentity(deps({readOidc:async()=>anon,legacyBearer:null}))).mode,"legacy");
  const calls=[];
  const result=await resolveAppIdentity(deps({readOidc:async()=>anon,readProfile:async bearer=>{calls.push(bearer);return bearer?profile:denied;}}));
  assert.deepEqual(calls,[undefined,"stale-legacy"]);assert.equal(result.bearer,true);
});

test("expired OIDC and unavailable issuer never resurrect legacy identity",async()=>{
  let called=0;
  for(const readOidc of [async()=>anon,async()=>({status:503}),async()=>{throw Error("network");}]){
    const result=await resolveAppIdentity(deps({readOidc,lastMode:"oidc",readProfile:async()=>{called++;return profile;}}));
    assert.notEqual(result.kind,"ready");
  }
  assert.equal(called,0);
});

test("read started before logout/new identity cannot restore old state",async()=>{
  const epoch=new AuthEpoch();let resolve;
  const generation=epoch.begin();
  const pending=resolveAppIdentity(deps({current:()=>epoch.current(generation),readProfile:()=>new Promise(r=>{resolve=r;})}));
  await Promise.resolve();
  epoch.begin();resolve(profile);
  assert.deepEqual(await pending,{kind:"unavailable"});
});

test("logout requires both cookie authorities to be anonymous",()=>{
  assert.equal(confirmedBrowserSignOut(anon,denied),true);
  for(const [oidcReply,profileReply] of [[oidc,denied],[anon,profile],[anon,{status:503}],[{status:500},denied]]) assert.equal(confirmedBrowserSignOut(oidcReply,profileReply),false);
});

test("canonical identities and return paths are sanitized",()=>{
  assert.deepEqual(canonicalUser(profile.body.user),{id:"canonical",email:"ci@example.test"});
  for(const path of ["https://evil.test","//evil.test","/\\evil.test","/%2Fevil","/a/..//evil","/api/oidc/logout", "/\n/evil"]) assert.equal(safeAppReturnTo(path),"/dashboard");
  assert.equal(safeAppReturnTo("/settings?tab=profile"),"/settings?tab=profile");
  assert.equal(safeIssuerLogout("https://evil.test/oauth/session/end"),null);
  assert.equal(safeIssuerLogout("https://auth.solutioneers.in/oauth/session/end"),"https://auth.solutioneers.in/oauth/session/end");
});
