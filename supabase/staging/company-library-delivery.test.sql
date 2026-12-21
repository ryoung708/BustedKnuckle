-- Synthetic transaction-only checks; requires the publication and entitlement
-- drafts, then company-library-delivery.sql. Never run against production.
create extension if not exists pgtap with schema extensions;
select plan(20);
select ok(not has_schema_privilege('authenticated','ironknuckle_company_knowledge','USAGE'),'private publication schema stays private');
select ok(not has_table_privilege('authenticated','ironknuckle_company_knowledge.bulletin_publications','SELECT,INSERT,UPDATE,DELETE'),'customers cannot read or write release authorizations');
select ok(not has_table_privilege('service_role','ironknuckle_company_knowledge.bulletin_publications','SELECT,INSERT,UPDATE,DELETE'),'generic service role cannot read or publish releases');
select ok(not has_function_privilege('anon','public.company_library_references(text,text)','EXECUTE'),'signed-out RPC denied');
select ok(not has_function_privilege('service_role','public.company_library_references(text,text)','EXECUTE'),'generic service role cannot impersonate subscriber');
select ok(has_function_privilege('authenticated','public.company_library_references(text,text)','EXECUTE'),'authenticated role may ask the server');

insert into auth.users(id,email) values
 ('66000000-0000-4000-8000-000000000001','company-source@example.invalid'),
 ('66000000-0000-4000-8000-000000000002','company-reader@example.invalid'),
 ('66000000-0000-4000-8000-000000000003','company-free@example.invalid');
insert into ironknuckle_access.account_entitlements(account_id,plan,status,valid_until,features) values
 ('66000000-0000-4000-8000-000000000002','pro','active',now()+interval '1 day',array['technical_library']),
 ('66000000-0000-4000-8000-000000000003','free','active',now()+interval '1 day',array['technical_library']);

insert into public.technical_documents
 (id,owner_id,title,storage_path,original_name,mime_type,size_bytes,category,source_type,manufacturer,revision,extraction_status,extracted_at,extracted_text)
values ('66000000-0000-4000-8000-000000000004','66000000-0000-4000-8000-000000000001',
 'Private synthetic original','66000000-0000-4000-8000-000000000001/private.pdf','private.pdf','application/pdf',100,
 'technical_bulletin','oem_bulletin','Mack','fixture-r1','extracted',now()-interval '3 days','PRIVATE SYNTHETIC TEXT');
-- Synthetic metadata fixture only: no actual file or production Storage writes.
insert into storage.objects(id,bucket_id,name,owner_id,version,metadata) values
 ('66000000-0000-4000-8000-000000000006','ironknuckle-technical-library',
  '66000000-0000-4000-8000-000000000001/private.pdf','66000000-0000-4000-8000-000000000001',
  '66000000-0000-4000-8000-000000000007','{"size":100}');
insert into public.bulletin_intelligence(id,owner_id,document_id,review_status,reviewed_at,extracted_data)
select '66000000-0000-4000-8000-000000000005',d.owner_id,d.id,'approved',now()-interval '2 days',
 jsonb_build_object('reviewStatus','approved','document',jsonb_build_object('bulletinNumber','SYNTHETIC','manufacturer','Mack','revision',d.revision),
 'faultCodes',jsonb_build_array('P000100'),'reviewBinding',jsonb_build_object('version',1,'documentId',d.id::text,'ownerId',d.owner_id::text,
 'revision',d.revision,'storagePath',d.storage_path,'extractedAt',to_jsonb(d)->>'extracted_at','manufacturer','mack','model','','modelYear',''))
from public.technical_documents d where d.id='66000000-0000-4000-8000-000000000004';

set local role authenticated;
set local request.jwt.claim.sub='66000000-0000-4000-8000-000000000002';
set local request.jwt.claims='{"sub":"66000000-0000-4000-8000-000000000002","role":"authenticated","is_anonymous":false}';
select is((select count(*) from public.company_library_references('Mack')),0::bigint,'personal approval alone does not release company content');
reset role;

