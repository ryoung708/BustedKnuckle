-- Synthetic fixtures only; this file is concatenated AFTER the staging draft,
-- inside one transaction by commercial-database-replay.yml.
create extension if not exists pgtap with schema extensions;
select plan(23);

insert into auth.users(id,email) values
 ('11111111-0000-4000-8000-000000000001','publication-owner@example.invalid'),
 ('11111111-0000-4000-8000-000000000002','publication-other@example.invalid');

insert into public.technical_documents
 (id,owner_id,title,storage_path,original_name,mime_type,size_bytes,source_type,revision,extraction_status,extracted_at,extracted_text)
 values ('22222222-0000-4000-8000-000000000001','11111111-0000-4000-8000-000000000001',
 'Synthetic private source','synthetic/private.pdf','private.pdf','application/pdf',100,
 'oem_service_info','fixture-r1','extracted',now(),'PRIVATE SYNTHETIC TEXT');

insert into public.oem_specification_records
 (id,owner_id,status,manufacturer,system,measurement_name,minimum_value,maximum_value,unit,test_conditions,
 source_type,source_title,source_document_id,source_revision,source_excerpt,reviewed_at)
values
 ('33333333-0000-4000-8000-000000000001','11111111-0000-4000-8000-000000000001',
 'approved','Synthetic','Fixture system','Fixture measurement',1,2,'V','Synthetic private conditions',
 'technical_library','Synthetic private source','22222222-0000-4000-8000-000000000001','fixture-r1','PRIVATE SYNTHETIC EXCERPT',now()),
 ('33333333-0000-4000-8000-000000000002','11111111-0000-4000-8000-000000000001',
 'candidate','Synthetic','Fixture system','Unapproved measurement',1,2,'V','Synthetic private conditions',
 'technical_library','Synthetic private source','22222222-0000-4000-8000-000000000001','fixture-r1','PRIVATE SYNTHETIC EXCERPT',now()),
 ('33333333-0000-4000-8000-000000000003','11111111-0000-4000-8000-000000000001',
 'approved','Synthetic','Fixture system','Approved, not released',1,2,'V','Synthetic private conditions',
 'technical_library','Synthetic private source','22222222-0000-4000-8000-000000000001','fixture-r1','PRIVATE SYNTHETIC EXCERPT',now());

select is((select count(*) from public.company_specification_lookup),0::bigint,'approval alone does not publish');
insert into ironknuckle_company_knowledge.specification_publications
 (id,master_spec_id,master_digest,source_digest,reviewer_id,distribution_basis,release_label,release_scope,release_conditions,release_citation,approved_at,valid_until)
select case when s.status='candidate' then '44444444-0000-4000-8000-000000000002'::uuid else '44444444-0000-4000-8000-000000000001'::uuid end,
 s.id,sha256(convert_to(to_jsonb(s)::text,'UTF8')),sha256(convert_to(to_jsonb(d)::text,'UTF8')),
 '11111111-0000-4000-8000-000000000001','SYNTHETIC PRIVATE RIGHTS EVIDENCE',
 'Reviewed fixture','Synthetic vehicle scope','Synthetic reviewed conditions','Synthetic reviewed citation',now(),now()+interval '1 day'
from public.oem_specification_records s join public.technical_documents d on d.id=s.source_document_id
where s.id in ('33333333-0000-4000-8000-000000000001','33333333-0000-4000-8000-000000000002');

select is((select count(*) from public.company_specification_lookup),1::bigint,'only approved and released current records visible');
select is((select count(*) from public.company_specification_lookup where publication_id='44444444-0000-4000-8000-000000000002'),0::bigint,'candidate cannot publish even with a publication row');
select is((select minimum_value from public.company_specification_lookup),1::numeric,'numeric value comes from canonical master');
select is((select array_agg(column_name::text order by ordinal_position) from information_schema.columns where table_schema='public' and table_name='company_specification_lookup'),
 array['publication_id','release_label','release_scope','release_conditions','release_citation','minimum_value','maximum_value','nominal_value','unit']::text[],'strict projection excludes private and raw fields');
