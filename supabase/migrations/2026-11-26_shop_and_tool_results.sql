-- =============================================================================
-- Shop (paid consultations + PDF downloads) and saved tool results.
-- Safe to run more than once. Run in Supabase → SQL Editor → New query → Run.
-- =============================================================================

-- ---- Purchases: written only by the Stripe webhook (service role) ----------
create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  email text,
  kind text not null check (kind in ('product', 'consultation')),
  item text not null,                       -- product slug, or 'consultation'
  quantity int not null default 1,          -- hours for consultations
  amount_cents int not null,
  currency text not null default 'cad',
  status text not null default 'paid'
    check (status in ('paid', 'scheduled', 'completed', 'refunded')),
  details jsonb not null default '{}'::jsonb, -- consultation topic, preferred times, notes
  stripe_session_id text unique,
  created_at timestamptz not null default now()
);

create index if not exists purchases_user_idx on public.purchases (user_id, created_at desc);

alter table public.purchases enable row level security;

drop policy if exists "Members read own purchases" on public.purchases;
create policy "Members read own purchases" on public.purchases
  for select using (auth.uid() = user_id or public.is_staff_or_admin());

drop policy if exists "Staff update purchases" on public.purchases;
create policy "Staff update purchases" on public.purchases
  for update using (public.is_staff_or_admin()) with check (public.is_staff_or_admin());

-- ---- Saved tool results: latest result per member per tool -----------------
create table if not exists public.tool_results (
  user_id uuid not null references auth.users(id) on delete cascade,
  tool text not null check (tool in ('event', 'streams', 'check')),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, tool)
);

alter table public.tool_results enable row level security;

drop policy if exists "Members manage own tool results" on public.tool_results;
create policy "Members manage own tool results" on public.tool_results
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, update on public.purchases to authenticated;
grant select, insert, update, delete on public.tool_results to authenticated;

-- ---- Private storage bucket for the paid PDFs -------------------------------
-- Upload files as <product-slug>.pdf (e.g. venue-pitch-kit.pdf). No public
-- access: buyers get a short-lived download link from the site.
insert into storage.buckets (id, name, public)
values ('products', 'products', false)
on conflict (id) do nothing;
