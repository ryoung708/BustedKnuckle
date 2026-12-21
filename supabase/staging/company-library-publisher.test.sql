-- Rolled-back synthetic fixtures for existing authority, exact source version, audit and withdrawal.
create extension if not exists pgtap with schema extensions;
select plan(25);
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

create function pg_temp.fixture_publisher_claim(actor uuid,session_key uuid,assurance text default 'aal2',mfa_age integer default 0,token_lifetime integer default 300)
returns void language plpgsql as $fixture$
declare epoch_now bigint := floor(extract(epoch from clock_timestamp()))::bigint;
begin
 perform set_config('request.jwt.claim.sub',actor::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'session_id',session_key,
  'role','authenticated','aal',assurance,'is_anonymous',false,'exp',epoch_now+token_lifetime,
  'amr',jsonb_build_array(jsonb_build_object('method','totp','timestamp',epoch_now-mfa_age)))::text,true);
end;
$fixture$;


insert into auth.sessions(id,user_id,aal,created_at,updated_at,not_after) values
 ('66000000-0000-4000-8000-000000000011','66000000-0000-4000-8000-000000000001','aal2',now(),now(),now()+interval '1 day'),
 ('66000000-0000-4000-8000-000000000012','66000000-0000-4000-8000-000000000002','aal2',now(),now(),now()+interval '1 day');
insert into ironknuckle_company_knowledge.publisher_grants(account_id,granted_at,valid_until)
 values ('66000000-0000-4000-8000-000000000001',now()-interval '1 day',now()+interval '1 day'),
 ('66000000-0000-4000-8000-000000000002',now()-interval '1 day',now()+interval '1 day');

select ok(not has_function_privilege('authenticated','ironknuckle_company_knowledge.publish_bulletin(uuid,bytea,bytea,uuid,text,bytea,bytea,boolean,boolean,boolean,text,text,text[],text,date,text,text,text,text,timestamptz)','EXECUTE')
 and not has_function_privilege('anon','ironknuckle_company_knowledge.publish_bulletin(uuid,bytea,bytea,uuid,text,bytea,bytea,boolean,boolean,boolean,text,text,text[],text,date,text,text,text,text,timestamptz)','EXECUTE')
 and not has_function_privilege('service_role','ironknuckle_company_knowledge.publish_bulletin(uuid,bytea,bytea,uuid,text,bytea,bytea,boolean,boolean,boolean,text,text,text[],text,date,text,text,text,text,timestamptz)','EXECUTE'),'browser and read service cannot publish');
select ok(has_function_privilege('ironknuckle_spec_publisher','ironknuckle_company_knowledge.prepare_bulletin_review(uuid)','EXECUTE')
 and has_function_privilege('ironknuckle_spec_publisher','ironknuckle_company_knowledge.publish_bulletin(uuid,bytea,bytea,uuid,text,bytea,bytea,boolean,boolean,boolean,text,text,text[],text,date,text,text,text,text,timestamptz)','EXECUTE')
 and has_function_privilege('ironknuckle_spec_publisher','ironknuckle_company_knowledge.revoke_bulletin(uuid,text)','EXECUTE'),'reuse existing restricted publisher role');
select ok(not has_table_privilege('ironknuckle_spec_publisher','ironknuckle_company_knowledge.bulletin_publications','SELECT,INSERT,UPDATE,DELETE')
 and not has_table_privilege('ironknuckle_spec_publisher','ironknuckle_company_knowledge.eligible_bulletin_references','SELECT')
 and not has_table_privilege('ironknuckle_spec_publisher','ironknuckle_company_knowledge.publication_events','SELECT,INSERT,UPDATE,DELETE'),'publisher cannot directly read/write ledger or bypass procedure');
