import assert from "node:assert/strict";
import { test } from "node:test";
import { AuthEpoch, AUTH_IDENTITY_KEY, AUTH_MODE, LEGACY_INTENT_KEY, LEGACY_INTENT_DONE_KEY, LOGOUT_PENDING, SESSION_CHANGED, confirmAppRequestAuthority, currentAppAuthority, mustBlockStaleAppRequest, pendingLegacyIntent, trackLegacyRequest, settleLegacyRequest, hasOutstandingLegacyRequests, LEGACY_LAST_LAUNCH_KEY, identityFingerprint, isExplicitSessionBootstrap, confirmLegacyBearer, getConfirmedLegacyBearer, graphConfigBelongsToIdentity, invalidateAppRequestScope, currentAppRequestScope, canonicalUser, canAdoptVerifiedIdentity, canCompleteDirectGoogle, directGoogleIntentFor, DIRECT_GOOGLE_INTENT_KEY, identityAfterConfirmedLogout, SIGNED_OUT_PENDING_IDENTITY, mergeVerifiedProfile, confirmedBrowserSignOut, resolveAppIdentity, safeAppReturnTo, safeIssuerLogout } from "../lib/auth-session-policy.ts";

const anon = {status:200,body:{authenticated:false}};
const oidc = {status:200,body:{authenticated:true,user:{id:"issuer-display",email:"ci@example.test"}}};
const profile = {status:200,body:{sessionAuthority:{type:"oidc",subject:"issuer-display"},user:{id:"canonical",email:"ci@example.test",access_token:"never-display"}}};
const legacyProfile = {...profile,body:{...profile.body,sessionAuthority:{type:"legacy"}}};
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
  assert.deepEqual(result,{kind:"ready",mode:"oidc",bearer:false,subject:"issuer-display",user:{id:"canonical",email:"ci@example.test"}});
  for (const reply of [denied,{status:403,body:{code:"social_link_required"}},{status:503,body:{}},{status:200,body:{user:{id:"display"}}}]) {
    let count=0;
    const failed=await resolveAppIdentity(deps({readProfile:async bearer=>{assert.equal(bearer,undefined);count++;return reply;}}));
    assert.notEqual(failed.kind,"ready");assert.equal(count,1);
  }
  assert.deepEqual(await resolveAppIdentity(deps({readProfile:async()=>({status:403,body:{code:"social_link_required"}})})),{kind:"blocked",code:"social_link_required"});
});

test("legacy cookie-only sign in and explicit bearer compatibility",async()=>{
  assert.equal((await resolveAppIdentity(deps({readOidc:async()=>anon,legacyBearer:null,readProfile:async()=>legacyProfile}))).mode,"legacy");
  const calls=[];
  const result=await resolveAppIdentity(deps({readOidc:async()=>anon,readProfile:async bearer=>{calls.push(bearer);return bearer?legacyProfile:denied;}}));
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
  assert.deepEqual(canonicalUser({...profile.body.user,profileBio:"Retained bio",language:"fr",timeFormat:"24h",timezone:"Asia/Kolkata"}),{id:"canonical",email:"ci@example.test",profileBio:"Retained bio",language:"fr",timeFormat:"24h",timezone:"Asia/Kolkata"});
  assert.equal(canonicalUser({...profile.body.user,profileBio:""}).profileBio,"");
  for(const path of ["https://evil.test","//evil.test","/\\evil.test","/%2Fevil","/a/..//evil","/api/oidc/logout", "/\n/evil"]) assert.equal(safeAppReturnTo(path),"/dashboard");
  assert.equal(safeAppReturnTo("/settings?tab=profile"),"/settings?tab=profile");
  assert.equal(safeIssuerLogout("https://evil.test/oauth/session/end"),null);
  assert.equal(safeIssuerLogout("https://auth.solutioneers.in/oauth/session/end"),"https://auth.solutioneers.in/oauth/session/end");
});

test("explicit legacy bearer remains scoped to the new login and exact expected user", async()=>{
  const calls=[];
  const result=await resolveAppIdentity(deps({readOidc:async()=>anon,lastMode:"oidc",explicitLegacy:{expectedUserId:"canonical",bearer:"fresh"},readProfile:async bearer=>{calls.push(bearer);return legacyProfile;}}));
  assert.deepEqual(calls,["fresh"]);assert.equal(result.kind,"ready");
  assert.deepEqual(await resolveAppIdentity(deps({readOidc:async()=>anon,explicitLegacy:{expectedUserId:"different",bearer:"fresh"},readProfile:async()=>legacyProfile})),{kind:"blocked",code:"workspace_access_denied"});
  calls.length=0;
  const cookieFirst=await resolveAppIdentity(deps({explicitLegacy:{expectedUserId:"different",bearer:"fresh"},readProfile:async bearer=>{calls.push(bearer);return profile;}}));
  assert.equal(cookieFirst.mode,"oidc");assert.deepEqual(calls,[undefined]);
});

