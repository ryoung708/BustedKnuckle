
create table if not exists public.diagnostic_fault_records (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.diagnostic_cases(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  code text not null,
  normalized_code text not null,
  fmi text,
  controller text,
  fault_signature text not null,
  description text,
  report_status text not null default 'unknown',
  occurrence_count integer,
  source_page integer,
  source_type text not null default 'technician_case',
  confidence text not null default 'single_case'
    check (confidence in ('single_case','corroborated','verified')),
  approved boolean not null default false,
  raw_record jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (case_id, fault_signature)
);

create index if not exists diagnostic_fault_records_owner_code_idx
  on public.diagnostic_fault_records(owner_id, normalized_code);
create index if not exists diagnostic_fault_records_code_vehicle_idx
  on public.diagnostic_fault_records(normalized_code, controller);
create index if not exists diagnostic_fault_records_case_idx
  on public.diagnostic_fault_records(case_id);

alter table public.diagnostic_fault_records enable row level security;

create policy "Owners can read their diagnostic fault records"
  on public.diagnostic_fault_records for select
  using (auth.uid() = owner_id);

create policy "Owners can insert their diagnostic fault records"
  on public.diagnostic_fault_records for insert
  with check (
    auth.uid() = owner_id
    and exists (
      select 1 from public.diagnostic_cases c
      where c.id = case_id and c.owner_id = auth.uid()
    )
  );

create policy "Owners can update their diagnostic fault records"
  on public.diagnostic_fault_records for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create or replace function public.sync_case_fault_records()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  item jsonb;
  code_value text;
  controller_value text;
  fmi_value text;
begin
  delete from public.diagnostic_fault_records where case_id = new.id;

  if jsonb_typeof(coalesce(new.fault_codes, '[]'::jsonb)) = 'array' then
    for item in select value from jsonb_array_elements(coalesce(new.fault_codes, '[]'::jsonb))
    loop
      code_value := coalesce(item->>'code', item->>'faultCode', item->>'spn', 'UNKNOWN');
      controller_value := nullif(coalesce(item->>'controller', item->>'module', ''), '');
      fmi_value := nullif(coalesce(item->>'fmi', ''), '');

      insert into public.diagnostic_fault_records (
        case_id, owner_id, code, normalized_code, fmi, controller,
        fault_signature, description, report_status, occurrence_count, source_page,
        source_type, confidence, approved, raw_record
      ) values (
        new.id, new.owner_id, code_value,
        upper(regexp_replace(code_value, '[^A-Za-z0-9]', '', 'g')),
        fmi_value, controller_value,
        upper(regexp_replace(code_value, '[^A-Za-z0-9]', '', 'g')) || '|' ||
          coalesce(fmi_value,'') || '|' || coalesce(controller_value,''),
        coalesce(item->>'description', item->>'meaning'),
        coalesce(item->>'report_status', item->>'status', 'unknown'),
        nullif(coalesce(item->>'count', item->>'occurrence_count', ''), '')::integer,
        nullif(coalesce(item->>'source_page', ''), '')::integer,
        coalesce(item->>'source_type', 'technician_case'),
        coalesce(item->>'confidence', 'single_case'),
        coalesce((item->>'approved')::boolean, false),
        item
      );
    end loop;
  end if;
  return new;
end;
$$;

drop trigger if exists diagnostic_cases_sync_fault_records on public.diagnostic_cases;
create trigger diagnostic_cases_sync_fault_records
after insert or update of fault_codes, owner_id on public.diagnostic_cases
for each row execute function public.sync_case_fault_records();
