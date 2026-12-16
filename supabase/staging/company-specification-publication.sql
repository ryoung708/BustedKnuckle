-- STAGING DRAFT ONLY. Not a production migration; replayed in a rolled-back
-- local integration test. No real approvals, reader grants, or source data.
create schema ironknuckle_company_knowledge;
revoke all on schema ironknuckle_company_knowledge from public, anon, authenticated, service_role;
grant usage on schema ironknuckle_company_knowledge to service_role;

-- One private publication authorization per current release. This is not a
-- second specification library: the canonical numerical values remain in the
-- owner-scoped master record. Curated customer wording is separately reviewed.
create table ironknuckle_company_knowledge.specification_publications (
  id uuid primary key default gen_random_uuid(),
  master_spec_id uuid not null references public.oem_specification_records(id) on delete cascade,
  master_digest bytea not null check (octet_length(master_digest)=32),
  source_digest bytea check (octet_length(source_digest)=32),
  reviewer_id uuid not null references auth.users(id),
  distribution_basis text not null check (length(btrim(distribution_basis)) between 1 and 4000),
  release_label text not null check (length(btrim(release_label)) between 1 and 200),
  release_scope text not null check (length(btrim(release_scope)) between 1 and 1000),
  release_conditions text not null check (length(btrim(release_conditions)) between 1 and 1000),
  release_citation text not null check (length(btrim(release_citation)) between 1 and 300),
  approved_at timestamptz not null,
  valid_until timestamptz not null,
  revoked_at timestamptz,
  check (isfinite(approved_at) and isfinite(valid_until) and valid_until > approved_at),
  check (revoked_at is null or (isfinite(revoked_at) and revoked_at >= approved_at))
);
create unique index specification_publications_one_current
  on ironknuckle_company_knowledge.specification_publications(master_spec_id)
  where revoked_at is null;
create index specification_publications_reviewer
  on ironknuckle_company_knowledge.specification_publications(reviewer_id);
alter table ironknuckle_company_knowledge.specification_publications enable row level security;
revoke all on ironknuckle_company_knowledge.specification_publications from public, anon, authenticated, service_role;
-- No client policies and no service-role write grants. A future audited,
-- restricted publisher must verify authority and distribution rights first.
grant select on ironknuckle_company_knowledge.specification_publications to service_role;

-- Server-only read view. No private IDs, document URLs, source excerpts,
-- source notes, rights evidence, extracted text, or raw applicability JSON.
-- Curated scope/conditions must preserve ALL relevant vehicle and test limits.
-- Numeric-only first increment; no automatic diagnostic pass/fail integration.
create view public.company_specification_lookup
with (security_invoker=true, security_barrier=true) as
select p.id as publication_id, p.release_label, p.release_scope,
       p.release_conditions, p.release_citation,
       s.minimum_value, s.maximum_value, s.nominal_value, s.unit
from ironknuckle_company_knowledge.specification_publications p
join public.oem_specification_records s on s.id=p.master_spec_id
left join public.technical_documents d on d.id=s.source_document_id
where p.revoked_at is null
  and p.approved_at <= now() and p.valid_until > now()
  and s.status='approved' and s.reviewed_at is not null
  and nullif(btrim(s.source_revision),'') is not null
  and nullif(btrim(s.unit),'') is not null and length(s.unit)<=32
  and (s.minimum_value is not null or s.maximum_value is not null or s.nominal_value is not null)
  and (s.minimum_value is null or s.minimum_value::text not in ('NaN','Infinity','-Infinity'))
  and (s.maximum_value is null or s.maximum_value::text not in ('NaN','Infinity','-Infinity'))
  and (s.nominal_value is null or s.nominal_value::text not in ('NaN','Infinity','-Infinity'))
  and (s.minimum_value is null or s.maximum_value is null or s.minimum_value <= s.maximum_value)
  and (s.nominal_value is null or s.minimum_value is null or s.nominal_value >= s.minimum_value)
  and (s.nominal_value is null or s.maximum_value is null or s.nominal_value <= s.maximum_value)
  and p.master_digest=pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.to_jsonb(s)::text,'UTF8'))
  and (
    (s.source_type='oem_public' and s.source_url ~* '^https://' and s.source_document_id is null and p.source_digest is null)
    or
    (s.source_type='technical_library' and d.owner_id=s.owner_id
      and d.source_type in ('oem_service_info','oem_bulletin')
      and d.extraction_status='extracted' and d.extracted_at is not null
      and d.revision=s.source_revision
      and p.source_digest=pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.to_jsonb(d)::text,'UTF8')))
  );
-- Explicitly remove default API grants, including mutation privileges.
revoke all on public.company_specification_lookup from public, anon, authenticated, service_role;
grant select on public.company_specification_lookup to service_role;