select ok(not has_table_privilege('anon','public.company_specification_lookup','SELECT'), 'anonymous deny');
select ok(not has_table_privilege('authenticated','public.company_specification_lookup','SELECT,INSERT,UPDATE,DELETE'), 'all browser-role access denied');
select ok(not has_schema_privilege('authenticated','ironknuckle_company_knowledge','USAGE') and not has_schema_privilege('anon','ironknuckle_company_knowledge','USAGE'),'private publication schema inaccessible');
select ok(not has_table_privilege('authenticated','ironknuckle_company_knowledge.specification_publications','SELECT,INSERT,UPDATE,DELETE'),'customer cannot access publication rights records');
select ok(has_table_privilege('service_role','public.company_specification_lookup','SELECT') and not has_table_privilege('service_role','public.company_specification_lookup','INSERT,UPDATE,DELETE'),'service read only on view');
select ok(not has_table_privilege('service_role','ironknuckle_company_knowledge.specification_publications','INSERT,UPDATE,DELETE'),'service reader cannot publish');
set local role service_role;
select is((select count(*) from public.company_specification_lookup),1::bigint,'real service role can query released projection');
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '11111111-0000-4000-8000-000000000002';
select is((select count(*) from public.oem_specification_records where id='33333333-0000-4000-8000-000000000001'),0::bigint,'other account cannot read master');
select is((select count(*) from public.technical_documents where id='22222222-0000-4000-8000-000000000001'),0::bigint,'other account cannot read source');
reset role;

-- Changed extraction, even with the same displayed revision and timestamps,
-- must not silently transfer the prior rights/review authorization.
update public.technical_documents set extracted_text='Changed private extraction' where id='22222222-0000-4000-8000-000000000001';
select is((select count(*) from public.company_specification_lookup),0::bigint,'source edit invalidates release');
update public.technical_documents set extracted_text='PRIVATE SYNTHETIC TEXT' where id='22222222-0000-4000-8000-000000000001';
update public.oem_specification_records set minimum_value=1.5 where id='33333333-0000-4000-8000-000000000001';
select is((select count(*) from public.company_specification_lookup),0::bigint,'master edit invalidates release');
-- A privileged fixture re-authorizes the current hashes; do not use as a real publication workflow.
update ironknuckle_company_knowledge.specification_publications p
set master_digest=sha256(convert_to(to_jsonb(s)::text,'UTF8')),source_digest=sha256(convert_to(to_jsonb(d)::text,'UTF8')),
 approved_at=now()-interval '2 days', valid_until=now()+interval '1 day'
from public.oem_specification_records s join public.technical_documents d on d.id=s.source_document_id
where p.master_spec_id=s.id and p.id='44444444-0000-4000-8000-000000000001';
select is((select count(*) from public.company_specification_lookup),1::bigint,'current explicitly reviewed hashes restore eligibility');
update ironknuckle_company_knowledge.specification_publications set valid_until=now()-interval '1 day' where id='44444444-0000-4000-8000-000000000001';
select is((select count(*) from public.company_specification_lookup),0::bigint,'expired release invisible');
update ironknuckle_company_knowledge.specification_publications set valid_until=now()+interval '1 day' where id='44444444-0000-4000-8000-000000000001';
select is((select count(*) from public.company_specification_lookup),1::bigint,'expiry-only positive control');
update ironknuckle_company_knowledge.specification_publications set valid_until=now()+interval '1 day',revoked_at=now() where id='44444444-0000-4000-8000-000000000001';
select is((select count(*) from public.company_specification_lookup),0::bigint,'revoked release invisible');
-- Separate public-source branch: exact reviewed revision and no linked private document.
insert into public.oem_specification_records
 (id,owner_id,status,manufacturer,system,measurement_name,nominal_value,unit,test_conditions,
 source_type,source_title,source_url,source_revision,source_excerpt,reviewed_at)
values ('33333333-0000-4000-8000-000000000004','11111111-0000-4000-8000-000000000001',
 'approved','Synthetic','Fixture system','Public fixture',3,'V','Synthetic private conditions',
 'oem_public','Synthetic public source','https://example.invalid/fixture','fixture-r1','SYNTHETIC EXCERPT',now());
insert into ironknuckle_company_knowledge.specification_publications
 (id,master_spec_id,master_digest,reviewer_id,distribution_basis,release_label,release_scope,release_conditions,release_citation,approved_at,valid_until)
select '44444444-0000-4000-8000-000000000004',s.id,sha256(convert_to(to_jsonb(s)::text,'UTF8')),
 '11111111-0000-4000-8000-000000000001','SYNTHETIC PRIVATE RIGHTS EVIDENCE',
 'Public fixture','Synthetic scope','Synthetic conditions','Synthetic publisher citation',now(),now()+interval '1 day'
from public.oem_specification_records s where s.id='33333333-0000-4000-8000-000000000004';
select is((select count(*) from public.company_specification_lookup),1::bigint,'approved public sourced numeric release works');
select is((select nominal_value from public.company_specification_lookup),3::numeric,'public source nominal value comes from canonical record');
update public.oem_specification_records set source_revision='fixture-r2' where id='33333333-0000-4000-8000-000000000004';
select is((select count(*) from public.company_specification_lookup),0::bigint,'changed public source revision invalidates approval');
select * from finish();
