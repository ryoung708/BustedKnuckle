-- Synthetic administrative fixtures, in a transaction rolled back by CI.
create extension if not exists pgtap with schema extensions;
select plan(38);
insert into auth.users(id,email) values
 ('11111111-0000-4000-8000-000000000001','publisher-owner@example.invalid'),
 ('11111111-0000-4000-8000-000000000002','publisher-other@example.invalid'),
 ('11111111-0000-4000-8000-000000000003','publisher-expired@example.invalid');

-- Real Auth-session rows; no passwords, tokens, real credentials or users.
insert into auth.sessions(id,user_id,aal,created_at,updated_at,not_after)
values
 ('55555555-0000-4000-8000-000000000001','11111111-0000-4000-8000-000000000001','aal2',now(),now(),now()+interval '1 day'),
 ('55555555-0000-4000-8000-000000000002','11111111-0000-4000-8000-000000000002','aal2',now(),now(),now()+interval '1 day'),
 ('55555555-0000-4000-8000-000000000003','11111111-0000-4000-8000-000000000003','aal2',now(),now(),now()+interval '1 day'),
 ('55555555-0000-4000-8000-000000000004','11111111-0000-4000-8000-000000000001','aal1',now(),now(),now()+interval '1 day'),
 ('55555555-0000-4000-8000-000000000005','11111111-0000-4000-8000-000000000001','aal2',now(),now(),now()-interval '1 minute');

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

insert into ironknuckle_company_knowledge.publisher_grants(account_id,granted_at,valid_until)
values ('11111111-0000-4000-8000-000000000001',now()-interval '1 day',now()+interval '1 day'),
 ('11111111-0000-4000-8000-000000000002',now()-interval '1 day',now()+interval '1 day'),
 ('11111111-0000-4000-8000-000000000003',now()-interval '2 days',now()-interval '1 day');

insert into public.technical_documents
 (id,owner_id,title,storage_path,original_name,mime_type,size_bytes,source_type,revision,extraction_status,extracted_at,extracted_text)
 values ('22222222-0000-4000-8000-000000000001','11111111-0000-4000-8000-000000000001',
 'Synthetic source','synthetic/publisher.pdf','publisher.pdf','application/pdf',100,
 'oem_service_info','fixture-r1','extracted',now(),'SYNTHETIC PRIVATE EXTRACT');

insert into public.oem_specification_records
 (id,owner_id,status,manufacturer,system,measurement_name,minimum_value,maximum_value,unit,test_conditions,
 source_type,source_title,source_document_id,source_revision,source_excerpt,reviewed_at)
values
 ('33333333-0000-4000-8000-000000000001','11111111-0000-4000-8000-000000000001',
 'approved','Synthetic','Fixture system','Fixture measurement',1,2,'V','Synthetic private conditions',
 'technical_library','Synthetic source','22222222-0000-4000-8000-000000000001','fixture-r1','SYNTHETIC PRIVATE EXCERPT',now()),
 ('33333333-0000-4000-8000-000000000002','11111111-0000-4000-8000-000000000001',
 'candidate','Synthetic','Fixture system','Candidate measurement',1,2,'V','Synthetic private conditions',
 'technical_library','Synthetic source','22222222-0000-4000-8000-000000000001','fixture-r1','SYNTHETIC PRIVATE EXCERPT',now());

select ok(not has_schema_privilege('authenticated','ironknuckle_company_knowledge','USAGE'),'browser cannot access publisher schema');
select ok(not has_function_privilege('authenticated','ironknuckle_company_knowledge.publish_specification(uuid,bytea,bytea,boolean,boolean,boolean,text,text,text,text,text,timestamptz)','EXECUTE')
  and not has_function_privilege('anon','ironknuckle_company_knowledge.publish_specification(uuid,bytea,bytea,boolean,boolean,boolean,text,text,text,text,text,timestamptz)','EXECUTE'),
 'no browser publication function access');
select ok(not has_function_privilege('service_role','ironknuckle_company_knowledge.publish_specification(uuid,bytea,bytea,boolean,boolean,boolean,text,text,text,text,text,timestamptz)','EXECUTE')
  and not has_function_privilege('service_role','ironknuckle_company_knowledge.revoke_specification(uuid,text)','EXECUTE'),
 'customer read service cannot publish or withdraw');
