\set ON_ERROR_STOP on
insert into invites values ('a@example.com','code-for-user-a');
insert into auth.users values ('00000000-0000-0000-0000-00000000000a','a@example.com'),
                              ('00000000-0000-0000-0000-00000000000b','b@example.com');
set role supabase_auth_admin;
do $$ begin
  assert hook_check_invite('{"user":{"email":"A@example.com","user_metadata":{"invite_code":"code-for-user-a"}}}') = '{}'::jsonb, 'valid invite';
  assert hook_check_invite('{"user":{"email":"a@example.com","user_metadata":{"invite_code":"wrong"}}}') ? 'error', 'wrong code';
  assert hook_check_invite('{"user":{"email":"x@example.com","user_metadata":{}}}') ? 'error', 'no invite';
end $$;
set role authenticated;
set test.uid = '00000000-0000-0000-0000-00000000000a';
insert into profiles (user_id, skills) values (auth.uid(), '{excel}');
set test.uid = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  assert (select count(*) from profiles) = 0, 'B must not see A';
  begin
    insert into job_status values ('00000000-0000-0000-0000-00000000000a', 1, 'Saved');
    raise exception 'B wrote as A';
  exception when insufficient_privilege then null; end;
  begin
    perform * from invites; raise exception 'user read invites';
  exception when insufficient_privilege then null; end;
end $$;
set test.uid = '00000000-0000-0000-0000-00000000000a';
select delete_my_account();
reset role;
do $$ begin
  assert (select count(*) from profiles) = 0 and (select count(*) from invites) = 0
     and (select count(*) from auth.users) = 1, 'delete removes only A';
end $$;
select 'ALL SCHEMA TESTS PASSED';
