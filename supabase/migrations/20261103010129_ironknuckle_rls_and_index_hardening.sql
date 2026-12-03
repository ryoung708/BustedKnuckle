
create index if not exists case_attachments_owner_idx on public.case_attachments(owner_id);
create index if not exists case_attachments_case_idx on public.case_attachments(case_id);
create index if not exists case_reviews_owner_idx on public.case_reviews(owner_id);
create index if not exists case_reviews_case_idx on public.case_reviews(case_id);
create index if not exists knowledge_entries_owner_idx on public.knowledge_entries(owner_id);

drop policy if exists "Owner manages own diagnostic cases" on public.diagnostic_cases;
create policy "Owner manages own diagnostic cases" on public.diagnostic_cases
for all to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

drop policy if exists "Owner manages own case attachments" on public.case_attachments;
create policy "Owner manages own case attachments" on public.case_attachments
for all to authenticated
using (
  owner_id = (select auth.uid())
  and exists (
    select 1 from public.diagnostic_cases c
    where c.id = case_attachments.case_id and c.owner_id = (select auth.uid())
  )
)
with check (
  owner_id = (select auth.uid())
  and exists (
    select 1 from public.diagnostic_cases c
    where c.id = case_attachments.case_id and c.owner_id = (select auth.uid())
  )
);

drop policy if exists "Owner manages own case reviews" on public.case_reviews;
create policy "Owner manages own case reviews" on public.case_reviews
for all to authenticated
using (
  owner_id = (select auth.uid())
  and exists (
    select 1 from public.diagnostic_cases c
    where c.id = case_reviews.case_id and c.owner_id = (select auth.uid())
  )
)
with check (
  owner_id = (select auth.uid())
  and exists (
    select 1 from public.diagnostic_cases c
    where c.id = case_reviews.case_id and c.owner_id = (select auth.uid())
  )
);

drop policy if exists "Owner manages own knowledge entries" on public.knowledge_entries;
create policy "Owner manages own knowledge entries" on public.knowledge_entries
for all to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

drop policy if exists "Owner uploads own case files" on storage.objects;
create policy "Owner uploads own case files" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'ironknuckle-case-files'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "Owner reads own case files" on storage.objects;
create policy "Owner reads own case files" on storage.objects
for select to authenticated
using (
  bucket_id = 'ironknuckle-case-files'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "Owner deletes own case files" on storage.objects;
create policy "Owner deletes own case files" on storage.objects
for delete to authenticated
using (
  bucket_id = 'ironknuckle-case-files'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