select ok(has_function_privilege('ironknuckle_spec_publisher','ironknuckle_company_knowledge.prepare_specification_review(uuid)','EXECUTE')
  and has_function_privilege('ironknuckle_spec_publisher','ironknuckle_company_knowledge.publish_specification(uuid,bytea,bytea,boolean,boolean,boolean,text,text,text,text,text,timestamptz)','EXECUTE')
  and has_function_privilege('ironknuckle_spec_publisher','ironknuckle_company_knowledge.revoke_specification(uuid,text)','EXECUTE'),
 'dedicated publisher can execute only designated entry points');
select ok(not has_table_privilege('ironknuckle_spec_publisher','ironknuckle_company_knowledge.specification_publications','SELECT,INSERT,UPDATE,DELETE')
  and not has_table_privilege('ironknuckle_spec_publisher','ironknuckle_company_knowledge.publisher_grants','SELECT,INSERT,UPDATE,DELETE')
  and not has_table_privilege('ironknuckle_spec_publisher','ironknuckle_company_knowledge.publication_events','SELECT,INSERT,UPDATE,DELETE'),
 'publisher cannot directly modify release, grant or event tables');
select ok(not has_table_privilege('service_role','ironknuckle_company_knowledge.publication_events','SELECT,INSERT,UPDATE,DELETE')
  and not has_table_privilege('authenticated','ironknuckle_company_knowledge.publication_events','SELECT,INSERT,UPDATE,DELETE'),
 'customer roles cannot access private event journal');
select ok((select not rolcanlogin and not rolbypassrls from pg_catalog.pg_roles where rolname='ironknuckle_spec_publisher'),'publisher role has no login or RLS bypass');

select ok(not has_function_privilege('authenticated','ironknuckle_company_knowledge.verify_publisher_session()','EXECUTE')
  and not has_function_privilege('service_role','ironknuckle_company_knowledge.verify_publisher_session()','EXECUTE'),
 'browser and read service cannot enter administrative preflight');
set local request.jwt.claim.sub = '';
set local request.jwt.claims = '';
select throws_ok($q$select * from ironknuckle_company_knowledge.prepare_specification_review('33333333-0000-4000-8000-000000000001')$q$,
 '42501','Publication authority required','anonymous request denied');
do $fixture$ begin perform pg_temp.fixture_publisher_claim('11111111-0000-4000-8000-000000000003','55555555-0000-4000-8000-000000000003'); end $fixture$;
select throws_ok($q$select * from ironknuckle_company_knowledge.prepare_specification_review('33333333-0000-4000-8000-000000000001')$q$,
 '42501','Publication authority required','expired administrative grant denied');
do $fixture$ begin perform pg_temp.fixture_publisher_claim('11111111-0000-4000-8000-000000000002','55555555-0000-4000-8000-000000000002'); end $fixture$;
select throws_ok($q$select * from ironknuckle_company_knowledge.prepare_specification_review('33333333-0000-4000-8000-000000000001')$q$,
 '42501','Approved owned specification required','even another granted publisher cannot review owner master');
do $fixture$ begin perform pg_temp.fixture_publisher_claim('11111111-0000-4000-8000-000000000001','55555555-0000-4000-8000-000000000001'); end $fixture$;
select throws_ok($q$select * from ironknuckle_company_knowledge.prepare_specification_review('33333333-0000-4000-8000-000000000002')$q$,
 '42501','Approved owned specification required','candidate not eligible for review');
