-- Phase 1 replay smoke tests only. These check effective schema, not
-- independent Auth/API/Storage account isolation. Run on disposable local DB.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

select is(
  (select count(*)::integer from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relkind in ('r','p')
   and c.relname in ('architecture_connectors','architecture_controller_connections',
   'architecture_controllers','architecture_network_segments','architecture_power_distributions',
   'architecture_sources','bulletin_intelligence','case_attachments','case_reviews',
   'diagnostic_cases','diagnostic_fault_records','electrical_architectures',
   'ironknuckle_case_shares','knowledge_entries','oem_specification_records',
   'technical_documents','vehicle_configurations','vehicle_manufacturers','vehicle_platforms')),
  19, 'all 19 expected application tables exist after full migration replay');

select is(
  (select count(*)::integer from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relkind in ('r','p') and not c.relrowsecurity),
  0, 'all public application tables have row level security enabled');

select is(
  (select count(*)::integer from storage.buckets where id in ('ironknuckle-case-files','ironknuckle-technical-library') and not public),
  2, 'both application storage buckets are private');

select ok(
  not has_table_privilege('anon','public.ironknuckle_case_shares','SELECT,INSERT,UPDATE,DELETE')
  and not has_table_privilege('authenticated','public.ironknuckle_case_shares','SELECT,INSERT,UPDATE,DELETE'),
  'client roles cannot access the server-only share table');

select is(
  (select count(*)::integer from pg_indexes where schemaname='public' and tablename='ironknuckle_case_shares'
   and indexname in ('ironknuckle_case_shares_case_id_idx','ironknuckle_case_shares_owner_id_idx','ironknuckle_case_shares_expires_at_idx')),
  3, 'share indexes are restored by the historical and supplemental migrations');

select ok(
  exists(select 1 from pg_trigger where tgrelid='public.diagnostic_cases'::regclass and tgname='diagnostic_cases_sync_fault_records' and not tgisinternal and tgenabled='O'),
  'case-to-fault index synchronization trigger is installed');

select ok(
  not has_function_privilege('anon','public.sync_case_fault_records()','EXECUTE')
  and not has_function_privilege('authenticated','public.sync_case_fault_records()','EXECUTE'),
  'privileged synchronization function is not client-callable');

select ok(
  exists(select 1 from pg_trigger where tgrelid='public.oem_specification_records'::regclass and tgname='trg_enforce_oem_specification_approval' and not tgisinternal and tgenabled='O'),
  'OEM specification approval trigger is installed');

select ok(
  not has_function_privilege('anon','public.enforce_oem_specification_approval()','EXECUTE')
  and not has_function_privilege('authenticated','public.enforce_oem_specification_approval()','EXECUTE'),
  'OEM approval trigger function is not client-callable');

select * from finish();
rollback;