insert into ironknuckle_company_knowledge.bulletin_publications
 (master_review_id,master_digest,source_digest,source_object_id,source_object_version,source_bytes_sha256,reviewer_id,distribution_basis,manufacturer,fault_codes,
 release_label,release_revision,publication_date,release_scope,release_summary,release_citation,source_url,approved_at,valid_until)
select b.id,sha256(convert_to(to_jsonb(b)::text,'UTF8')),sha256(convert_to(to_jsonb(d)::text,'UTF8')),
 '66000000-0000-4000-8000-000000000006','66000000-0000-4000-8000-000000000007',sha256(convert_to('synthetic bytes','UTF8')),
 d.owner_id,'SYNTHETIC PRIVATE RIGHTS EVIDENCE','Mack',array['P000100'],
 'Synthetic published reference',d.revision,'2000-01-01','Synthetic scope; verify applicability','Synthetic original summary',
 'Synthetic citation','https://www.nhtsa.gov/synthetic-fixture',now()-interval '1 day',now()+interval '1 day'
from public.bulletin_intelligence b join public.technical_documents d on d.id=b.document_id
where b.id='66000000-0000-4000-8000-000000000005';

set local role authenticated;
select is((select count(*) from public.company_library_references('Mack','P000100')),1::bigint,'current approved release for exact fault');
select is((select count(*) from public.company_library_references('Mack','P0001')),0::bigint,'base code cannot match distinct suffix');
select is((select count(*) from public.company_library_references('Volvo','P000100')),0::bigint,'wrong make cannot match');
select is((select count(*) from public.company_library_references('Mack')),1::bigint,'entitled library browse');
select is((select count(*) from public.technical_documents where id='66000000-0000-4000-8000-000000000004'),0::bigint,'paid reader still cannot read source');
set local request.jwt.claim.sub='66000000-0000-4000-8000-000000000003';
set local request.jwt.claims='{"sub":"66000000-0000-4000-8000-000000000003","role":"authenticated","is_anonymous":false,"user_metadata":{"plan":"pro","role":"founder"}}';
select is((select count(*) from public.company_library_references('Mack')),0::bigint,'Free plus forged grant metadata cannot read release');
set local request.jwt.claim.sub='66000000-0000-4000-8000-000000000002';
set local request.jwt.claims='{"sub":"66000000-0000-4000-8000-000000000002","role":"authenticated","is_anonymous":true}';
select is((select count(*) from public.company_library_references('Mack')),0::bigint,'anonymous Auth identity denied');
set local request.jwt.claims='{"sub":"66000000-0000-4000-8000-000000000002","role":"authenticated","is_anonymous":false}';
reset role;
update ironknuckle_company_knowledge.bulletin_publications set valid_until=now();
set local role authenticated;
select is((select count(*) from public.company_library_references('Mack')),0::bigint,'expired commercial distribution denied');
reset role;
update ironknuckle_company_knowledge.bulletin_publications set valid_until=now()+interval '1 day',revoked_at=now();
set local role authenticated;
select is((select count(*) from public.company_library_references('Mack')),0::bigint,'revoked distribution denied');
reset role;
update ironknuckle_company_knowledge.bulletin_publications set revoked_at=null;
set local role authenticated;
select is((select count(*) from public.company_library_references('Mack')),1::bigint,'restored synthetic rights positive control');
reset role;
update public.bulletin_intelligence set reviewer_notes='Changed after approval' where id='66000000-0000-4000-8000-000000000005';
set local role authenticated;
select is((select count(*) from public.company_library_references('Mack')),0::bigint,'changed review fingerprint denies release');
reset role;
-- Refresh only the synthetic reviewed-row digest, deliberately not the source.
update ironknuckle_company_knowledge.bulletin_publications p set master_digest=sha256(convert_to(to_jsonb(b)::text,'UTF8'))
 from public.bulletin_intelligence b where b.id=p.master_review_id;
set local role authenticated;
select is((select count(*) from public.company_library_references('Mack')),1::bigint,'refreshed synthetic review positive control');
reset role;
update public.technical_documents set extracted_text='Changed original extraction' where id='66000000-0000-4000-8000-000000000004';
set local role authenticated;
select is((select count(*) from public.company_library_references('Mack')),0::bigint,'changed source fingerprint denies release');
reset role;
select * from finish();
