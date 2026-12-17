-- STAGING DRAFT ONLY. Apply after company-specification-publication.sql in a
-- rolled-back test transaction. Never provision a real owner or login here.
create role ironknuckle_spec_publisher nologin noinherit nobypassrls;
grant usage on schema ironknuckle_company_knowledge to ironknuckle_spec_publisher;

-- Explicit administrative authority, independent of product/founder access.
-- Only a restricted deployment administrator may provision/revoke grants.
create table ironknuckle_company_knowledge.publisher_grants (
  account_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null,
  valid_until timestamptz not null,
  revoked_at timestamptz,
  check (isfinite(granted_at) and isfinite(valid_until) and valid_until > granted_at),
  check (revoked_at is null or (isfinite(revoked_at) and revoked_at >= granted_at))
);
alter table ironknuckle_company_knowledge.publisher_grants enable row level security;
revoke all on ironknuckle_company_knowledge.publisher_grants from public, anon, authenticated, service_role, ironknuckle_spec_publisher;

-- Append-only to the application: no app role can insert, update, delete or
-- query this journal directly. No cascading FK: audit survives master removal.
-- A privileged DB administrator still controls the database and its backups.
create table ironknuckle_company_knowledge.publication_events (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null,
  master_spec_id uuid not null,
  actor_id uuid not null,
  event_type text not null check (event_type in ('published','revoked')),
  occurred_at timestamptz not null,
  private_reason text not null check (length(btrim(private_reason)) between 1 and 4000),
  release_snapshot jsonb not null
);
create index publication_events_publication_idx
  on ironknuckle_company_knowledge.publication_events(publication_id, occurred_at);
alter table ironknuckle_company_knowledge.publication_events enable row level security;
revoke all on ironknuckle_company_knowledge.publication_events from public, anon, authenticated, service_role, ironknuckle_spec_publisher;

-- Invoked only from the restricted functions below. The future trusted
-- publisher connection sets verified identity and session claims transaction-
-- locally ONLY after cryptographic verification and Auth user lookup; never
-- from a request body. The database independently checks the live session and
-- publisher grant. A NOLOGIN role is not provisioned to any real connection.
create function ironknuckle_company_knowledge.require_publisher()
returns uuid language plpgsql security invoker set search_path='' as $$
declare
  actor uuid := auth.uid();
  claims jsonb := auth.jwt();
  session_key uuid;
  trusted_now numeric := extract(epoch from clock_timestamp());
begin
  if actor is null then
    raise exception using errcode='42501', message='Publication authority required';
  end if;
  -- Only the restricted server connection sets these claims, from verified
  -- Supabase access-token claims. Recheck their bounds and live Auth session
  -- on every sensitive operation, including the final write transaction.
  if claims is null or claims->>'sub' is distinct from actor::text
     or claims->>'role' is distinct from 'authenticated'
     or claims->>'aal' is distinct from 'aal2'
     or claims->'is_anonymous' is distinct from 'false'::jsonb
     or jsonb_typeof(claims->'exp') is distinct from 'number'
     or jsonb_typeof(claims->'amr') is distinct from 'array'
     or coalesce(claims->>'session_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  then
    raise exception using errcode='42501', message='Current recent MFA session required';
  end if;
  if (claims->>'exp')::numeric <= trusted_now or not exists (
    select 1 from jsonb_array_elements(claims->'amr') m
    where m->>'method'='totp' and
      case when jsonb_typeof(m->'timestamp')='number'
        then (m->>'timestamp')::numeric between trusted_now-600 and trusted_now+30
        else false end
  ) then
    raise exception using errcode='42501', message='Current recent MFA session required';
  end if;
  session_key := (claims->>'session_id')::uuid;
  perform 1 from auth.sessions s where s.id=session_key and s.user_id=actor
    and s.aal::text='aal2'
    and (s.not_after is null or s.not_after>clock_timestamp())
    for share;
  if not found then
    raise exception using errcode='42501', message='Current recent MFA session required';
  end if;
  perform 1 from ironknuckle_company_knowledge.publisher_grants g
    where g.account_id=actor and g.revoked_at is null
      and g.granted_at<=now() and g.valid_until>now()
    for share;
  if not found then
    raise exception using errcode='42501', message='Publication authority required';
  end if;
  return actor;
end;
$$;
revoke all on function ironknuckle_company_knowledge.require_publisher() from public, anon, authenticated, service_role, ironknuckle_spec_publisher;

-- Read-only preflight for the authenticated server. The actual publish/revoke
-- functions re-run this gate in their own transaction; no cached authority.
create function ironknuckle_company_knowledge.verify_publisher_session()
returns boolean language plpgsql security definer set search_path='' as $$
begin
  perform ironknuckle_company_knowledge.require_publisher();
  return true;
end;
$$;
revoke all on function ironknuckle_company_knowledge.verify_publisher_session() from public, anon, authenticated, service_role, ironknuckle_spec_publisher;
grant execute on function ironknuckle_company_knowledge.verify_publisher_session() to ironknuckle_spec_publisher;

-- Security definer is necessary ONLY here to keep the restricted publisher
-- role from reading/writing master, grant, release and audit tables directly.
-- These functions remain in the non-exposed schema, with fixed search path,
-- explicit current identity and grant checks, and exact ownership checks.
create function ironknuckle_company_knowledge.prepare_specification_review(p_master uuid)
returns table(master_digest bytea, source_digest bytea, source_revision text)
language plpgsql security definer set search_path='' set timezone='UTC' as $$
declare
  actor uuid := ironknuckle_company_knowledge.require_publisher();
  spec public.oem_specification_records%rowtype;
  doc public.technical_documents%rowtype;
begin
  select s.* into spec from public.oem_specification_records s
    where s.id=p_master and s.owner_id=actor and s.status='approved'
    for share;
  if not found then
    raise exception using errcode='42501', message='Approved owned specification required';
  end if;
  if nullif(btrim(spec.source_revision),'') is null then
    raise exception using errcode='22023', message='Exact source revision required';
  end if;
  master_digest := pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.to_jsonb(spec)::text,'UTF8'));
  source_revision := spec.source_revision;
  source_digest := null;
  if spec.source_document_id is not null then
    select d.* into doc from public.technical_documents d
      where d.id=spec.source_document_id and d.owner_id=actor
      for share;
    if not found then
      raise exception using errcode='42501', message='Owned source required';
    end if;
    source_digest := pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.to_jsonb(doc)::text,'UTF8'));
  end if;
  return next;
