// Disposable local Supabase integration test. Never use a linked/remote project.
// Input is the local CLI status JSON on stdin; credentials are never printed.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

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

 
// Second acceptance phase: install the STAGING draft only in the already
// verified disposable local CLI stack. This never touches a remote database.
// Baseline account isolation above ran against the untouched migration replay.
const database=new URL(config.DB_URL);
assert.equal(database.protocol,"postgresql:");
assert.equal(database.hostname,"127.0.0.1");
assert.equal(database.port,"54322");
assert.equal(database.username,"postgres");
assert.equal(database.pathname,"/postgres");
assert.ok(database.password&&!database.search&&!database.hash,"local ephemeral DB credentials required");
function localFixtureSql(sql,variables={}){
 const args=["-X","--no-password","-h","127.0.0.1","-p","54322","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1","--single-transaction"];
 for(const [name,value] of Object.entries(variables)){
  assert.match(name,/^[a-z]+$/);
  assert.match(value,/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  args.push("-v",name+"="+value);
 }
 try{
  execFileSync("psql",args,{input:sql,env:{...process.env,PGPASSWORD:decodeURIComponent(database.password)},stdio:["pipe","ignore","pipe"]});
 }catch{throw Error("Disposable staging fixture SQL failed; inspect the transaction-only schema test first");}
}
localFixtureSql(readFileSync(new URL("../supabase/staging/technical-library-entitlements.sql",import.meta.url),"utf8")+"\nnotify pgrst, 'reload schema';\n");

const accessEndpoint="/rest/v1/rpc/technical_library_access";
async function libraryAccess(user){
 const response=await request(accessEndpoint,{method:"POST",token:user.token,body:{}});
 return success(response,"server-authorized Technical Library feature projection");
}
// New RPC schema cache reload is asynchronous: wait only for a recognized
// response, not for authorization to turn true.
let ready=false;
for(let attempt=0;attempt<20;attempt++){
 const r=await request(accessEndpoint,{method:"POST",token:a.token,body:{}});
 if(r.ok){assert.equal(r.data,false,"no grant is denied");ready=true;break;}
 assert.ok([404,503].includes(r.status),"RPC cache reload failed (HTTP "+r.status+")");
 await new Promise(resolve=>setTimeout(resolve,500));
}
assert.ok(ready,"staged RPC must become available");
assert.ok(!(await request(accessEndpoint,{method:"POST",body:{}})).ok,"signed-out cannot call entitlement RPC");

function newLibraryDocument(user){
 const id=randomUUID();
 return {id,owner_id:user.id,title:"Synthetic entitlement document",storage_path:user.id+"/"+id+"-fixture.txt",
  original_name:"fixture.txt",mime_type:"text/plain",size_bytes:7,category:"technical_bulletin"};
}
async function addLibraryDocument(user){
 const row=newLibraryDocument(user);
 const rows=success(await request(docs,{method:"POST",token:user.token,headers:prefer,body:row}),"eligible owner creates library document");
 assert.equal(rows.length,1);assert.equal(rows[0].id,row.id);
 return row;
}
const libraryObject=path=>"/storage/v1/object/ironknuckle-technical-library/"+path;
const privateLibraryObject=path=>"/storage/v1/object/authenticated/ironknuckle-technical-library/"+path;
const uploadLibrary=(user,path)=>request(libraryObject(path),{method:"POST",token:user.token,headers:{"Content-Type":"text/plain","x-upsert":"false"},body:"fixture"});
const bulletins="/rest/v1/bulletin_intelligence";
const analysisRow=(user,doc)=>({id:randomUUID(),owner_id:user.id,document_id:doc,extracted_data:{synthetic:true}});
async function verifyNoNewLibraryUse(user){
 denied(await request(docs,{method:"POST",token:user.token,headers:prefer,body:newLibraryDocument(user)}),"unentitled owner cannot create document");
 denied(await uploadLibrary(user,user.id+"/"+randomUUID()+"-fixture.txt"),"unentitled owner cannot upload to library storage");
}
await verifyNoNewLibraryUse(a);
hidden(await request(docs+eqId(documentId),{method:"PATCH",token:a.token,headers:prefer,body:{title:"Unentitled mutation"}}),"unentitled owner cannot edit existing document");
denied(await request(bulletins,{method:"POST",token:a.token,headers:prefer,body:analysisRow(a,documentId)}),"unentitled owner cannot create analysis");
assert.equal(success(await request(docs+eqId(documentId),{token:a.token}),"existing owned document readable without paid grant").length,1);
assert.equal(success(await request(privateLibraryObject(docPath),{token:a.token}),"existing owned bytes downloadable without paid grant"),"fixture");

// Simulate trusted provisioning inside this disposable DB only; a raw Free
// feature grant is deliberately inconsistent to exercise the defensive plan check.
localFixtureSql(`insert into ironknuckle_access.account_entitlements(account_id,plan,status,valid_until,features) values
 (:'a'::uuid,'pro','active',now()+interval '1 day',array['technical_library']),
 (:'b'::uuid,'free','active',now()+interval '1 day',array['technical_library']);`,{a:a.id,b:b.id});
assert.equal(await libraryAccess(a),true);
assert.equal(await libraryAccess(b),false,"free explicit grant still denied");
await verifyNoNewLibraryUse(b);
const proDoc=await addLibraryDocument(a);
success(await uploadLibrary(a,proDoc.storage_path),"Pro owner uploads own document bytes");
const updated=success(await request(docs+eqId(proDoc.id),{method:"PATCH",token:a.token,headers:prefer,body:{title:"Paid owner update"}}),"Pro owner edits own document");
assert.equal(updated.length,1);assert.equal(updated[0].title,"Paid owner update");
const analysis=analysisRow(a,proDoc.id);
assert.equal(success(await request(bulletins,{method:"POST",token:a.token,headers:prefer,body:analysis}),"Pro owner saves review extraction").length,1);
const review=success(await request(bulletins+eqId(analysis.id),{method:"PATCH",token:a.token,headers:prefer,body:{reviewer_notes:"Synthetic owner review"}}),"Pro owner updates review");
assert.equal(review.length,1);
hidden(await request(docs+eqId(proDoc.id),{token:b.token}),"no cross-account metadata read");
denied(await request(privateLibraryObject(proDoc.storage_path),{token:b.token}),"no cross-account bytes");
denied(await uploadLibrary(a,b.id+"/"+randomUUID()+"-fixture.txt"),"paid plan cannot bypass other owner storage namespace");

// The same signed-in session observes a trusted grant change without a JWT
// refresh; Shop still requires an explicit feature grant.
localFixtureSql("update ironknuckle_access.account_entitlements set plan='shop',status='trialing',features='{}' where account_id=:'b'::uuid;",{b:b.id});
assert.equal(await libraryAccess(b),false);
localFixtureSql("update ironknuckle_access.account_entitlements set features=array['technical_library'] where account_id=:'b'::uuid;",{b:b.id});
assert.equal(await libraryAccess(b),true);
const shopDoc=await addLibraryDocument(b);
success(await uploadLibrary(b,shopDoc.storage_path),"Shop trial owner uploads own bytes");
denied(await request(bulletins,{method:"POST",token:a.token,headers:prefer,body:analysisRow(a,shopDoc.id)}),"paid owner cannot link analysis to another account's document");
denied(await request(bulletins+eqId(analysis.id),{method:"PATCH",token:a.token,headers:prefer,body:{document_id:shopDoc.id}}),"paid owner cannot reparent analysis to another account");
hidden(await request(docs+eqId(shopDoc.id),{token:a.token}),"paid customers remain isolated");

const founder=await createAccount();
assert.equal(await libraryAccess(founder),false,"new account is not automatically founder");
localFixtureSql("insert into ironknuckle_access.founder_grants(account_id,status) values (:'f'::uuid,'active');",{f:founder.id});
assert.equal(await libraryAccess(founder),true,"founder no subscription required");
const founderDoc=await addLibraryDocument(founder);
success(await uploadLibrary(founder,founderDoc.storage_path),"founder uploads own bytes");
hidden(await request(docs+eqId(proDoc.id),{token:founder.token}),"founder feature grant never bypasses document ownership");
denied(await request(privateLibraryObject(proDoc.storage_path),{token:founder.token}),"founder feature grant never bypasses file ownership");
localFixtureSql("update ironknuckle_access.founder_grants set status='revoked' where account_id=:'f'::uuid;",{f:founder.id});
assert.equal(await libraryAccess(founder),false,"founder revocation without token refresh");
assert.equal(success(await request(docs+eqId(founderDoc.id),{token:founder.token}),"revoked founder still retains owned data").length,1);

localFixtureSql("update ironknuckle_access.account_entitlements set valid_until=now() where account_id=:'a'::uuid; update ironknuckle_access.account_entitlements set status='past_due' where account_id=:'b'::uuid;",{a:a.id,b:b.id});
assert.equal(await libraryAccess(a),false,"expired at current database time");
assert.equal(await libraryAccess(b),false,"past due is denied");
await verifyNoNewLibraryUse(a);
await verifyNoNewLibraryUse(b);
hidden(await request(docs+eqId(proDoc.id),{method:"PATCH",token:a.token,headers:prefer,body:{title:"Expired mutation"}}),"expired owner cannot update document");
hidden(await request(bulletins+eqId(analysis.id),{method:"PATCH",token:a.token,headers:prefer,body:{reviewer_notes:"Expired mutation"}}),"expired owner cannot update analysis");
assert.equal(success(await request(docs+eqId(proDoc.id),{token:a.token}),"downgrade keeps own metadata").length,1);
assert.equal(success(await request(privateLibraryObject(proDoc.storage_path),{token:a.token}),"downgrade keeps own file export"),"fixture");
assert.equal(success(await request(bulletins+eqId(analysis.id),{token:a.token}),"downgrade preserves historical private review").length,1);
assert.equal(success(await request(docs+eqId(proDoc.id),{method:"DELETE",token:a.token,headers:prefer}),"downgraded owner may delete own record").length,1);

// Technical Library policy must not accidentally become a whole-site paywall.
const unpaidCase=await createCase(b);
success(await request("/storage/v1/object/ironknuckle-case-files/"+b.id+"/"+unpaidCase+"/fixture.txt",{method:"POST",token:b.token,headers:{"Content-Type":"text/plain","x-upsert":"false"},body:"fixture"}),"unentitled library user can still upload owned case evidence");
console.log("Staged paid library RPC, owner separation, write enforcement, expiry, founder revocation, and downgrade API acceptance passed.");


// Third phase: rights-reviewed company references are a separate release
// projection of the existing private review, never a personal-library read.
localFixtureSql(
 readFileSync(new URL("../supabase/staging/company-specification-publication.sql",import.meta.url),"utf8")+"\n"+
 readFileSync(new URL("../supabase/staging/company-library-delivery.sql",import.meta.url),"utf8")+"\nnotify pgrst, 'reload schema';\n"
);
const companyEndpoint="/rest/v1/rpc/company_library_references";
const companyRequest=(user,manufacturer="Mack",code=null)=>request(companyEndpoint,{method:"POST",token:user.token,body:{p_manufacturer:manufacturer,p_fault_code:code}});
const companyRows=async(user,manufacturer="Mack",code=null)=>success(await companyRequest(user,manufacturer,code),"shared library reference RPC");
let companyReady=false;
for(let attempt=0;attempt<20;attempt++){
 const r=await companyRequest(a);
 if(r.ok){assert.deepEqual(r.data,[]);companyReady=true;break;}
 assert.ok([404,503].includes(r.status),"company reference RPC cache reload failed (HTTP "+r.status+")");
 await new Promise(resolve=>setTimeout(resolve,500));
}
assert.ok(companyReady,"shared library RPC must become available");

// Only synthetic local accounts and content. The founder fixture's existing
// document is an isolated canonical source; this is NOT a founder grant path.
const companyReview=randomUUID();
localFixtureSql(`
 update public.technical_documents set source_type='oem_bulletin',manufacturer='Mack',
 revision='fixture-r1',extraction_status='extracted',extracted_at=now(),extracted_text='PRIVATE SYNTHETIC TEXT'
 where id=:'d'::uuid;
 insert into public.bulletin_intelligence(id,owner_id,document_id,review_status,reviewed_at,extracted_data)
 select :'r'::uuid,d.owner_id,d.id,'approved',now(),
 jsonb_build_object('reviewStatus','approved','document',jsonb_build_object('bulletinNumber','SYNTHETIC','manufacturer','Mack','revision',d.revision),
 'faultCodes',jsonb_build_array('P000100'),'reviewBinding',jsonb_build_object('version',1,'documentId',d.id::text,'ownerId',d.owner_id::text,
 'revision',d.revision,'storagePath',d.storage_path,'extractedAt',to_jsonb(d)->>'extracted_at','manufacturer','mack','model','','modelYear',''))
 from public.technical_documents d where d.id=:'d'::uuid;
 update ironknuckle_access.account_entitlements set status='active',valid_until=now()+interval '1 day' where account_id=:'a'::uuid;
 `,{d:founderDoc.id,r:companyReview,a:a.id});
assert.deepEqual(await companyRows(a),[],"personal approvals never publish automatically");
localFixtureSql(`
 insert into ironknuckle_company_knowledge.bulletin_publications
 (master_review_id,master_digest,source_digest,source_object_id,source_object_version,source_bytes_sha256,reviewer_id,distribution_basis,manufacturer,fault_codes,
 release_label,release_revision,publication_date,release_scope,release_summary,release_citation,source_url,approved_at,valid_until)
 select b.id,sha256(convert_to(to_jsonb(b)::text,'UTF8')),sha256(convert_to(to_jsonb(d)::text,'UTF8')),
 o.id,o.version::text,sha256(convert_to('fixture','UTF8')),
 d.owner_id,'SYNTHETIC PRIVATE RIGHTS EVIDENCE','Mack',array['P000100'],
 'Synthetic published reference',d.revision,'2000-01-01','Synthetic scope; verify applicability','Synthetic original summary',
 'Synthetic citation','https://www.nhtsa.gov/synthetic-fixture',now(),now()+interval '1 day'
 from public.bulletin_intelligence b join public.technical_documents d on d.id=b.document_id
 join storage.objects o on o.bucket_id='ironknuckle-technical-library' and o.name=d.storage_path and o.owner_id=d.owner_id::text
 where b.id=:'r'::uuid;
 `,{r:companyReview});
const released=await companyRows(a,"Mack","P000100");
assert.equal(released.length,1,"Pro reads approved company reference");
assert.deepEqual(Object.keys(released[0]).sort(),["publication_id","manufacturer","fault_codes","release_label","release_revision","publication_date","release_scope","release_summary","release_citation","source_url"].sort(),"strict reference projection");
assert.equal(released[0].release_summary,"Synthetic original summary");
assert.equal(released[0].source_url,"https://www.nhtsa.gov/synthetic-fixture");
assert.deepEqual(released[0].fault_codes,["P000100"]);
assert.deepEqual(await companyRows(a),released,"eligible account can browse");
assert.deepEqual(await companyRows(a,"Mack","P0001"),[],"no suffix fallback");
assert.deepEqual(await companyRows(a,"Volvo","P000100"),[],"no cross-make fault match");
assert.deepEqual(await companyRows(a,"Mack","%"),[],"no wildcard matching");
assert.deepEqual(await companyRows(b),[],"past due cannot read approved company content");
assert.deepEqual(await companyRows(founder),[],"revoked founder cannot read company content");
assert.ok(!(await companyRequest({token:anon})).ok,"signed-out cannot invoke company RPC");
assert.ok(!(await request(companyEndpoint,{method:"POST",token:service,key:service,body:{p_manufacturer:"Mack"}})).ok,"service role cannot impersonate a paid account");
hidden(await request(docs+eqId(founderDoc.id),{token:a.token}),"company reference never authorizes original metadata");
hidden(await request(bulletins+eqId(companyReview),{token:a.token}),"company reference never authorizes raw analysis");
denied(await request(privateLibraryObject(founderDoc.storage_path),{token:a.token}),"company reference never authorizes original bytes");
assert.ok(!(await request("/rest/v1/bulletin_publications",{token:a.token,headers:{"Accept-Profile":"ironknuckle_company_knowledge"}})).ok,"private release ledger not exposed");
localFixtureSql("update ironknuckle_access.account_entitlements set plan='free',status='active' where account_id=:'b'::uuid;",{b:b.id});
assert.deepEqual(await companyRows(b),[],"Free with feature label cannot read company release");
localFixtureSql("update ironknuckle_access.account_entitlements set plan='shop',status='trialing',valid_until=now()+interval '1 day' where account_id=:'b'::uuid; update ironknuckle_access.founder_grants set status='active' where account_id=:'f'::uuid;",{b:b.id,f:founder.id});
assert.deepEqual(await companyRows(b),released,"eligible Shop trial reads same safe release");
assert.deepEqual(await companyRows(founder),released,"active founder accesses released reference without billing");
localFixtureSql("update ironknuckle_access.account_entitlements set valid_until=now() where account_id=:'a'::uuid; update ironknuckle_access.founder_grants set status='revoked' where account_id=:'f'::uuid;",{a:a.id,f:founder.id});
assert.deepEqual(await companyRows(a),[],"expired Pro denied immediately with same token");
assert.deepEqual(await companyRows(founder),[],"founder revocation denies same token");
localFixtureSql("update ironknuckle_company_knowledge.bulletin_publications set revoked_at=now() where master_review_id=:'r'::uuid;",{r:companyReview});
assert.deepEqual(await companyRows(b),[],"distribution revocation denies even eligible account");
localFixtureSql("update ironknuckle_company_knowledge.bulletin_publications set revoked_at=null where master_review_id=:'r'::uuid;",{r:companyReview});
assert.deepEqual(await companyRows(b),released,"synthetic release restored as positive control");
localFixtureSql("update public.technical_documents set revision='fixture-r2' where id=:'d'::uuid;",{d:founderDoc.id});
assert.deepEqual(await companyRows(b),[],"new original revision requires new authorized release");
// Restore the fixture row, including its updated fingerprint, before checking
// the independent real Storage update. Do not mutate Storage metadata via SQL.
localFixtureSql(`update public.technical_documents set revision='fixture-r1' where id=:'d'::uuid;
 update ironknuckle_company_knowledge.bulletin_publications p set source_digest=sha256(convert_to(to_jsonb(d)::text,'UTF8'))
 from public.technical_documents d join public.bulletin_intelligence b on b.document_id=d.id
 where d.id=:'d'::uuid and p.master_review_id=b.id;
 update ironknuckle_access.founder_grants set status='active' where account_id=:'f'::uuid;`,{d:founderDoc.id,f:founder.id});
assert.deepEqual(await companyRows(b),released,"restored synthetic source positive control");
// Exercise the existing owner removal/upload API (no new UPDATE privilege).
// A successful same-path re-upload must not resurrect a previous release.
assert.equal(success(await request(privateLibraryObject(founderDoc.storage_path),{token:founder.token}),"owner can read original before replacement"),"fixture");
success(await request("/storage/v1/object/ironknuckle-technical-library",{method:"DELETE",token:founder.token,body:{prefixes:[founderDoc.storage_path]}}),"owner removes actual private original");
assert.deepEqual(await companyRows(b),[],"missing original immediately hides release");
success(await uploadLibrary(founder,founderDoc.storage_path),"owner reuploads same path, size and bytes");
assert.equal(success(await request(privateLibraryObject(founderDoc.storage_path),{token:founder.token}),"owner reads reuploaded original"),"fixture");
assert.deepEqual(await companyRows(b),[],"recreated Storage identity/version invalidates old release even without source row edit");
localFixtureSql("update ironknuckle_access.founder_grants set status='revoked' where account_id=:'f'::uuid;",{f:founder.id});
console.log("Staged company library delivery: API access, strict projection, tenant isolation, current revision, entitlement and distribution revocation passed.");
