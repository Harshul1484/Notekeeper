-- Notekeeper schema: the same tables and fields the app keeps locally, per user.
-- Every table gains user_id (row ownership for RLS) and updated_at (delta sync, last write wins).


-- ---------- helpers ----------

-- Last write wins: an incoming row older than the stored one is ignored (upsert becomes a no-op);
-- a row without a timestamp is stamped now().
create or replace function public.lww_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.updated_at is not null and old.updated_at is not null and new.updated_at < old.updated_at then
    return null;
  end if;
  if new.updated_at is null then new.updated_at = now(); end if;
  if new.user_id is null then new.user_id = auth.uid(); end if;
  return new;
end $$;

-- ---------- tables ----------

create table public.categories (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  description text,
  color text not null default '#888',
  count integer not null default 0,
  position integer not null default 0,
  created_at timestamptz,
  parent_category_id text,
  updated_at timestamptz not null default now(),
  foreign key (parent_category_id, user_id) references public.categories (id, user_id) on delete set null,
  unique (id, user_id)
);

create table public.items (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  year integer,
  type text not null default 'Research Paper',
  color text,
  title text not null default '',
  date text,
  link text,
  doi text,
  isbn text,
  abstract text,
  ai_summary text,
  publisher text,
  catalogue text,
  issue text,
  pages text,
  keywords text,
  series text,
  category_id text not null,
  views integer not null default 0,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  time_spent integer not null default 0,
  progress real not null default 0,
  audio_summary integer not null default 0,
  updated_at timestamptz not null default now(),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete cascade,
  unique (id, user_id)
);

