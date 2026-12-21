-- STAGING DRAFT ONLY. Do not install on the live project. This is replayed
-- with synthetic accounts in the existing disposable commercial CI stack.
-- Authoritative records for the existing backend entitlement contract.
create schema ironknuckle_access;
revoke all on schema ironknuckle_access from public, anon, authenticated, service_role;
grant usage on schema ironknuckle_access to authenticated;

create table ironknuckle_access.account_entitlements (
 account_id uuid primary key references auth.users(id) on delete cascade,
 plan text not null check (plan in ('free','pro','shop')),
 status text not null check (status in ('active','trialing','past_due','unpaid','canceled','incomplete','incomplete_expired','paused')),
 valid_until timestamptz not null check (isfinite(valid_until)),
 features text[] not null default '{}',
 check (array_position(features,null) is null and features <@ array[
  'fault_lookup','dcc_guided','wiringhound_guided','fault_correlation','academy','virtual_workshop',
  'technical_library','case_vault','oem_specifications','shop_sharing','shop_administration'
 ]::text[])
);

create table ironknuckle_access.founder_grants (
 account_id uuid primary key references auth.users(id) on delete cascade,
 status text not null check (status in ('active','revoked'))
);
alter table ironknuckle_access.account_entitlements enable row level security;
alter table ironknuckle_access.founder_grants enable row level security;
revoke all on ironknuckle_access.account_entitlements, ironknuckle_access.founder_grants
 from public, anon, authenticated, service_role;
-- No client policies, no commercial provisioning API, no user-editable
-- plan/role metadata and no real founder identity. Trusted provisioning and
-- auditing must be implemented/reviewed before release.

-- This single narrow definer function is in a non-API schema. It reads only
-- the authenticated actor's current grant, has no caller-supplied account
-- parameter, returns one boolean and cannot write anything. Every decision
-- rereads grant state; no subscription or founder authority from JWT metadata.
create function ironknuckle_access.can_use_technical_library()
returns boolean
language sql stable security definer set search_path = ''
as $$
 select coalesce(
  (select auth.uid()) is not null
  and (select auth.jwt()->>'is_anonymous') = 'false'
  and (select auth.jwt()->>'role') = 'authenticated'
  and (
   exists (select 1 from ironknuckle_access.founder_grants f
    where f.account_id = (select auth.uid()) and f.status = 'active')
   or exists (select 1 from ironknuckle_access.account_entitlements e
    where e.account_id = (select auth.uid())
      and e.plan in ('pro','shop') and e.status in ('active','trialing')
      and e.valid_until > now() and 'technical_library' = any(e.features))
  ), false);
$$;
revoke all on function ironknuckle_access.can_use_technical_library() from public, anon, authenticated, service_role;
grant execute on function ironknuckle_access.can_use_technical_library() to authenticated;

-- Optional UI projection: the interactive client may ASK whether its own
-- library tools are enabled, but cannot enforce or grant a paid entitlement.
create function public.technical_library_access()
returns boolean
language sql stable security invoker set search_path = ''
as $$ select ironknuckle_access.can_use_technical_library(); $$;
revoke all on function public.technical_library_access() from public, anon, authenticated, service_role;
grant execute on function public.technical_library_access() to authenticated;

-- Existing permissive owner policies remain mandatory. Restrictive policies
-- add paid authorization to new/changed personal records, not merely UI.
-- Existing owner reads/downloads/deletion remain available after downgrade.
create policy "Library entitlement for document creation"
 on public.technical_documents as restrictive for insert to authenticated
 with check ((select ironknuckle_access.can_use_technical_library()));
create policy "Library entitlement for document updates"
 on public.technical_documents as restrictive for update to authenticated
 using ((select ironknuckle_access.can_use_technical_library()))
 with check ((select ironknuckle_access.can_use_technical_library()));

create policy "Library entitlement and parent for new bulletin analysis"
 on public.bulletin_intelligence as restrictive for insert to authenticated
 with check (
  (select ironknuckle_access.can_use_technical_library()) and exists (
   select 1 from public.technical_documents d
   where d.id = bulletin_intelligence.document_id and d.owner_id = (select auth.uid())
  )
 );
create policy "Library entitlement and parent for changed bulletin analysis"
 on public.bulletin_intelligence as restrictive for update to authenticated
 using ((select ironknuckle_access.can_use_technical_library()) and exists (
  select 1 from public.technical_documents d where d.id = bulletin_intelligence.document_id
    and d.owner_id = (select auth.uid())
 ))
 with check ((select ironknuckle_access.can_use_technical_library()) and exists (
  select 1 from public.technical_documents d where d.id = bulletin_intelligence.document_id
    and d.owner_id = (select auth.uid())
 ));

-- Restrict only mutations to the technical-library bucket; Case Vault and
-- other buckets remain subject to their own existing owner policies.
create policy "Library entitlement for storage uploads"
 on storage.objects as restrictive for insert to authenticated
 with check (bucket_id is distinct from 'ironknuckle-technical-library' or
  (select ironknuckle_access.can_use_technical_library()));
create policy "Library entitlement for storage updates"
 on storage.objects as restrictive for update to authenticated
 using (bucket_id is distinct from 'ironknuckle-technical-library' or
  (select ironknuckle_access.can_use_technical_library()))
 with check (bucket_id is distinct from 'ironknuckle-technical-library' or
  (select ironknuckle_access.can_use_technical_library()));
