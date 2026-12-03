-- IronKnuckle read-only database authorization baseline.
-- Run as an authorized database administrator. Results are operational metadata,
-- not proof of end-to-end authorization. Keep live results out of public git.
-- No application rows, credentials, JWTs, policy changes or DDL are requested.

begin read only;

select c.relname as relation,
       c.relrowsecurity as rls_enabled,
       (select count(*) from pg_policies p where p.schemaname='public' and p.tablename=c.relname) as policy_count,
       has_table_privilege('anon',c.oid,'SELECT') as anonymous_select_grant,
       has_table_privilege('authenticated',c.oid,'SELECT') as authenticated_select_grant,
       has_table_privilege('anon',c.oid,'TRUNCATE') as anonymous_truncate_grant,
       has_table_privilege('authenticated',c.oid,'TRUNCATE') as authenticated_truncate_grant,
       has_table_privilege('anon',c.oid,'TRIGGER') as anonymous_trigger_grant,
       has_table_privilege('authenticated',c.oid,'TRIGGER') as authenticated_trigger_grant
from pg_class c
where c.relnamespace='public'::regnamespace and c.relkind in ('r','p')
order by c.relname;

select tablename, policyname, roles, cmd, qual, with_check
from pg_policies where schemaname='public'
or (schemaname='storage' and tablename='objects')
order by schemaname, tablename, policyname;

select c.relname as relation, c.relkind, c.reloptions,
       has_table_privilege('anon',c.oid,'SELECT') as anonymous_select_grant,
       has_table_privilege('authenticated',c.oid,'SELECT') as authenticated_select_grant
from pg_class c where c.relnamespace='public'::regnamespace
and c.relkind in ('v','m') order by c.relname;

select p.proname, pg_get_function_identity_arguments(p.oid) as arguments,
       p.prosecdef as security_definer,
       has_function_privilege('anon',p.oid,'EXECUTE') as anonymous_execute,
       has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated_execute,
       p.proconfig
from pg_proc p where p.pronamespace='public'::regnamespace and p.prokind='f'
order by p.proname;

select id, public, file_size_limit, allowed_mime_types
from storage.buckets order by id;

-- Relationship consistency: aggregate counts only. A zero count does not prove
-- that an inconsistent future write is blocked.
select 'fault_case_owner_mismatch' as check_name, count(*) as mismatches
from public.diagnostic_fault_records f join public.diagnostic_cases c on c.id=f.case_id
where f.owner_id is distinct from c.owner_id
union all
select 'bulletin_document_owner_mismatch', count(*)
from public.bulletin_intelligence b join public.technical_documents d on d.id=b.document_id
where b.owner_id is distinct from d.owner_id
union all
select 'specification_document_owner_mismatch', count(*)
from public.oem_specification_records s join public.technical_documents d on d.id=s.source_document_id
where s.owner_id is distinct from d.owner_id;

rollback;
