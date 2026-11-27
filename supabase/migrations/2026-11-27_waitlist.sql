-- =============================================================================
-- Event waitlists (e.g. Love in the 6ix Season 3 "Get Notified").
-- Safe to run more than once. Supabase → SQL Editor → New query → Run.
-- Sign-ups are written by the site's server only; staff can read/export them.
-- =============================================================================
create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  list text not null default 'love-in-the-6ix-s3',
  email text not null,
  name text,
  consent boolean not null default false,   -- ticked "email me about this event" (CASL)
  user_id uuid references auth.users(id) on delete set null,
  source text,
  created_at timestamptz not null default now(),
  unique (list, email)
);

alter table public.waitlist enable row level security;

drop policy if exists "Staff read waitlist" on public.waitlist;
create policy "Staff read waitlist" on public.waitlist
  for select using (public.is_staff_or_admin());

drop policy if exists "Staff delete waitlist" on public.waitlist;
create policy "Staff delete waitlist" on public.waitlist
  for delete using (public.is_staff_or_admin());

grant select, delete on public.waitlist to authenticated;
