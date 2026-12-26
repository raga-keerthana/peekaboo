-- Peekaboo! database setup. Run ONCE: Supabase -> SQL Editor -> New query -> paste all of this -> Run.

-- 1) Where surprises are kept (text + layout). Images are kept separately in a private bucket.
create table if not exists public.surprises (
  id          text primary key,
  data        jsonb not null,
  image_count int not null default 0 check (image_count between 0 and 7),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null
);
create index if not exists surprises_expires_idx on public.surprises (expires_at);

-- Row Level Security ON and deliberately NO policies:
-- the public key can never read or write this table directly. Only the Peekaboo function can.
alter table public.surprises enable row level security;

-- 2) Private bucket for the images (not public, JPEG only, max 2 MB each).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('surprise-images', 'surprise-images', false, 2097152, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg'];

-- 3) Let the Peekaboo function (service_role) use the table. New Supabase projects don't always grant this automatically.
grant usage on schema public to service_role;
grant all on table public.surprises to service_role;