set local request.jwt.claim.sub='';
set local request.jwt.claims='';
select throws_ok($q$select * from ironknuckle_company_knowledge.prepare_bulletin_review('66000000-0000-4000-8000-000000000005')$q$,'42501','Publication authority required','missing identity denied');
do $f$ begin perform pg_temp.fixture_publisher_claim('66000000-0000-4000-8000-000000000002','66000000-0000-4000-8000-000000000012');end $f$;
select throws_ok($q$select * from ironknuckle_company_knowledge.prepare_bulletin_review('66000000-0000-4000-8000-000000000005')$q$,'42501','Approved owned bulletin required','other granted publisher cannot review private source');
do $f$ begin perform pg_temp.fixture_publisher_claim('66000000-0000-4000-8000-000000000001','66000000-0000-4000-8000-000000000011', 'aal2', 601);end $f$;
select throws_ok($q$select * from ironknuckle_company_knowledge.prepare_bulletin_review('66000000-0000-4000-8000-000000000005')$q$,'42501','Current recent MFA session required','stale MFA denied');
do $f$ begin perform pg_temp.fixture_publisher_claim('66000000-0000-4000-8000-000000000001','66000000-0000-4000-8000-000000000011');end $f$;
create temp table bulletin_snapshot as select * from ironknuckle_company_knowledge.prepare_bulletin_review('66000000-0000-4000-8000-000000000005');
select ok((select octet_length(master_digest)=32 and octet_length(source_digest)=32 and source_object_id='66000000-0000-4000-8000-000000000006' and source_object_version='66000000-0000-4000-8000-000000000007' from bulletin_snapshot),'prepared exact owned original version');

-- Only fixture metadata is synthetic. Real Storage-byte mutation is tested
-- separately with the disposable local API.
create function pg_temp.try_publish(rights boolean,scope_ok boolean,hash_matches boolean,fault text default 'P000100')
returns uuid language sql as $f$
 select ironknuckle_company_knowledge.publish_bulletin('66000000-0000-4000-8000-000000000005',master_digest,source_digest,source_object_id,source_object_version,
 pg_catalog.sha256(pg_catalog.convert_to('synthetic reviewed bytes','UTF8')),
 pg_catalog.sha256(pg_catalog.convert_to(case when hash_matches then 'synthetic reviewed bytes' else 'different bytes' end,'UTF8')),
 true,scope_ok,rights,'Synthetic rights basis','Mack',array[fault],'Synthetic reference','2000-01-01','Synthetic complete scope; verify vehicle',
 'Synthetic original summary','Synthetic source citation','https://www.nhtsa.gov/synthetic-fixture',now()+interval '1 day')
 from bulletin_snapshot;
$f$;
select throws_ok($q$select pg_temp.try_publish(false,true,true)$q$,'22023','Explicit accuracy, scope and distribution confirmations required','rights confirmation mandatory');
select throws_ok($q$select pg_temp.try_publish(true,false,true)$q$,'22023','Explicit accuracy, scope and distribution confirmations required','scope confirmation mandatory');
select throws_ok($q$select pg_temp.try_publish(true,true,false)$q$,'55000','Verified original bytes do not match reviewed bytes','different byte hashes denied');
select throws_ok($q$select pg_temp.try_publish(true,true,true,'P0001')$q$,'22023','Bulletin or original is not eligible for publication','unreviewed base code denied');
update storage.objects set version='66000000-0000-4000-8000-000000000008' where id='66000000-0000-4000-8000-000000000006';
select throws_ok($q$select pg_temp.try_publish(true,true,true)$q$,'55000','Review snapshot is stale; review current original and bulletin','same path, changed version requires new review');
update storage.objects set version='66000000-0000-4000-8000-000000000007' where id='66000000-0000-4000-8000-000000000006';
update public.bulletin_intelligence set reviewer_notes='Changed fixture' where id='66000000-0000-4000-8000-000000000005';
select throws_ok($q$select pg_temp.try_publish(true,true,true)$q$,'55000','Review snapshot is stale; review current original and bulletin','changed review denies confirmation');
select is((select count(*) from ironknuckle_company_knowledge.bulletin_publications),0::bigint,'no failed release stored');
select is((select count(*) from ironknuckle_company_knowledge.publication_events),0::bigint,'no success event on failed publication');

