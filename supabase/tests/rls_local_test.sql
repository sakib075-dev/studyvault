-- For an empty LOCAL PostgreSQL only. Never run this in your Supabase project.
\set ON_ERROR_STOP 0
create role anon nologin; create role authenticated nologin;
create schema auth; grant usage on schema auth, public to anon, authenticated;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a');
\i /tmp/m.sql
\i /tmp/m.sql
insert into auth.users values ('00000000-0000-0000-0000-00000000000b');
set role authenticated;
set test.uid = '00000000-0000-0000-0000-00000000000a';
insert into tasks (id, data) values ('t1', '{"title":"A secret"}');
select 'A sees', count(*) from tasks;
update tasks set data = '{"title":"A edit"}' where id = 't1' returning 'A update ok', rev > 1;
set test.uid = '00000000-0000-0000-0000-00000000000b';
select 'B sees', count(*) from tasks;
with u as (update tasks set deleted = true returning 1) select 'B updated', count(*) from u;
with d as (delete from tasks returning 1) select 'B deleted', count(*) from d;
insert into tasks (user_id, id, data) values ('00000000-0000-0000-0000-00000000000a', 'evil', '{}');
insert into tasks (id, data) values ('t1', '{"title":"B own"}');
select 'B sees own', count(*) from tasks;
set test.uid = '00000000-0000-0000-0000-00000000000a';
update tasks set user_id = '00000000-0000-0000-0000-00000000000b' where id = 't1';
insert into tasks (id, data) values ('t1', '{}');
select 'A data', data->>'title', deleted from tasks;
with d as (delete from tasks returning 1) select 'A deleted own', count(*) from d;
reset role; set role anon;
select * from tasks;
reset role;
select 'rls tables', count(*) from pg_tables where schemaname='public' and rowsecurity;
