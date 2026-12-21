-- Synthetic SQL checks; draft and fixtures run in one rolled-back transaction.
create extension if not exists pgtap with schema extensions;
select plan(15);
select ok(not has_table_privilege('authenticated','ironknuckle_access.account_entitlements','SELECT,INSERT,UPDATE,DELETE'),'customers cannot access or self-grant entitlement records');
select ok(not has_table_privilege('authenticated','ironknuckle_access.founder_grants','SELECT,INSERT,UPDATE,DELETE'),'customers cannot assign founder authority');
select ok(not has_table_privilege('service_role','ironknuckle_access.account_entitlements','INSERT,UPDATE,DELETE'),'generic service reader cannot provision entitlements');
select ok(not has_table_privilege('service_role','ironknuckle_access.founder_grants','INSERT,UPDATE,DELETE'),'generic service reader cannot provision founder grants');
select ok(not has_function_privilege('anon','public.technical_library_access()','EXECUTE'),'signed-out API role cannot read entitlement');
select ok(has_function_privilege('authenticated','public.technical_library_access()','EXECUTE'),'signed-in role can obtain own boolean decision');

insert into auth.users(id,email) values
 ('55555555-0000-4000-8000-000000000001','library-paid@example.invalid'),
 ('55555555-0000-4000-8000-000000000002','library-free@example.invalid'),
 ('55555555-0000-4000-8000-000000000003','library-founder@example.invalid');

insert into ironknuckle_access.account_entitlements(account_id,plan,status,valid_until,features) values
 ('55555555-0000-4000-8000-000000000001','pro','active',now()+interval '1 day',array['technical_library']),
 ('55555555-0000-4000-8000-000000000002','free','active',now()+interval '1 day',array['technical_library']);
insert into ironknuckle_access.founder_grants(account_id,status) values
 ('55555555-0000-4000-8000-000000000003','active');

set local role authenticated;
set local request.jwt.claim.sub = '55555555-0000-4000-8000-000000000001';
set local request.jwt.claims = '{"sub":"55555555-0000-4000-8000-000000000001","role":"authenticated","is_anonymous":false}';
select is(public.technical_library_access(),true,'valid explicit Pro grant');
set local request.jwt.claim.sub = '55555555-0000-4000-8000-000000000002';
set local request.jwt.claims = '{"sub":"55555555-0000-4000-8000-000000000002","role":"authenticated","is_anonymous":false,"user_metadata":{"role":"founder","plan":"pro","features":["technical_library"]}}';
select is(public.technical_library_access(),false,'Free and forged user metadata cannot unlock library');
set local request.jwt.claim.sub = '55555555-0000-4000-8000-000000000003';
set local request.jwt.claims = '{"sub":"55555555-0000-4000-8000-000000000003","role":"authenticated","is_anonymous":false}';
select is(public.technical_library_access(),true,'separate founder grant without billing');
set local request.jwt.claims = '{"sub":"55555555-0000-4000-8000-000000000003","role":"authenticated","is_anonymous":true}';
select is(public.technical_library_access(),false,'anonymous authenticated identity is denied even with matching grant');
reset role;

update ironknuckle_access.founder_grants set status='revoked' where account_id='55555555-0000-4000-8000-000000000003';
set local role authenticated;
set local request.jwt.claims = '{"sub":"55555555-0000-4000-8000-000000000003","role":"authenticated","is_anonymous":false}';
select is(public.technical_library_access(),false,'founder revocation takes effect on next query');
reset role;

update ironknuckle_access.account_entitlements set valid_until=now() where account_id='55555555-0000-4000-8000-000000000001';
set local role authenticated;
set local request.jwt.claim.sub = '55555555-0000-4000-8000-000000000001';
set local request.jwt.claims = '{"sub":"55555555-0000-4000-8000-000000000001","role":"authenticated","is_anonymous":false}';
select is(public.technical_library_access(),false,'exact expiry denies access');
reset role;

update ironknuckle_access.account_entitlements set plan='shop',status='trialing',valid_until=now()+interval '1 day' where account_id='55555555-0000-4000-8000-000000000001';
set local role authenticated;
select is(public.technical_library_access(),true,'explicit active Shop trial grant');
reset role;
update ironknuckle_access.account_entitlements set features='{}' where account_id='55555555-0000-4000-8000-000000000001';
set local role authenticated;
select is(public.technical_library_access(),false,'Shop label alone cannot authorize library');
reset role;
update ironknuckle_access.account_entitlements set features=array['technical_library'],status='past_due' where account_id='55555555-0000-4000-8000-000000000001';
set local role authenticated;
select is(public.technical_library_access(),false,'past-due grant denied');
reset role;
select * from finish();
