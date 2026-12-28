-- Mingoose Chess: tables for accounts, synced progress and user repertoires.
-- Run once in the Supabase SQL Editor. Safe to re-run.
-- Every row belongs to one user (user_id = the signed-in user); row level security lets a user see and change only their own rows.

create table if not exists public.repertoires (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id      text not null,
  data    jsonb not null,           -- the whole record: name, side, rows, and the analysed position graph
  u       bigint not null,          -- last change, ms since 1970 (newest wins when two devices disagree)
  primary key (user_id, id),
  constraint repertoires_id   check (id ~ '^u-[a-z0-9]{6}$'),
  constraint repertoires_size check (pg_column_size(data) < 3000000)
);

create table if not exists public.state (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  k       text not null,            -- 'sel' (selected lines) or an opening id (progress in that opening)
  v       text not null,            -- the JSON the page keeps in localStorage
  u       bigint not null,
  primary key (user_id, k),
  constraint state_k    check (length(k) <= 40),
  constraint state_size check (length(v) < 500000)
);

alter table public.repertoires enable row level security;
alter table public.state       enable row level security;

drop policy if exists "own repertoires" on public.repertoires;
create policy "own repertoires" on public.repertoires for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "own state" on public.state;
create policy "own state" on public.state for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Per-user caps so one account cannot fill the free database.
create or replace function public.mg_cap() returns trigger language plpgsql as $$
declare n int; cap int := case tg_table_name when 'repertoires' then 100 else 300 end;
begin
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name) into n using new.user_id;
  if n >= cap then raise exception 'limit of % rows reached', cap; end if;
  return new;
end $$;

drop trigger if exists repertoires_cap on public.repertoires;
create trigger repertoires_cap before insert on public.repertoires for each row execute function public.mg_cap();
drop trigger if exists state_cap on public.state;
create trigger state_cap before insert on public.state for each row execute function public.mg_cap();

-- The signed-out (anon) role gets nothing.
revoke all on public.repertoires, public.state from anon;