grant ironknuckle_spec_publisher to postgres;
set local role ironknuckle_spec_publisher;
do $test$
declare snapshot record; released uuid; bytes bytea := pg_catalog.sha256(pg_catalog.convert_to('synthetic reviewed bytes','UTF8'));
begin
 select * into snapshot from ironknuckle_company_knowledge.prepare_bulletin_review('66000000-0000-4000-8000-000000000005');
 released:=ironknuckle_company_knowledge.publish_bulletin('66000000-0000-4000-8000-000000000005',snapshot.master_digest,snapshot.source_digest,
 snapshot.source_object_id,snapshot.source_object_version,bytes,bytes,true,true,true,
 'Synthetic private rights basis','Mack',array['P000100'],'Synthetic fixture','2000-01-01',
 'Synthetic scope; confirm applicability','Synthetic wording','Synthetic citation','https://www.nhtsa.gov/synthetic-fixture',now()+interval '1 day');
 perform pg_catalog.set_config('ironknuckle_test.bulletin_publication_id',released::text,true);
end $test$;
reset role;
select is((select count(*) from ironknuckle_company_knowledge.eligible_bulletin_references),1::bigint,'dedicated role published eligible reference');
select ok((select master_spec_id is null and master_review_id='66000000-0000-4000-8000-000000000005' and actor_id='66000000-0000-4000-8000-000000000001' and event_type='published'
 and release_snapshot->>'source_bytes_sha256' is not null and release_snapshot->>'source_object_version'='66000000-0000-4000-8000-000000000007'
 from ironknuckle_company_knowledge.publication_events),'same private journal records actor, bulletin, byte hash and source version');
do $f$ begin perform pg_temp.fixture_publisher_claim('66000000-0000-4000-8000-000000000002','66000000-0000-4000-8000-000000000012');end $f$;
set local role authenticated;
select is((select count(*) from public.company_library_references('Mack','P000100')),1::bigint,'separate paid account sees curated release only');
select is((select count(*) from public.technical_documents where id='66000000-0000-4000-8000-000000000004'),0::bigint,'release never grants original metadata');
reset role;
select throws_ok($q$select ironknuckle_company_knowledge.revoke_bulletin(current_setting('ironknuckle_test.bulletin_publication_id')::uuid,'Wrong owner')$q$,'42501','Owned current publication required','other publisher cannot withdraw');
update storage.objects set version='66000000-0000-4000-8000-000000000008' where id='66000000-0000-4000-8000-000000000006';
select is((select count(*) from ironknuckle_company_knowledge.eligible_bulletin_references),0::bigint,'storage version replacement with identical document metadata hides release');
do $f$ begin perform pg_temp.fixture_publisher_claim('66000000-0000-4000-8000-000000000001','66000000-0000-4000-8000-000000000011');end $f$;
set local role ironknuckle_spec_publisher;
do $test$ begin
 perform ironknuckle_company_knowledge.revoke_bulletin(current_setting('ironknuckle_test.bulletin_publication_id')::uuid,'Synthetic withdrawal');
end $test$;
reset role;
select is((select count(*) from ironknuckle_company_knowledge.publication_events),2::bigint,'audit keeps separate publish and revoke events even after original changes');
select ok((select revoked_at is not null from ironknuckle_company_knowledge.bulletin_publications),'withdrawal retains historical release');
update ironknuckle_company_knowledge.publisher_grants set revoked_at=now() where account_id='66000000-0000-4000-8000-000000000001';
select throws_ok($q$select * from ironknuckle_company_knowledge.prepare_bulletin_review('66000000-0000-4000-8000-000000000005')$q$,'42501','Publication authority required','grant revocation denies future publication');
delete from auth.sessions where id='66000000-0000-4000-8000-000000000011';
select throws_ok($q$select * from ironknuckle_company_knowledge.prepare_bulletin_review('66000000-0000-4000-8000-000000000005')$q$,'42501','Current recent MFA session required','deleted session denied');
select * from finish();
