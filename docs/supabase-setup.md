# Supabase setup (owner, once)
1. Create a free account and project at supabase.com (region: Canada if offered).
2. SQL Editor: run `supabase/schema.sql`.
3. Authentication > Hooks: add "Before User Created", type Postgres, function `public.hook_check_invite`. Without this, anyone can sign up.
4. Authentication > Sign In / Providers > Email: turn off "Confirm email".
5. Copy the project URL and publishable (anon) key into `web/config.js`. Never use the secret or service_role key.
6. Test: sign-up without an invite must fail.

## Invite a friend
    insert into public.invites (email, code)
    values (lower('friend@example.com'), replace(gen_random_uuid()::text, '-', ''))
    returning code;
Send the code to that friend privately.

## Limits
- Email ownership is not verified. The private invite code is the check.
- No "forgot password" yet (needs a custom email sender).
- Free projects pause after about a week of low activity.