do $fixture$ begin perform pg_temp.fixture_publisher_claim('11111111-0000-4000-8000-000000000001','55555555-0000-4000-8000-000000000001'); end $fixture$;
select is(ironknuckle_company_knowledge.verify_publisher_session(),true,'verified active owner session and grant accepted');
do $fixture$ begin perform pg_temp.fixture_publisher_claim('11111111-0000-4000-8000-000000000001','55555555-0000-4000-8000-000000000002'); end $fixture$;
select throws_ok($q$select ironknuckle_company_knowledge.verify_publisher_session()$q$,'42501','Current recent MFA session required','session belongs to another account');
do $fixture$ begin perform pg_temp.fixture_publisher_claim('11111111-0000-4000-8000-000000000001','55555555-0000-4000-8000-000000000009'); end $fixture$;
select throws_ok($q$select ironknuckle_company_knowledge.verify_publisher_session()$q$,'42501','Current recent MFA session required','deleted or missing Auth session denied');
do $fixture$ begin perform pg_temp.fixture_publisher_claim('11111111-0000-4000-8000-000000000001','55555555-0000-4000-8000-000000000004'); end $fixture$;
select throws_ok($q$select ironknuckle_company_knowledge.verify_publisher_session()$q$,'42501','Current recent MFA session required','database session assurance is insufficient');
do $fixture$ begin perform pg_temp.fixture_publisher_claim('11111111-0000-4000-8000-000000000001','55555555-0000-4000-8000-000000000005'); end $fixture$;
select throws_ok($q$select ironknuckle_company_knowledge.verify_publisher_session()$q$,'42501','Current recent MFA session required','elapsed session deadline denied');
do $fixture$ begin perform pg_temp.fixture_publisher_claim('11111111-0000-4000-8000-000000000001','55555555-0000-4000-8000-000000000001', 'aal1'); end $fixture$;
select throws_ok($q$select ironknuckle_company_knowledge.verify_publisher_session()$q$,'42501','Current recent MFA session required','single factor token denied');
do $fixture$ begin perform pg_temp.fixture_publisher_claim('11111111-0000-4000-8000-000000000001','55555555-0000-4000-8000-000000000001', 'aal2', 601); end $fixture$;
select throws_ok($q$select ironknuckle_company_knowledge.verify_publisher_session()$q$,'42501','Current recent MFA session required','stale TOTP requires reauthentication');
do $fixture$ begin perform pg_temp.fixture_publisher_claim('11111111-0000-4000-8000-000000000001','55555555-0000-4000-8000-000000000001', 'aal2', 0, -1); end $fixture$;
select throws_ok($q$select ironknuckle_company_knowledge.verify_publisher_session()$q$,'42501','Current recent MFA session required','expired access token denied');
do $fixture$ begin perform pg_temp.fixture_publisher_claim('11111111-0000-4000-8000-000000000001','55555555-0000-4000-8000-000000000001'); end $fixture$;
create temp table fixture_review as
 select * from ironknuckle_company_knowledge.prepare_specification_review('33333333-0000-4000-8000-000000000001');
select ok((select octet_length(master_digest)=32 and octet_length(source_digest)=32 and source_revision='fixture-r1' from fixture_review),'review captures exact master and source fingerprints');
select throws_ok($q$select ironknuckle_company_knowledge.publish_specification('33333333-0000-4000-8000-000000000001',master_digest,source_digest,true,true,false,'synthetic rights','fixture','scope','conditions','citation',now()+interval '1 day') from fixture_review$q$,
 '22023','Explicit accuracy, scope and distribution confirmations required','rights must be explicitly confirmed');
select throws_ok($q$select ironknuckle_company_knowledge.publish_specification('33333333-0000-4000-8000-000000000001',master_digest,source_digest,true,false,true,'synthetic rights','fixture','scope','conditions','citation',now()+interval '1 day') from fixture_review$q$,
 '22023','Explicit accuracy, scope and distribution confirmations required','scope must be explicitly confirmed');
select throws_ok($q$select ironknuckle_company_knowledge.publish_specification('33333333-0000-4000-8000-000000000001',master_digest,source_digest,true,true,true,'synthetic rights','fixture','scope','conditions','citation','infinity') from fixture_review$q$,
 '22023','Finite future publication expiration required','unbounded rights authorization denied');

update public.technical_documents set extracted_text='EDITED SYNTHETIC EXTRACT' where id='22222222-0000-4000-8000-000000000001';
select throws_ok($q$select ironknuckle_company_knowledge.publish_specification('33333333-0000-4000-8000-000000000001',master_digest,source_digest,true,true,true,'synthetic rights','fixture','scope','conditions','citation',now()+interval '1 day') from fixture_review$q$,
 '55000','Review snapshot is stale; review the current source and specification','source edit between review and confirmation denied');
update public.technical_documents set extracted_text='SYNTHETIC PRIVATE EXTRACT' where id='22222222-0000-4000-8000-000000000001';
update public.oem_specification_records set minimum_value=1.5 where id='33333333-0000-4000-8000-000000000001';
select throws_ok($q$select ironknuckle_company_knowledge.publish_specification('33333333-0000-4000-8000-000000000001',master_digest,source_digest,true,true,true,'synthetic rights','fixture','scope','conditions','citation',now()+interval '1 day') from fixture_review$q$,
 '55000','Review snapshot is stale; review the current source and specification','master edit between review and confirmation denied');