test("generic API and socket proof is per tab, current storage, confirmed mode, and not pending logout",()=>{
  const values=new Map([[AUTH_MODE,"legacy"],["token","old"]]);
  const storage={getItem:key=>values.get(key)??null};
  confirmLegacyBearer(null);
  assert.equal(getConfirmedLegacyBearer(storage),null);
  confirmLegacyBearer("old");assert.equal(getConfirmedLegacyBearer(storage),"old");
  values.set("token","other-tab");assert.equal(getConfirmedLegacyBearer(storage),null);
  confirmLegacyBearer("other-tab");assert.equal(getConfirmedLegacyBearer(storage),"other-tab");
  values.set(AUTH_MODE,"oidc");assert.equal(getConfirmedLegacyBearer(storage),null);
  values.set(AUTH_MODE,"legacy");values.set(LOGOUT_PENDING,"1");assert.equal(getConfirmedLegacyBearer(storage),null);
  values.delete(LOGOUT_PENDING);confirmLegacyBearer(null);assert.equal(getConfirmedLegacyBearer(storage),null);
});

test("canonical identity boundary invalidates in-flight workspace request scopes",()=>{
  const admitted=currentAppRequestScope();
  assert.notEqual(invalidateAppRequestScope(),admitted);
  const next=currentAppRequestScope();
  assert.equal(next,admitted+1);
  assert.equal(invalidateAppRequestScope(),next+1);
});

test("OIDC cookie and backend canonical profile must prove the same exact issuer subject",async()=>{
  const invalid = [
    legacyProfile,
    {...profile,body:{...profile.body,sessionAuthority:{type:"oidc",subject:"other-user"}}},
    {...profile,body:{user:profile.body.user}},
  ];
  for (const reply of invalid) {
    let count=0;
    const result=await resolveAppIdentity(deps({readProfile:async bearer=>{count++;assert.equal(bearer,undefined);return reply;}}));
    assert.deepEqual(result,{kind:"blocked",code:"session_authority_mismatch"});
    assert.equal(count,1);
  }
  const legacyMismatch=await resolveAppIdentity(deps({readOidc:async()=>anon,readProfile:async()=>profile}));
  assert.deepEqual(legacyMismatch,{kind:"blocked",code:"session_authority_mismatch"});
  let called=false;
  const missingSubject=await resolveAppIdentity(deps({readOidc:async()=>({status:200,body:{authenticated:true,user:{email:"ci@example.test"}}}),readProfile:async()=>{called=true;return profile;}}));
  assert.deepEqual(missingSubject,{kind:"blocked",code:"session_authority_mismatch"});assert.equal(called,false);
});

test("profile-only update preserves authority and exact current subject while allowing explicit bio clear",()=>{
  const current={id:"canonical",email:"ci@example.test",authProvider:"local",authServiceSubLinked:false,profileBio:"Saved"};
  const returned={id:"canonical",email:"ci@example.test",firstName:"Updated",profileBio:"",authProvider:"oidc",authServiceSubLinked:true,access_token:"forbidden"};
  assert.deepEqual(mergeVerifiedProfile(current,returned),{...current,firstName:"Updated",profileBio:""});
  assert.equal(mergeVerifiedProfile(current,{...returned,id:"other"}),null);
  assert.equal(mergeVerifiedProfile(current,{...returned,email:"other@example.test"}),null);
  assert.deepEqual(mergeVerifiedProfile(current,{id:current.id,email:current.email,firstName:"Updated"}),{...current,firstName:"Updated"});
});

