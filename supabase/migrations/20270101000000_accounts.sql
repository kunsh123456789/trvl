-- Accounts, mementos, photos and share links. Checked by supabase/schema.test.sh and e2e/accounts.spec.ts.

-- One row per person, made only after they pass the age question and accept the terms.
-- Without it they can't save anything. The birth date itself is never stored.
create table public.profiles (
  id                uuid primary key references auth.users on delete cascade,
  age_confirmed_at  timestamptz not null,
  terms_version     text not null check (length(terms_version) <= 20),
  photo_limit       int not null default 500,          -- only the server can change this
  created_at        timestamptz not null default now()
);

create table public.mementos (
  id          uuid not null default gen_random_uuid(),   -- made on the device, so it is only unique per person
  owner       uuid not null default auth.uid() references public.profiles on delete cascade,
  title       text not null default '' check (length(title) <= 120),
  story       text not null default '' check (length(story) <= 20000),
  tags        text[] not null default '{}' check (cardinality(tags) <= 30 and length(array_to_string(tags, '')) <= 1200),
  taken_on    date,
  lat         double precision check (lat between -90 and 90),
  lng         double precision check (lng between -180 and 180),
  place       text not null default '' check (length(place) <= 200),
  country     text not null default '' check (country = '' or country ~ '^[A-Z]{2}$'),
  pin_source  text not null default '' check (pin_source in ('', 'photo', 'search', 'map', 'live')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check ((lat is null) = (lng is null)),                -- both empty = "needs a location"
  primary key (owner, id)
);
create index on public.mementos (owner, taken_on);

-- One row per picture; two or more on a memento make a then-and-now.
-- Files live in private storage at <owner>/<photo id>/full.jpg and thumb.jpg.
create table public.photos (
  id          uuid not null default gen_random_uuid(),
  memento_id  uuid not null,
  owner       uuid not null default auth.uid(),
  taken_on    date,
  created_at  timestamptz not null default now(),
  primary key (owner, id),
  foreign key (owner, memento_id) references public.mementos (owner, id) on delete cascade
);
create index on public.photos (owner, memento_id);

-- A share link shows one memento. Deleting the row turns the link off.
create table public.shares (
  token           text primary key default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  memento_id      uuid not null,
  owner           uuid not null default auth.uid(),
  exact_location  boolean not null default false,
  created_at      timestamptz not null default now(),
  unique (owner, memento_id),
  foreign key (owner, memento_id) references public.mementos (owner, id) on delete cascade
);

-- Private by default: signed-out visitors get nothing, people get only their own rows.
alter table public.profiles enable row level security;
alter table public.mementos enable row level security;
alter table public.photos   enable row level security;
alter table public.shares   enable row level security;
revoke all on public.profiles, public.mementos, public.photos, public.shares from anon, authenticated;

grant select, insert (id, age_confirmed_at, terms_version), update (terms_version) on public.profiles to authenticated;
grant select, insert, update, delete on public.mementos to authenticated;
grant select, insert, delete, update (taken_on) on public.photos to authenticated;
grant select, insert (memento_id, exact_location), delete, update (exact_location) on public.shares to authenticated;

create policy own on public.profiles for all to authenticated using (id = (select auth.uid()))    with check (id = (select auth.uid()));
create policy own on public.mementos for all to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy own on public.photos   for all to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy own on public.shares   for all to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

create function public.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger touch before update on public.mementos for each row execute function public.touch();

-- Storage limit. Locking the profile row stops parallel uploads slipping past it.
create function public.check_photo_limit() returns trigger language plpgsql security definer set search_path = '' as $$
declare allowed int;
begin
  select photo_limit into allowed from public.profiles where id = new.owner for update;
  if (select count(*) from public.photos where owner = new.owner) >= allowed then
    raise exception 'photo_limit_reached';
  end if;
  return new;
end $$;
revoke execute on function public.check_photo_limit() from public, anon, authenticated;
create trigger photo_limit before insert on public.photos for each row execute function public.check_photo_limit();

-- What a share link may show. Only our server can call this. The exact pin never
-- leaves the database unless the owner chose it; otherwise it snaps to a grid of about 10 km.
create function public.shared_memento(share_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'title', m.title, 'story', m.story, 'tags', m.tags, 'taken_on', m.taken_on, 'country', m.country, 'place', m.place,
    'exact', s.exact_location,
    'lat', case when s.exact_location then m.lat else round(m.lat::numeric, 1) end,
    'lng', case when s.exact_location then m.lng else round(m.lng::numeric, 1) end,
    'photos', (select coalesce(jsonb_agg(jsonb_build_object('path', p.owner || '/' || p.id, 'taken_on', p.taken_on) order by p.taken_on nulls last, p.created_at), '[]') from public.photos p where p.owner = m.owner and p.memento_id = m.id))
  from public.shares s join public.mementos m on m.owner = s.owner and m.id = s.memento_id where s.token = share_token
$$;
revoke execute on function public.shared_memento(text) from public, anon, authenticated;
grant execute on function public.shared_memento(text) to service_role;

-- Photo files: a private bucket, JPEG only, 2 MB each. A file can only be uploaded for a
-- photo row the person owns, so the photo limit covers storage too.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 2097152, array['image/jpeg']);

create policy "read own photos" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "add own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and exists (select 1 from public.photos p where p.owner = (select auth.uid())
    and name in (p.owner || '/' || p.id || '/full.jpg', p.owner || '/' || p.id || '/thumb.jpg')));
create policy "delete own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Lets a signed-in person delete their own account, and nobody else's. Their rows go with it.
-- The app removes their photo files first, through the storage service.
create function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if exists (select 1 from storage.objects where bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text) then
    raise exception 'photos_left';
  end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
