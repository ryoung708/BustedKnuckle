// Disposable local Supabase integration test. Never use a linked/remote project.
// Input is the local CLI status JSON on stdin; credentials are never printed.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

const config = JSON.parse(readFileSync(0, "utf8"));
const origin = new URL(config.API_URL);
assert.equal(origin.origin, "http://127.0.0.1:54321", "local default Supabase only");
assert.equal(origin.pathname, "/", "no alternate API prefix");
assert.ok(!origin.username && !origin.password && !origin.search && !origin.hash, "invalid API URL");
const anon = config.ANON_KEY, service = config.SERVICE_ROLE_KEY;
assert.ok(typeof anon === "string" && anon.length > 20 && typeof service === "string" && service.length > 20, "local CLI keys required");
const base = origin.origin;

async function request(path, {token = anon, key = anon, method = "GET", body, headers = {}} = {}) {
  const url = new URL(path, base);
  assert.equal(url.origin, base, "local requests only");
  const response = await fetch(url, {
    method, redirect: "error", signal: AbortSignal.timeout(20000),
    headers: {apikey:key, Authorization:"Bearer "+token, ...(body === undefined ? {} : {"Content-Type":"application/json"}), ...headers},
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body)
  });
  const raw = await response.text();
  let data; try { data = JSON.parse(raw); } catch { data = raw; }
  return {status:response.status, ok:response.ok, data};
}
function success(r, label) { assert.ok(r.ok, label+" (HTTP "+r.status+")"); return r.data; }
function hidden(r, label) { assert.ok((r.ok && Array.isArray(r.data) && r.data.length === 0) || [401,403,404].includes(r.status), label+" (HTTP "+r.status+")"); }
function denied(r, label) { assert.ok([400,401,403,404].includes(r.status), label+" (HTTP "+r.status+")"); }
function eqId(id) { return "?id=eq."+encodeURIComponent(id); }
async function createAccount() {
  const email = randomUUID()+"@example.test", password = randomUUID()+"Aa!9";
  const created = success(await request("/auth/v1/admin/users",{method:"POST",token:service,key:service,body:{email,password,email_confirm:true}}),"create local fixture account");
  const session = success(await request("/auth/v1/token?grant_type=password",{method:"POST",body:{email,password}}),"authenticate fixture account");
  assert.ok(typeof session.access_token==="string" && session.user?.id===created.id,"independent verified identity");
  return {id:created.id,token:session.access_token};
}
const a=await createAccount(), b=await createAccount();
assert.notEqual(a.id,b.id,"distinct accounts");
assert.notEqual(a.token,b.token,"distinct sessions");

const cases="/rest/v1/diagnostic_cases";
const prefer={"Prefer":"return=representation"};
async function createCase(user) {
  const id=randomUUID();
  const rows=success(await request(cases,{method:"POST",token:user.token,headers:prefer,body:{id,owner_id:user.id,title:"Synthetic acceptance case",raw_case:{},fault_codes:[]}}),"owner creates case");
  assert.equal(rows.length,1); assert.equal(rows[0].id,id); return id;
}
const ca=await createCase(a), cb=await createCase(b);
for (const [owner,other,ownId,otherId] of [[a,b,ca,cb],[b,a,cb,ca]]) {
  const own=success(await request(cases+eqId(ownId),{token:owner.token}),"owner reads case");
  assert.equal(own.length,1); assert.equal(own[0].owner_id,owner.id);
  hidden(await request(cases+eqId(otherId),{token:owner.token}),"other account case read denied");
  hidden(await request(cases+eqId(otherId),{method:"PATCH",token:owner.token,headers:prefer,body:{title:"unauthorized edit"}}),"other account case edit denied");
  hidden(await request(cases+eqId(otherId),{method:"DELETE",token:owner.token,headers:prefer}),"other account case deletion denied");
  denied(await request(cases+eqId(ownId),{method:"PATCH",token:owner.token,headers:prefer,body:{owner_id:other.id}}),"owner reassignment denied");
  const updated=success(await request(cases+eqId(ownId),{method:"PATCH",token:owner.token,headers:prefer,body:{title:"Updated by owner"}}),"owner edits own case");
  assert.equal(updated.length,1); assert.equal(updated[0].title,"Updated by owner");
}
hidden(await request(cases+eqId(ca)),"signed-out case read denied");