test("cross-tab authority fingerprint changes only with identity and stale requests stop before storage event",async()=>{
  const alpha=await identityFingerprint("oidc","canonical-a","sub-a");
  assert.equal(alpha,await identityFingerprint("oidc","canonical-a","sub-a"));
  assert.notEqual(alpha,await identityFingerprint("oidc","canonical-a","sub-b"));
  assert.notEqual(alpha,await identityFingerprint("legacy","canonical-a"));
  const values=new Map([[AUTH_IDENTITY_KEY,alpha],[SESSION_CHANGED,"rev-a"]]);
  const storage={getItem:key=>values.get(key)??null};
  confirmAppRequestAuthority("rev-a",alpha,"cookie-generation-a");
  assert.equal(currentAppAuthority(storage,"cookie-generation-a"),true);
  assert.equal(mustBlockStaleAppRequest(storage,"cookie-generation-b"),true);
  values.set(SESSION_CHANGED,"rev-b");
  assert.equal(mustBlockStaleAppRequest(storage,"cookie-generation-a"),true);
  confirmAppRequestAuthority("rev-b",alpha,"cookie-generation-b");
  assert.equal(mustBlockStaleAppRequest(storage,"cookie-generation-b"),false);
  values.set(LOGOUT_PENDING,"1");
  assert.equal(mustBlockStaleAppRequest(storage,"cookie-generation-b"),true);
  invalidateAppRequestScope();
  assert.equal(isExplicitSessionBootstrap("/api/auth/logIn"),true);
  assert.equal(isExplicitSessionBootstrap("/api/auth/link-oidc"),true);
  assert.equal(isExplicitSessionBootstrap("/api/auth/me"),false);
  assert.equal(isExplicitSessionBootstrap("/api/auth/profile"),false);
  assert.equal(isExplicitSessionBootstrap("/api/auth/public/pricing-catalog"),true);
});

test("browser-only Graph tokens cannot belong to an unbound or switched account",()=>{
  assert.equal(graphConfigBelongsToIdentity(null,"verified-a"),false);
  assert.equal(graphConfigBelongsToIdentity("verified-a","verified-b"),false);
  assert.equal(graphConfigBelongsToIdentity("verified-a",null),false);
  assert.equal(graphConfigBelongsToIdentity("verified-a","verified-a"),true);
});

test("legacy pre-request intent blocks cookie-only tabs and only exact completion releases it",()=>{
  const values=new Map([[AUTH_IDENTITY_KEY,"alpha"],[SESSION_CHANGED,"alpha-rev"]]);
  const storage={getItem:key=>values.get(key)??null};
  confirmAppRequestAuthority("alpha-rev","alpha","old-cookies");
  assert.equal(currentAppAuthority(storage,"old-cookies"),true);
  values.set(LEGACY_INTENT_KEY,"attempt-a");
  assert.equal(pendingLegacyIntent(storage),"attempt-a");
  assert.equal(mustBlockStaleAppRequest(storage,"old-cookies"),true);
  values.set(LEGACY_INTENT_KEY,"attempt-b");
  values.set(LEGACY_INTENT_DONE_KEY,"attempt-a");
  assert.equal(pendingLegacyIntent(storage),"attempt-b");
  assert.equal(mustBlockStaleAppRequest(storage,"new-cookies"),true);
  values.set(LEGACY_INTENT_DONE_KEY,"attempt-b");
  values.set(AUTH_IDENTITY_KEY,"beta");values.set(SESSION_CHANGED,"beta-rev");
  assert.equal(pendingLegacyIntent(storage),null);
  assert.equal(currentAppAuthority(storage,"old-cookies"),false);
  confirmAppRequestAuthority("beta-rev","beta","new-cookies");
  assert.equal(currentAppAuthority(storage,"new-cookies"),true);
});

test("a late legacy cookie cannot silently replace the last validated account",()=>{
  assert.equal(canAdoptVerifiedIdentity("legacy","alpha","beta",false),false);
  assert.equal(canAdoptVerifiedIdentity("legacy","beta","beta",false),true);
  assert.equal(canAdoptVerifiedIdentity("legacy","alpha",null,false),true);
  assert.equal(canAdoptVerifiedIdentity("legacy","alpha","beta",true),true);
  assert.equal(canAdoptVerifiedIdentity("oidc","alpha","beta",false),true);
});

test("confirmed logout during a pending legacy request keeps a non-authority tombstone",()=>{
  assert.equal(identityAfterConfirmedLogout("alpha",false),null);
  const tombstone=identityAfterConfirmedLogout("alpha",true);
  assert.equal(tombstone,SIGNED_OUT_PENDING_IDENTITY);
  assert.equal(identityAfterConfirmedLogout(tombstone,false),tombstone);
  assert.equal(canAdoptVerifiedIdentity("legacy","late-alpha",tombstone,false),false);
  assert.equal(canAdoptVerifiedIdentity("legacy","new-explicit",tombstone,true),true);
  assert.equal(canAdoptVerifiedIdentity("oidc","fresh-oidc",tombstone,false),true);
});

