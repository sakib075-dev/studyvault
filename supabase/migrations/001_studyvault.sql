-- StudyVault Phase 10. Run once in the Supabase SQL Editor. Safe to run again. It deletes no data.
create sequence if not exists public.sync_rev;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create or replace function public.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists studyvault_new_user on auth.users;
create trigger studyvault_new_user after insert on auth.users for each row execute function public.create_profile();
insert into public.profiles (id) select id from auth.users on conflict do nothing;

create or replace function public.stamp_row() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.rev := nextval('public.sync_rev');
  new.updated_at := now();
  return new;
end $$;

alter table public.profiles enable row level security;
drop policy if exists own_profile on public.profiles;
create policy own_profile on public.profiles for select to authenticated using ((select auth.uid()) = id);
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;

do $$
declare t text;
begin
  foreach t in array array['subjects','study_sessions','study_goals','tasks','notes','user_settings'] loop
    execute format('create table if not exists public.%I (
      user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
      id text not null check (length(id) between 1 and 100),
      data jsonb not null check (octet_length(data::text) <= 400000),
      deleted boolean not null default false,
      rev bigint not null default 0,
      updated_at timestamptz not null default now(),
      primary key (user_id, id))', t);
    execute format('drop trigger if exists stamp on public.%I', t);
    execute format('create trigger stamp before insert or update on public.%I for each row execute function public.stamp_row()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists own_select on public.%I', t);
    execute format('drop policy if exists own_insert on public.%I', t);
    execute format('drop policy if exists own_update on public.%I', t);
    execute format('drop policy if exists own_delete on public.%I', t);
    execute format('create policy own_select on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy own_insert on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy own_update on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy own_delete on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
grant usage on sequence public.sync_rev to authenticated;
