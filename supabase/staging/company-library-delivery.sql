-- STAGING DRAFT ONLY. Install after the company specification publication
-- and Technical Library entitlement drafts in the disposable CI stack.
-- No live grants, originals, rights approvals or publication API.
-- Reuse the canonical private technical document and bulletin review.
-- This is an explicit distribution authorization, not another bulletin store.
create table ironknuckle_company_knowledge.bulletin_publications (
 id uuid primary key default gen_random_uuid(),
 master_review_id uuid not null references public.bulletin_intelligence(id) on delete cascade,
 master_digest bytea not null check (octet_length(master_digest)=32),
 source_digest bytea not null check (octet_length(source_digest)=32),
 reviewer_id uuid not null references auth.users(id),
 distribution_basis text not null check (length(btrim(distribution_basis)) between 1 and 4000),
 manufacturer text not null check (manufacturer in ('Mack','Volvo')),
 fault_codes text[] not null default '{}',
 release_label text not null check (length(btrim(release_label)) between 1 and 200),
 release_revision text not null check (length(btrim(release_revision)) between 1 and 100),
 publication_date date not null check (isfinite(publication_date)),
 release_scope text not null check (length(btrim(release_scope)) between 1 and 1000),
 release_summary text not null check (length(btrim(release_summary)) between 1 and 2000),
 release_citation text not null check (length(btrim(release_citation)) between 1 and 300),
 source_url text not null check (length(source_url)<=1000 and source_url ~
  '^https://([a-z0-9-]+\.)*(macktrucks\.com|volvotrucks\.us|volvotrucks\.com|volvo\.com|nhtsa\.gov)(/[^?#[:space:]]*)?$'),
 approved_at timestamptz not null,
 valid_until timestamptz not null,
 revoked_at timestamptz,
 check (array_position(fault_codes,null) is null and cardinality(fault_codes)<=32
   and (cardinality(fault_codes)=0 or
     (array_ndims(fault_codes)=1 and array_to_string(fault_codes,',') ~
       '^([PBCU][0-9A-F]{4}([0-9A-F]{2})?)(,[PBCU][0-9A-F]{4}([0-9A-F]{2})?)*$'))),
 check (isfinite(approved_at) and isfinite(valid_until) and valid_until>approved_at),
 check (revoked_at is null or (isfinite(revoked_at) and revoked_at>=approved_at))
);
create unique index bulletin_publications_one_current
 on ironknuckle_company_knowledge.bulletin_publications(master_review_id) where revoked_at is null;
create index bulletin_publications_reviewer
 on ironknuckle_company_knowledge.bulletin_publications(reviewer_id);
alter table ironknuckle_company_knowledge.bulletin_publications enable row level security;
revoke all on ironknuckle_company_knowledge.bulletin_publications from public, anon, authenticated, service_role;
-- No client policies, direct reader grants or publisher writes. The future
-- audited publisher must verify actual source bytes, commercial rights,
-- independent review, exact scope/exclusions and original customer wording.

