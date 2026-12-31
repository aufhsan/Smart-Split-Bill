-- Utang dari voice note (terpisah dari split bill). user_id dipakai untuk RLS.
create table public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  debtor text not null check (btrim(debtor) <> ''),
  creditor text not null check (btrim(creditor) <> ''),
  amount bigint not null check (amount > 0),
  item text not null default '',
  raw_transcript text not null default '',
  is_settled boolean not null default false,
  created_at timestamptz not null default now());
create index on public.debts(user_id, created_at desc);

alter table public.debts enable row level security;
create policy "own debts" on public.debts for all using (user_id = auth.uid()) with check (user_id = auth.uid());