// Test related evidence rows using valid parent cases from independent sessions.
for (const [owner,other,ownId,otherId] of [[a,b,ca,cb],[b,a,cb,ca]]) {
  for (const [table,fields,edit] of [
    ["case_attachments",{storage_path:owner.id+"/"+ownId+"/"+randomUUID()+"-evidence.txt",original_name:"evidence.txt",mime_type:"text/plain",size_bytes:7},{original_name:"updated.txt"}],
    ["case_reviews",{review_version:1,findings:{note:"synthetic review"}},{findings:{note:"owner review update"}}]
  ]) {
    const endpoint="/rest/v1/"+table, id=randomUUID();
    const row={...fields,id,owner_id:owner.id,case_id:ownId};
    const created=success(await request(endpoint,{method:"POST",token:owner.token,headers:prefer,body:row}),"owner creates "+table);
    assert.equal(created.length,1); assert.equal(created[0].case_id,ownId);
    const read=success(await request(endpoint+eqId(id),{token:owner.token}),"owner reads "+table);
    assert.equal(read.length,1);
    hidden(await request(endpoint+eqId(id),{token:other.token}),"other account cannot read "+table);
    hidden(await request(endpoint+eqId(id)),"signed-out cannot read "+table);
    hidden(await request(endpoint+eqId(id),{method:"PATCH",token:other.token,headers:prefer,body:edit}),"other account cannot modify "+table);
    hidden(await request(endpoint+eqId(id),{method:"DELETE",token:other.token,headers:prefer}),"other account cannot delete "+table);
    denied(await request(endpoint,{method:"POST",token:owner.token,headers:prefer,body:{...row,id:randomUUID(),case_id:otherId}}),"cross-account parent insert denied for "+table);
    denied(await request(endpoint+eqId(id),{method:"PATCH",token:owner.token,headers:prefer,body:{case_id:otherId}}),"cross-account parent reassignment denied for "+table);
    denied(await request(endpoint+eqId(id),{method:"PATCH",token:owner.token,headers:prefer,body:{owner_id:other.id}}),"owner reassignment denied for "+table);
    const updated=success(await request(endpoint+eqId(id),{method:"PATCH",token:owner.token,headers:prefer,body:edit}),"owner edits "+table);
    assert.equal(updated.length,1); assert.equal(updated[0].owner_id,owner.id); assert.equal(updated[0].case_id,ownId);
    for(const key of Object.keys(edit)) assert.deepEqual(updated[0][key],edit[key]);
    const deleted=success(await request(endpoint+eqId(id),{method:"DELETE",token:owner.token,headers:prefer}),"owner deletes "+table);
    assert.equal(deleted.length,1);
    hidden(await request(endpoint+eqId(id),{token:owner.token}),"owner confirms deleted "+table);
  }
}

// Exercise the normal trigger-driven diagnostic index without fabricating trust.
const faultRows="/rest/v1/diagnostic_fault_records";
for(const [owner,other,ownId] of [[a,b,ca],[b,a,cb]]) {
  const updated=success(await request(cases+eqId(ownId),{method:"PATCH",token:owner.token,headers:prefer,body:{fault_codes:[{code:"P0001",controller:"Synthetic",status:"active"}]}}),"owner records synthetic fault");
  assert.equal(updated.length,1);
  const filter="?case_id=eq."+encodeURIComponent(ownId);
  const rows=success(await request(faultRows+filter,{token:owner.token}),"owner reads indexed fault");
  assert.equal(rows.length,1); assert.equal(rows[0].owner_id,owner.id); assert.equal(rows[0].normalized_code,"P0001");
  hidden(await request(faultRows+filter,{token:other.token}),"other account cannot read indexed fault");
  hidden(await request(faultRows+filter),"signed-out cannot read indexed fault");
  const clear=success(await request(cases+eqId(ownId),{method:"PATCH",token:owner.token,headers:prefer,body:{fault_codes:[]}}),"owner clears synthetic fault");
  assert.equal(clear.length,1);
  hidden(await request(faultRows+filter,{token:owner.token}),"trigger removes cleared fault index");
}

const docs="/rest/v1/technical_documents";
const documentId=randomUUID();
const docPath=a.id+"/"+randomUUID()+"-fixture.txt";
const doc=success(await request(docs,{method:"POST",token:a.token,headers:prefer,body:{id:documentId,owner_id:a.id,title:"Synthetic document",storage_path:docPath,original_name:"fixture.txt",mime_type:"text/plain",size_bytes:7}}),"owner creates document metadata");
assert.equal(doc.length,1);
const ownDoc=success(await request(docs+eqId(documentId),{token:a.token}),"owner reads document metadata");
assert.equal(ownDoc.length,1);
hidden(await request(docs+eqId(documentId),{token:b.token}),"other account document read denied");
hidden(await request(docs+eqId(documentId)),"signed-out document read denied");

for (const [bucket,objectPath] of [["ironknuckle-case-files",a.id+"/"+ca+"/fixture.txt"],["ironknuckle-technical-library",docPath]]) {
  const object="/storage/v1/object/"+bucket+"/"+objectPath;
  const authenticated="/storage/v1/object/authenticated/"+bucket+"/"+objectPath;
  success(await request(object,{method:"POST",token:a.token,headers:{"Content-Type":"text/plain","x-upsert":"false"},body:"fixture"}),"owner uploads private file");
  const unauthorizedObject="/storage/v1/object/"+bucket+"/"+a.id+"/"+randomUUID()+"-unauthorized.txt";
  denied(await request(unauthorizedObject,{method:"POST",token:b.token,headers:{"Content-Type":"text/plain","x-upsert":"false"},body:"fixture"}),"other account cannot upload into owner namespace");
  denied(await request(unauthorizedObject,{method:"POST",headers:{"Content-Type":"text/plain","x-upsert":"false"},body:"fixture"}),"signed-out cannot upload into owner namespace");
  const file=success(await request(authenticated,{token:a.token}),"owner downloads private file");
  assert.equal(file,"fixture");
  denied(await request(authenticated,{token:b.token}),"other account private file download denied");
  denied(await request(authenticated),"signed-out private file download denied");
  denied(await request("/storage/v1/object/public/"+bucket+"/"+objectPath),"private file is not public");
}
console.log("Local two-account case, related evidence, indexed fault, document and storage API acceptance passed.");
// The workflow destroys the disposable stack; no real records or credentials are used.
