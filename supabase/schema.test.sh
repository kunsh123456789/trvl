#!/bin/bash
# Checks the schema on a throwaway local Postgres, with small stand-ins for Supabase's own tables.
# Run as a user allowed to start Postgres (not root).
set -e; here=$(cd "$(dirname "$0")"; pwd); PATH=$(ls -d /usr/lib/postgresql/*/bin | tail -1):$PATH
d=$(mktemp -d); trap 'pg_ctl -D $d/db stop -m immediate >/dev/null; rm -rf "$d"' EXIT
initdb -D $d/db -U postgres >/dev/null; pg_ctl -D $d/db -o "-k $d -c listen_addresses=''" -l $d/log -w start >/dev/null
q() { psql -h $d -U postgres -qAt -v ON_ERROR_STOP=1 "$@"; }
q <<'S'
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create schema storage; create table storage.buckets(id text primary key, name text, public bool, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid(), bucket_id text, name text); alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
grant usage on schema auth, storage, public to anon, authenticated, service_role; grant all on storage.objects to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
S
q -f $here/migrations/20270101000000_accounts.sql
A=00000000-0000-0000-0000-00000000000a B=00000000-0000-0000-0000-00000000000b MA=00000000-0000-0000-0000-0000000000a1 MB=00000000-0000-0000-0000-0000000000b1 PA=00000000-0000-0000-0000-0000000000a2
q -c "insert into auth.users values ('$A'),('$B')"
as() { local r=authenticated; [ "$1" = anon ] && r=anon; local u=$1; [ $u = anon ] && u=; q -c "set role $r" -c "set test.uid='$u'" -c "$2" 2>&1; }
n=0; bad=0; t() { n=$((n+1)); if [[ "$2" == $3 ]]; then echo "  ok   $1"; else echo " FAIL  $1: got '$2'"; bad=1; fi; }
t "no saving before the age question" "$(as $A "insert into mementos(title) values('x')")" '*foreign key*'
for u in $A $B; do as $u "insert into profiles(id,age_confirmed_at,terms_version) values('$u',now(),'1')" >/dev/null; done
as $A "insert into mementos(id,title,lat,lng,place,country) values('$MA','Secret',46.01187,7.80034,'Zermatt','CH')"
as $B "insert into mementos(id,title) values('$MB','B')"
as $A "insert into photos(id,memento_id) values('$PA','$MA')"
as $A "insert into storage.objects(bucket_id,name) values('photos','$A/$PA/full.jpg')"
as $A "insert into shares(memento_id) values('$MA')"
t "owner reads their own memento" "$(as $A 'select title from mementos')" Secret
t "owner reads their own file" "$(as $A 'select count(*) from storage.objects')" 1
for x in mementos photos shares; do t "other person sees no $x of theirs" "$(as $B "select count(*) from $x where owner='$A'")" 0; done
t "other person sees no profile of theirs" "$(as $B "select count(*) from profiles where id='$A'")" 0
t "other person sees no files" "$(as $B 'select count(*) from storage.objects')" 0
for x in mementos photos shares profiles; do t "signed-out visitor refused $x" "$(as anon "select * from $x")" '*permission denied*'; done
t "signed-out visitor sees no files" "$(as anon 'select count(*) from storage.objects')" 0
as $B "update mementos set title='hacked'; delete from mementos where owner='$A'" >/dev/null
t "other person can't change or delete it" "$(q -c "select title from mementos where id='$MA'")" Secret
t "can't create a memento as someone else" "$(as $B "insert into mementos(owner,title) values('$A','x')")" '*row-level security*'
t "can't give a memento away" "$(as $B "update mementos set owner='$A'")" '*row-level security*'
t "can't attach a photo to someone else's memento" "$(as $B "insert into photos(memento_id) values('$MA')")" '*foreign key*'
t "can't share someone else's memento" "$(as $B "insert into shares(memento_id) values('$MA')")" '*'violates*
t "can't upload into someone else's folder" "$(as $B "insert into storage.objects(bucket_id,name) values('photos','$A/$PA/thumb.jpg')")" '*row-level security*'
t "can't upload a file without a photo row" "$(as $A "insert into storage.objects(bucket_id,name) values('photos','$A/extra/full.jpg')")" '*row-level security*'
t "can't raise their own photo limit" "$(as $A 'update profiles set photo_limit=99999')" '*permission denied*'
q -c "update profiles set photo_limit=1 where id='$A'"
t "photo limit holds" "$(as $A "insert into photos(memento_id) values('$MA')")" '*photo_limit_reached*'
tok=$(q -c 'select token from shares'); s="select shared_memento('$tok')"
t "app users can't call the share function" "$(as $B "$s")" '*permission denied*'; t "nor can signed-out visitors" "$(as anon "$s")" '*permission denied*'
srv() { q -c 'set role service_role' -c "$1"; }
t "shared pin is approximate" "$(srv "select shared_memento('$tok')->>'lat', shared_memento('$tok')->>'lng'")" '46|7.8'
t "exact numbers appear nowhere in it" "$(srv "select shared_memento('$tok')::text like '%46.01%'")" f
as $A 'update shares set exact_location=true'; t "exact when the owner picks it" "$(srv "select shared_memento('$tok')->>'lat'")" 46.01187
as $A 'delete from shares'; t "turned-off link shows nothing" "$(srv "$s")" ''
t "signed-out visitor can't delete an account" "$(as anon 'select delete_my_account()')" '*permission denied*'
t "an account with photo files left isn't deleted" "$(as $A 'select delete_my_account()')" '*photos_left*'
q -c "delete from storage.objects"; as $A 'select delete_my_account()' >/dev/null
t "deleting the account removes its rows, and only its" "$(q -c "select (select count(*) from mementos),(select count(*) from photos),(select count(*) from profiles)")" '1|0|1'
echo "$n checks"; exit $bad