test("direct Google recovery requires explicit intent, backend marked method, and new public generation",async()=>{
  const expiresAt=Date.now()+60_000;
  const intent={id:"direct-1",previousGeneration:"before",requiresChangedGeneration:true,expiresAt};
  assert.equal(canCompleteDirectGoogle(intent,undefined,"after"),false);
  assert.equal(canCompleteDirectGoogle(intent,"google-direct","before"),false);
  assert.equal(canCompleteDirectGoogle(intent,"google-direct",null),false);
  assert.equal(canCompleteDirectGoogle(intent,"google-direct","after"),true);
  assert.equal(canCompleteDirectGoogle({id:"ordinary",previousGeneration:null,requiresChangedGeneration:false,expiresAt},"google-direct",null),true);
  assert.equal(canCompleteDirectGoogle({id:"tombstone",previousGeneration:null,requiresChangedGeneration:true,expiresAt},"google-direct",null),false);
  assert.equal(canCompleteDirectGoogle({id:"ordinary",previousGeneration:null,requiresChangedGeneration:false,expiresAt},undefined,null),false);
  const marked={...legacyProfile,body:{...legacyProfile.body,sessionAuthority:{type:"legacy",method:"google-direct"}}};
  const result=await resolveAppIdentity(deps({readOidc:async()=>anon,readProfile:async()=>marked}));
  assert.equal(result.method,"google-direct");
});


test("superseded outstanding legacy HTTP request survives newer completed intent",()=>{
  const map=new Map();
  const storage={get length(){return map.size},key:i=>Array.from(map.keys())[i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  trackLegacyRequest("A",storage); storage.setItem(LEGACY_INTENT_KEY,"A");
  trackLegacyRequest("B",storage); storage.setItem(LEGACY_INTENT_KEY,"B");
  settleLegacyRequest("B",true,storage); storage.setItem(LEGACY_INTENT_DONE_KEY,"B");
  assert.equal(pendingLegacyIntent(storage),null);
  assert.equal(storage.getItem(LEGACY_LAST_LAUNCH_KEY),"B");
  assert.equal(hasOutstandingLegacyRequests(storage),true);
  assert.equal(identityAfterConfirmedLogout("prior",hasOutstandingLegacyRequests(storage)),SIGNED_OUT_PENDING_IDENTITY);
  settleLegacyRequest("A",true,storage);
  assert.equal(hasOutstandingLegacyRequests(storage),false);
});
test("legacy request tracking remains bounded and ambiguous response remains uncertain",()=>{
  const map=new Map();
  const storage={get length(){return map.size},key:i=>Array.from(map.keys())[i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  trackLegacyRequest("lost",storage);settleLegacyRequest("lost",false,storage);
  for(let i=0;i<32;i++){trackLegacyRequest(String(i),storage);settleLegacyRequest(String(i),true,storage);}
  assert.equal(hasOutstandingLegacyRequests(storage),true);
  assert.ok(map.size<=18);
  assert.equal(canAdoptVerifiedIdentity("legacy","new",SIGNED_OUT_PENDING_IDENTITY,true),true);
  const overflow=new Map();
  const s={get length(){return overflow.size},key:i=>Array.from(overflow.keys())[i]??null,getItem:k=>overflow.get(k)??null,setItem:(k,v)=>overflow.set(k,v),removeItem:k=>overflow.delete(k)};
  for(let i=0;i<32;i++)trackLegacyRequest(String(i),s);
  assert.ok(overflow.size<=18);assert.equal(hasOutstandingLegacyRequests(s),true);
});

test("direct callback requires exact current unexpired intent; no implicit or completed intent",()=>{
  const now=Date.now();
  const map=new Map(); const storage={getItem:k=>map.get(k)??null};
  const intent={id:"direct",previousGeneration:null,requiresChangedGeneration:false,expiresAt:now+60_000};
  map.set(DIRECT_GOOGLE_INTENT_KEY,JSON.stringify(intent));
  assert.equal(directGoogleIntentFor("direct",storage,now),null);
  map.set(LEGACY_INTENT_KEY,"direct");
  assert.deepEqual(directGoogleIntentFor("direct",storage,now),intent);
  assert.equal(directGoogleIntentFor("other",storage,now),null);
  assert.equal(directGoogleIntentFor("direct",storage,now+60_000),null);
  map.set(LEGACY_INTENT_DONE_KEY,"direct");
  assert.equal(directGoogleIntentFor("direct",storage,now),null);
  map.delete(LEGACY_INTENT_DONE_KEY);map.set(LOGOUT_PENDING,"1");
  assert.equal(directGoogleIntentFor("direct",storage,now),null);
  assert.equal(canCompleteDirectGoogle({...intent,expiresAt:Date.now()-1},"google-direct","new"),false);
});