-- Fixed read-only projection; scoped by canonical manufacturer and exact
-- normalized fault (null means browse). Never infer vehicle applicability.
-- Keep the definer in the already non-exposed access schema. The publication
-- schema and source tables receive NO additional customer grants.
create function ironknuckle_access.company_library_references(p_manufacturer text, p_fault_code text)
returns table (
 publication_id uuid, manufacturer text, fault_codes text[], release_label text,
 release_revision text, publication_date date, release_scope text, release_summary text,
 release_citation text, source_url text
)
language sql stable security definer set search_path='' set timezone='UTC'
as $$
 select p.id, p.manufacturer, p.fault_codes, p.release_label, p.release_revision,
        p.publication_date, p.release_scope, p.release_summary, p.release_citation, p.source_url
 from ironknuckle_company_knowledge.bulletin_publications p
 join public.bulletin_intelligence b on b.id=p.master_review_id
 join public.technical_documents d on d.id=b.document_id and d.owner_id=b.owner_id
 where (select ironknuckle_access.can_use_technical_library())
   and p.manufacturer=p_manufacturer
   and p_manufacturer in ('Mack','Volvo')
   and (p_fault_code is null or
     (p_fault_code ~ '^[PBCU][0-9A-F]{4}([0-9A-F]{2})?$' and p_fault_code=any(p.fault_codes)))
   and p.revoked_at is null and p.approved_at<=now() and p.valid_until>now()
   and b.review_status='approved' and b.reviewed_at is not null
   and b.reviewed_at>=d.extracted_at and b.reviewed_at<=p.approved_at
   and d.category='technical_bulletin' and d.source_type='oem_bulletin'
   and d.extraction_status='extracted' and d.extracted_at is not null
   and not ('public-source-link'=any(coalesce(d.tags,'{}'::text[])))
   and nullif(btrim(d.revision),'') is not null and p.release_revision=d.revision
   and regexp_replace(lower(btrim(d.manufacturer)),' trucks
   and b.extracted_data->>'reviewStatus'='approved'
   and nullif(btrim(b.extracted_data#>>'{document,bulletinNumber}'),'') is not null
   and regexp_replace(lower(btrim(b.extracted_data#>>'{document,manufacturer}')),' trucks
   and b.extracted_data#>>'{document,revision}'=d.revision
   and b.extracted_data->'reviewBinding' @> jsonb_build_object(
     'version',1,'documentId',d.id::text,'ownerId',d.owner_id::text,
     'revision',d.revision,'storagePath',d.storage_path,
     'extractedAt',to_jsonb(d)->>'extracted_at','manufacturer',lower(p.manufacturer),
     'model',lower(regexp_replace(btrim(coalesce(d.model,'')),'\s+',' ','g')),
     'modelYear',btrim(coalesce(d.model_year::text,'')))
   and jsonb_typeof(b.extracted_data->'faultCodes')='array'
   and b.extracted_data->'faultCodes' @> to_jsonb(p.fault_codes)
   and p.master_digest=pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.to_jsonb(b)::text,'UTF8'))
   and p.source_digest=pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.to_jsonb(d)::text,'UTF8'))
 order by p.publication_date desc,p.id
 limit 50;
$$;
revoke all on function ironknuckle_access.company_library_references(text,text) from public, anon, authenticated, service_role;
grant execute on function ironknuckle_access.company_library_references(text,text) to authenticated;

-- No caller-provided owner, entitlement, revision, or private record IDs.
-- The client receives reviewed reference fields only, never raw OEM material.
create function public.company_library_references(p_manufacturer text, p_fault_code text default null)
returns table (
 publication_id uuid, manufacturer text, fault_codes text[], release_label text,
 release_revision text, publication_date date, release_scope text, release_summary text,
 release_citation text, source_url text
)
language sql stable security invoker set search_path=''
as $$ select * from ironknuckle_access.company_library_references(p_manufacturer,p_fault_code); $$;
revoke all on function public.company_library_references(text,text) from public, anon, authenticated, service_role;
grant execute on function public.company_library_references(text,text) to authenticated;
,'')=lower(p.manufacturer)
   and b.extracted_data->>'reviewStatus'='approved'
   and nullif(btrim(b.extracted_data#>>'{document,bulletinNumber}'),'') is not null
   and lower(btrim(b.extracted_data#>>'{document,manufacturer}'))=lower(p.manufacturer)
   and b.extracted_data#>>'{document,revision}'=d.revision
   and b.extracted_data->'reviewBinding' @> jsonb_build_object(
     'version',1,'documentId',d.id::text,'ownerId',d.owner_id::text,
     'revision',d.revision,'storagePath',d.storage_path,
     'extractedAt',to_jsonb(d)->>'extracted_at','manufacturer',lower(p.manufacturer),
     'model',lower(regexp_replace(btrim(coalesce(d.model,'')),'\s+',' ','g')),
     'modelYear',btrim(coalesce(d.model_year,'')))
   and jsonb_typeof(b.extracted_data->'faultCodes')='array'
   and b.extracted_data->'faultCodes' @> to_jsonb(p.fault_codes)
   and p.master_digest=pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.to_jsonb(b)::text,'UTF8'))
   and p.source_digest=pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.to_jsonb(d)::text,'UTF8'))
 order by p.publication_date desc,p.id
 limit 50;
$$;
revoke all on function ironknuckle_access.company_library_references(text,text) from public, anon, authenticated, service_role;
grant execute on function ironknuckle_access.company_library_references(text,text) to authenticated;

-- No caller-provided owner, entitlement, revision, or private record IDs.
-- The client receives reviewed reference fields only, never raw OEM material.
create function public.company_library_references(p_manufacturer text, p_fault_code text default null)
returns table (
 publication_id uuid, manufacturer text, fault_codes text[], release_label text,
 release_revision text, publication_date date, release_scope text, release_summary text,
 release_citation text, source_url text
)
language sql stable security invoker set search_path=''
as $$ select * from ironknuckle_access.company_library_references(p_manufacturer,p_fault_code); $$;
revoke all on function public.company_library_references(text,text) from public, anon, authenticated, service_role;
grant execute on function public.company_library_references(text,text) to authenticated;
,'')=lower(p.manufacturer)
   and b.extracted_data#>>'{document,revision}'=d.revision
   and b.extracted_data->'reviewBinding' @> jsonb_build_object(
     'version',1,'documentId',d.id::text,'ownerId',d.owner_id::text,
     'revision',d.revision,'storagePath',d.storage_path,
     'extractedAt',to_jsonb(d)->>'extracted_at','manufacturer',lower(p.manufacturer),
     'model',lower(regexp_replace(btrim(coalesce(d.model,'')),'\s+',' ','g')),
     'modelYear',btrim(coalesce(d.model_year,'')))
   and jsonb_typeof(b.extracted_data->'faultCodes')='array'
   and b.extracted_data->'faultCodes' @> to_jsonb(p.fault_codes)
   and p.master_digest=pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.to_jsonb(b)::text,'UTF8'))
   and p.source_digest=pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.to_jsonb(d)::text,'UTF8'))
 order by p.publication_date desc,p.id
 limit 50;