update public.technical_documents set revision='fixture-r2' where id='22222222-0000-4000-8000-000000000001';
select throws_ok($q$select ironknuckle_company_knowledge.publish_specification('33333333-0000-4000-8000-000000000001',master_digest,source_digest,true,true,true,'synthetic rights','fixture','scope','conditions','citation',now()+interval '1 day') from ironknuckle_company_knowledge.prepare_specification_review('33333333-0000-4000-8000-000000000001')$q$,
 '22023','Specification or source is not eligible for publication','revision mismatch fails existing eligibility predicate');
select is((select count(*) from ironknuckle_company_knowledge.specification_publications),0::bigint,'failed publication rolls back release insert');
select is((select count(*) from ironknuckle_company_knowledge.publication_events),0::bigint,'failed publication produces no success event');
update public.technical_documents set revision='fixture-r1' where id='22222222-0000-4000-8000-000000000001';

-- The actual dedicated role cannot read private rows but can invoke guarded
-- procedures. The test-only role grant and claim are rolled back with fixtures.
grant ironknuckle_spec_publisher to postgres;
set local role ironknuckle_spec_publisher;
do $test$
declare reviewed record; released uuid;
begin
 select * into reviewed from ironknuckle_company_knowledge.prepare_specification_review('33333333-0000-4000-8000-000000000001');
 released := ironknuckle_company_knowledge.publish_specification('33333333-0000-4000-8000-000000000001',
 reviewed.master_digest,reviewed.source_digest,true,true,true,'SYNTHETIC PRIVATE RIGHTS BASIS',
 'Fixture','Synthetic complete scope','Synthetic tested conditions','Synthetic reviewed citation',now()+interval '1 day');
 perform pg_catalog.set_config('ironknuckle_test.publication_id',released::text,true);
end $test$;
reset role;
select is((select minimum_value from public.company_specification_lookup),1.5::numeric,'dedicated role published reviewed canonical value');
select is((select count(*) from ironknuckle_company_knowledge.publication_events where event_type='published' and actor_id='11111111-0000-4000-8000-000000000001'),1::bigint,'publish records trusted actor and event atomically');
select ok((select release_snapshot->>'distribution_basis'='SYNTHETIC PRIVATE RIGHTS BASIS' and release_snapshot->>'master_digest' is not null
 from ironknuckle_company_knowledge.publication_events where event_type='published'),'audit preserves private rights basis and exact master fingerprint');
do $fixture$ begin perform pg_temp.fixture_publisher_claim('11111111-0000-4000-8000-000000000002','55555555-0000-4000-8000-000000000002'); end $fixture$;
select throws_ok($q$select ironknuckle_company_knowledge.revoke_specification(current_setting('ironknuckle_test.publication_id')::uuid,'Wrong owner')$q$,
 '42501','Owned current publication required','other publisher cannot revoke owner release');
do $fixture$ begin perform pg_temp.fixture_publisher_claim('11111111-0000-4000-8000-000000000001','55555555-0000-4000-8000-000000000001'); end $fixture$;
set local role ironknuckle_spec_publisher;
do $test$ begin
 perform ironknuckle_company_knowledge.revoke_specification(current_setting('ironknuckle_test.publication_id')::uuid,'Synthetic rights withdrawal');
end $test$;
reset role;
select is((select count(*) from public.company_specification_lookup),0::bigint,'withdrawal immediately removes customer projection');
select is((select count(*) from ironknuckle_company_knowledge.publication_events),2::bigint,'publication and revocation both retained');
select ok((select revoked_at is not null from ironknuckle_company_knowledge.specification_publications where id=current_setting('ironknuckle_test.publication_id')::uuid),'withdrawal retains revoked release evidence');
update ironknuckle_company_knowledge.publisher_grants set revoked_at=now() where account_id='11111111-0000-4000-8000-000000000001';
select throws_ok($q$select * from ironknuckle_company_knowledge.prepare_specification_review('33333333-0000-4000-8000-000000000001')$q$,
 '42501','Publication authority required','revoked administrative authority denied');
do $fixture$ begin perform pg_temp.fixture_publisher_claim('11111111-0000-4000-8000-000000000001','55555555-0000-4000-8000-000000000001'); end $fixture$;
delete from auth.sessions where id='55555555-0000-4000-8000-000000000001';
select throws_ok($q$select * from ironknuckle_company_knowledge.prepare_specification_review('33333333-0000-4000-8000-000000000001')$q$,'42501','Current recent MFA session required','sign-out invalidates even previously accepted token context');
select * from finish();