create table public.authors (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  first_name text,
  last_name text,
  link text,
  bio text,
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.items_authors (
  item_id text not null,
  author_id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  updated_at timestamptz not null default now(),
  primary key (item_id, author_id),
  foreign key (item_id, user_id) references public.items (id, user_id) on delete cascade,
  foreign key (author_id, user_id) references public.authors (id, user_id) on delete cascade
);

create table public.attachments (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_id text not null,
  file_path text not null default '',
  url text not null default '',
  type text not null,
  title text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (item_id, user_id) references public.items (id, user_id) on delete cascade
);

create table public.annotations (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type text not null default 'highlight',
  comment text,
  content jsonb not null default '{}'::jsonb,
  position jsonb not null default '{}'::jsonb,
  item_id text not null,
  color text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (item_id, user_id) references public.items (id, user_id) on delete cascade,
  unique (id, user_id)
);

create table public.comments (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  is_ai boolean not null default false,
  parent_id text,
  annotation_id text not null,
  prompt text,
  content jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (annotation_id, user_id) references public.annotations (id, user_id) on delete cascade
);

create table public.notes (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_id text not null,
  content text not null default '',
  content_summary text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (item_id, user_id) references public.items (id, user_id) on delete cascade
);

create table public.notebooks (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  description text,
  category_id text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete cascade,
  unique (id, user_id)
);

create table public.pages (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  notebook_id text not null,
  title text not null default '',
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (notebook_id, user_id) references public.notebooks (id, user_id) on delete cascade,
  unique (id, user_id)
);

create table public.threads (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text,
  category_id text,
  item_id text,
  page_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete cascade,
  foreign key (item_id, user_id) references public.items (id, user_id) on delete cascade,
  foreign key (page_id, user_id) references public.pages (id, user_id) on delete cascade,
  unique (id, user_id)
);

create table public.messages (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  thread_id text not null,
  is_ai boolean not null default false,
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (thread_id, user_id) references public.threads (id, user_id) on delete cascade
);

create table public.page_items (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  page_id text not null,
  item_id text not null,
  updated_at timestamptz not null default now(),
  foreign key (page_id, user_id) references public.pages (id, user_id) on delete cascade,
  foreign key (item_id, user_id) references public.items (id, user_id) on delete cascade
);

create table public.page_threads (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  page_id text not null,
  thread_id text not null,
  updated_at timestamptz not null default now(),
  foreign key (page_id, user_id) references public.pages (id, user_id) on delete cascade,
  foreign key (thread_id, user_id) references public.threads (id, user_id) on delete cascade
);

create table public.canvases (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  description text,
  category_id text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete cascade,
  unique (id, user_id)
);

create table public.canvas_nodes (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  canvas_id text not null,
  type text not null,
  x double precision not null default 0,
  y double precision not null default 0,
  width double precision not null default 0,
  height double precision not null default 0,
  color text,
  content jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (canvas_id, user_id) references public.canvases (id, user_id) on delete cascade,
  unique (id, user_id)
);

create table public.canvas_edges (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  canvas_id text not null,
  from_node text not null,
  from_side text not null,
  from_end text not null default 'none',
  to_node text not null,
  to_side text not null,
  to_end text not null default 'arrow',
  color text,
  label text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (canvas_id, user_id) references public.canvases (id, user_id) on delete cascade,
  foreign key (from_node, user_id) references public.canvas_nodes (id, user_id) on delete cascade,
  foreign key (to_node, user_id) references public.canvas_nodes (id, user_id) on delete cascade
);

create table public.reading_list (
  item_id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  list_order integer not null default 0,
  notes text,
  added_at timestamptz not null default now(),
  finished_at timestamptz,
  deadline_at timestamptz,
  updated_at timestamptz not null default now(),
  foreign key (item_id, user_id) references public.items (id, user_id) on delete cascade
);

create table public.playlist (
  item_id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  queue_order integer not null default 0,
  play_progress real not null default 0,
  added_at timestamptz not null default now(),
  played_at timestamptz,
  updated_at timestamptz not null default now(),
  foreign key (item_id, user_id) references public.items (id, user_id) on delete cascade
);

create table public.recents (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_id text not null,
  position integer not null default 0,
  viewed_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (item_id, user_id) references public.items (id, user_id) on delete cascade
);

-- File metadata; the bytes live in the `files` storage bucket at <user_id>/<id>.
create table public.files (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type text not null default 'application/octet-stream',
  size bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Deletes are synced through tombstones so a device that was offline removes the same rows.
create table public.tombstones (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  table_name text not null,
  row_id text not null,
  deleted_at timestamptz not null default now(),
  primary key (user_id, table_name, row_id)
);

-- ---------- indexes, RLS, triggers (same treatment for every table) ----------

do $$
declare t text;
begin
  foreach t in array array[
    'categories','items','authors','items_authors','attachments','annotations','comments','notes','notebooks','pages',
    'threads','messages','page_items','page_threads','canvases','canvas_nodes','canvas_edges','reading_list','playlist','recents','files'
  ] loop
    -- Delta pulls: "rows of mine changed since <cursor>".
    execute format('create index %I on public.%I (user_id, updated_at)', t || '_user_updated_idx', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t || '_own_rows', t);
    execute format('create trigger %I before insert or update on public.%I for each row execute function public.lww_guard()', t || '_lww', t);
  end loop;
end $$;

-- Foreign-key lookups used by the app's queries.
create index categories_parent_idx on public.categories (parent_category_id);
create index items_category_idx on public.items (user_id, category_id) where deleted_at is null;
create index items_deleted_idx on public.items (user_id, deleted_at) where deleted_at is not null;
create index items_authors_author_idx on public.items_authors (author_id);
create index attachments_item_idx on public.attachments (item_id);
create index annotations_item_idx on public.annotations (item_id);
create index comments_annotation_idx on public.comments (annotation_id);
create index notes_item_idx on public.notes (item_id);
create index notebooks_category_idx on public.notebooks (category_id);
create index pages_notebook_idx on public.pages (notebook_id);
create index threads_scope_idx on public.threads (item_id, category_id, page_id);
create index messages_thread_idx on public.messages (thread_id, created_at);
create index page_items_page_idx on public.page_items (page_id);
create index page_items_item_idx on public.page_items (item_id);
create index page_threads_page_idx on public.page_threads (page_id);
create index page_threads_thread_idx on public.page_threads (thread_id);
create index canvases_category_idx on public.canvases (category_id);
create index canvas_nodes_canvas_idx on public.canvas_nodes (canvas_id);
create index canvas_edges_canvas_idx on public.canvas_edges (canvas_id);
create index canvas_edges_nodes_idx on public.canvas_edges (from_node, to_node);
create index recents_item_idx on public.recents (item_id);
create index recents_viewed_idx on public.recents (user_id, viewed_at desc);
create index tombstones_user_time_idx on public.tombstones (user_id, deleted_at);

alter table public.tombstones enable row level security;
create policy tombstones_own_rows on public.tombstones for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- atomic delete with tombstones ----------

-- delete_rows('items', '{id1,id2}') removes the caller's rows and records tombstones in one transaction.
create or replace function public.delete_rows(p_table text, p_ids text[]) returns void
language plpgsql security definer set search_path = public as $$
declare
  key_col text := case when p_table in ('reading_list','playlist') then 'item_id' else 'id' end;
begin
  if p_table not in ('categories','items','authors','attachments','annotations','comments','notes','notebooks','pages','threads','messages',
                     'page_items','page_threads','canvases','canvas_nodes','canvas_edges','reading_list','playlist','recents','files') then
    raise exception 'unknown table %', p_table;
  end if;
  execute format('delete from public.%I where user_id = auth.uid() and %I = any($1)', p_table, key_col) using p_ids;
  insert into public.tombstones (user_id, table_name, row_id)
    select auth.uid(), p_table, unnest(p_ids)
  on conflict (user_id, table_name, row_id) do update set deleted_at = now();
end $$;
revoke all on function public.delete_rows(text, text[]) from public;
grant execute on function public.delete_rows(text, text[]) to authenticated;

-- items_authors has a composite key; delete by pair.
create or replace function public.delete_item_authors(p_item_ids text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.tombstones (user_id, table_name, row_id)
    select auth.uid(), 'items_authors', item_id || ':' || author_id from public.items_authors
    where user_id = auth.uid() and item_id = any(p_item_ids)
  on conflict (user_id, table_name, row_id) do update set deleted_at = now();
  delete from public.items_authors where user_id = auth.uid() and item_id = any(p_item_ids);
end $$;
revoke all on function public.delete_item_authors(text[]) from public;
grant execute on function public.delete_item_authors(text[]) to authenticated;

-- ---------- storage: one private bucket, each user confined to their own folder ----------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('files', 'files', false, 52428800, array['application/pdf','image/png','image/jpeg','image/webp','image/gif','video/mp4','video/webm'])
on conflict (id) do nothing;

create policy "files: read own" on storage.objects for select to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "files: write own" on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "files: update own" on storage.objects for update to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "files: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- realtime: a private broadcast topic per user ("something changed, pull") ----------

create policy "realtime: own topic read" on realtime.messages for select to authenticated
  using (realtime.topic() = 'user:' || auth.uid()::text and realtime.messages.extension = 'broadcast');
create policy "realtime: own topic write" on realtime.messages for insert to authenticated
  with check (realtime.topic() = 'user:' || auth.uid()::text and realtime.messages.extension = 'broadcast');