end;
$$;
revoke all on function ironknuckle_company_knowledge.prepare_specification_review(uuid) from public, anon, authenticated, service_role, ironknuckle_spec_publisher;
grant execute on function ironknuckle_company_knowledge.prepare_specification_review(uuid) to ironknuckle_spec_publisher;

create function ironknuckle_company_knowledge.publish_specification(
  p_master uuid, p_expected_master bytea, p_expected_source bytea,
  p_accuracy_confirmed boolean, p_scope_confirmed boolean, p_rights_confirmed boolean,
  p_distribution_basis text, p_label text, p_scope text, p_conditions text, p_citation text,
  p_valid_until timestamptz
) returns uuid language plpgsql security definer set search_path='' set timezone='UTC' as $$
declare
  actor uuid := ironknuckle_company_knowledge.require_publisher();
  snapshot record;
  released ironknuckle_company_knowledge.specification_publications%rowtype;
begin
  if p_accuracy_confirmed is distinct from true or p_scope_confirmed is distinct from true
     or p_rights_confirmed is distinct from true then
    raise exception using errcode='22023', message='Explicit accuracy, scope and distribution confirmations required';
  end if;
  if p_valid_until is null or not isfinite(p_valid_until) or p_valid_until<=now() then
    raise exception using errcode='22023', message='Finite future publication expiration required';
  end if;
  -- Lock the authoritative grant, master and linked source until commit.
  -- The expected fingerprints come from an earlier actual owner review,
  -- never an implicit refresh at confirmation time.
  select * into snapshot from ironknuckle_company_knowledge.prepare_specification_review(p_master);
  if snapshot.master_digest is distinct from p_expected_master or
     snapshot.source_digest is distinct from p_expected_source then
    raise exception using errcode='55000', message='Review snapshot is stale; review the current source and specification';
  end if;
  insert into ironknuckle_company_knowledge.specification_publications
    (master_spec_id,master_digest,source_digest,reviewer_id,distribution_basis,
      release_label,release_scope,release_conditions,release_citation,approved_at,valid_until)
  values
    (p_master,snapshot.master_digest,snapshot.source_digest,actor,p_distribution_basis,
      p_label,p_scope,p_conditions,p_citation,now(),p_valid_until)
  returning * into released;
  -- Reuse the existing eligibility predicate. A release that cannot appear
  -- in the safe projection is rejected atomically, without an audit success.
  if not exists (select 1 from public.company_specification_lookup v where v.publication_id=released.id) then
    raise exception using errcode='22023', message='Specification or source is not eligible for publication';
  end if;
  insert into ironknuckle_company_knowledge.publication_events
    (publication_id,master_spec_id,actor_id,event_type,occurred_at,private_reason,release_snapshot)
  values
    (released.id,p_master,actor,'published',now(),p_distribution_basis,pg_catalog.to_jsonb(released));
  return released.id;
end;
$$;
revoke all on function ironknuckle_company_knowledge.publish_specification(uuid,bytea,bytea,boolean,boolean,boolean,text,text,text,text,text,timestamptz) from public, anon, authenticated, service_role, ironknuckle_spec_publisher;
grant execute on function ironknuckle_company_knowledge.publish_specification(uuid,bytea,bytea,boolean,boolean,boolean,text,text,text,text,text,timestamptz) to ironknuckle_spec_publisher;

create function ironknuckle_company_knowledge.revoke_specification(p_publication uuid,p_reason text)
returns uuid language plpgsql security definer set search_path='' set timezone='UTC' as $$
declare
  actor uuid := ironknuckle_company_knowledge.require_publisher();
  released ironknuckle_company_knowledge.specification_publications%rowtype;
begin
  if p_reason is null or length(btrim(p_reason)) not between 1 and 4000 then
    raise exception using errcode='22023', message='Revocation reason required';
  end if;
  -- Keep the original authorization evidence. Even a stale or expired
  -- publication can be explicitly withdrawn; never overwrite or delete it.
  update ironknuckle_company_knowledge.specification_publications p
    set revoked_at=now()
    where p.id=p_publication and p.reviewer_id=actor and p.revoked_at is null
    returning * into released;
  if not found then
    raise exception using errcode='42501', message='Owned current publication required';
  end if;
  insert into ironknuckle_company_knowledge.publication_events
    (publication_id,master_spec_id,actor_id,event_type,occurred_at,private_reason,release_snapshot)
  values (released.id,released.master_spec_id,actor,'revoked',now(),p_reason,pg_catalog.to_jsonb(released));
  return released.id;
end;
$$;
revoke all on function ironknuckle_company_knowledge.revoke_specification(uuid,text) from public, anon, authenticated, service_role, ironknuckle_spec_publisher;
grant execute on function ironknuckle_company_knowledge.revoke_specification(uuid,text) to ironknuckle_spec_publisher;
