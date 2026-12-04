-- Run once in the Supabase SQL Editor.
create table public.invites (
  email text primary key check (email = lower(email)),
  code text not null check (length(code) >= 12)
);
create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  skills text[] not null default '{}',
  title text not null default '',
  place text not null default ''
);
create table public.job_status (
  user_id uuid not null references auth.users on delete cascade,
  job_id bigint not null,
  status text not null check (status in ('Saved','Applied','Interview','Offer','Rejected')),
  primary key (user_id, job_id)
);

alter table public.invites enable row level security;
alter table public.profiles enable row level security;
alter table public.job_status enable row level security;

-- Users see and change only their own rows.
create policy own_profile on public.profiles for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_status on public.job_status for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.profiles, public.job_status to authenticated;

-- Invites: readable by the sign-up hook only.
revoke all on public.invites from anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant select on public.invites to supabase_auth_admin;
create policy hook_reads_invites on public.invites for select to supabase_auth_admin using (true);

-- Before User Created hook: email and invite code must both match.
create function public.hook_check_invite(event jsonb) returns jsonb
language plpgsql as $$
begin
  if exists (select 1 from public.invites
             where email = lower(event->'user'->>'email')
               and code = event->'user'->'user_metadata'->>'invite_code') then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403, 'message', 'This email and invite code do not match an invitation.'));
end $$;
grant execute on function public.hook_check_invite to supabase_auth_admin;
revoke execute on function public.hook_check_invite from authenticated, anon, public;

-- Delete my account, my data and my invite.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.invites where email = (select lower(email) from auth.users where id = auth.uid());
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function public.delete_my_account from public, anon;
grant execute on function public.delete_my_account to authenticated;