$$;
revoke all on function ironknuckle_access.company_library_references(text,text) from public, anon, authenticated, service_role;
grant execute on function ironknuckle_access.company_library_references(text,text) to authenticated;

-- No caller-provided owner, entitlement, revision, or private record IDs.
-- The client receives reviewed reference fields only, never raw OEM material.
create function public.company_library_references(p_manufacturer text, p_fault_code text default null)
returns table (
 publication_id uuid, manufacturer text, fault_codes text[], release_label text,
 release_revision text, publication_date date, release_scope text, release_summary text,
 release_citation text, source_url text
)
language sql stable security invoker set search_path=''
as $$ select * from ironknuckle_access.company_library_references(p_manufacturer,p_fault_code); $$;
revoke all on function public.company_library_references(text,text) from public, anon, authenticated, service_role;
grant execute on function public.company_library_references(text,text) to authenticated;
,'')=lower(p.manufacturer)
   and b.extracted_data->>'reviewStatus'='approved'
   and nullif(btrim(b.extracted_data#>>'{document,bulletinNumber}'),'') is not null
   and lower(btrim(b.extracted_data#>>'{document,manufacturer}'))=lower(p.manufacturer)
   and b.extracted_data#>>'{document,revision}'=d.revision
   and b.extracted_data->'reviewBinding' @> jsonb_build_object(
     'version',1,'documentId',d.id::text,'ownerId',d.owner_id::text,
     'revision',d.revision,'storagePath',d.storage_path,
     'extractedAt',to_jsonb(d)->>'extracted_at','manufacturer',lower(p.manufacturer),
     'model',lower(regexp_replace(btrim(coalesce(d.model,'')),'\s+',' ','g')),
     'modelYear',btrim(coalesce(d.model_year,'')))
   and jsonb_typeof(b.extracted_data->'faultCodes')='array'
   and b.extracted_data->'faultCodes' @> to_jsonb(p.fault_codes)
   and p.master_digest=pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.to_jsonb(b)::text,'UTF8'))
   and p.source_digest=pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.to_jsonb(d)::text,'UTF8'))
 order by p.publication_date desc,p.id
 limit 50;
$$;
revoke all on function ironknuckle_access.company_library_references(text,text) from public, anon, authenticated, service_role;
grant execute on function ironknuckle_access.company_library_references(text,text) to authenticated;

-- No caller-provided owner, entitlement, revision, or private record IDs.
-- The client receives reviewed reference fields only, never raw OEM material.
create function public.company_library_references(p_manufacturer text, p_fault_code text default null)
returns table (
 publication_id uuid, manufacturer text, fault_codes text[], release_label text,
 release_revision text, publication_date date, release_scope text, release_summary text,
 release_citation text, source_url text
)
language sql stable security invoker set search_path=''
as $$ select * from ironknuckle_access.company_library_references(p_manufacturer,p_fault_code); $$;
revoke all on function public.company_library_references(text,text) from public, anon, authenticated, service_role;
grant execute on function public.company_library_references(text,text) to authenticated;
