# Job Match (Canada)

Free, invite-only web app: users see jobs that match their skills and track applications. English UI.

## Status
Prototype with fictional jobs. Demo mode by default; invite-only login with Supabase (see docs/supabase-setup.md).

## Run
`python3 -m http.server -d web 8000`, then open http://localhost:8000

## Version control
- `main` always works. One branch per feature.
- Never commit API keys, `.env` files or real resumes.
