create type public.task_priority as enum ('low', 'normal', 'high');

-- ECMAScript String.trim() and PostgreSQL use the same whitespace set here.
create function public.listok_trim(value text) returns text
language sql immutable strict parallel safe set search_path = ''
as $$ select pg_catalog.btrim(value, U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF') $$;

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (name = public.listok_trim(name) and char_length(name) between 1 and 80),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  unique (user_id, id)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (title = public.listok_trim(title) and char_length(title) between 1 and 200),
  description text not null default '' check (char_length(description) <= 5000),
  priority public.task_priority not null default 'normal',
  project_id uuid,
  due_date date check (due_date between date '0001-01-01' and date '9999-12-31'),
  completed_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  foreign key (user_id, project_id) references public.projects(user_id, id)
    on delete set null (project_id)
);

-- A deleted imported task stays deleted after the same file is imported again.
create table public.legacy_imports (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  source_hash text not null check (source_hash ~ '^[0-9a-f]{64}$'),
  primary key (user_id, source_hash)
);

create index tasks_active_due on public.tasks(user_id, due_date, priority desc, created_at, id) where completed_at is null;
create index tasks_completed on public.tasks(user_id, completed_at desc, id) where completed_at is not null;
create index tasks_project on public.tasks(user_id, project_id);
create index projects_by_name on public.projects(user_id, name, id);

create function public.listok_touch() returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at := clock_timestamp(); return new; end $$;
create trigger projects_touch before update on public.projects for each row execute function public.listok_touch();
create trigger tasks_touch before update on public.tasks for each row execute function public.listok_touch();

do $$
declare tab text;
begin
  foreach tab in array array['projects', 'tasks', 'legacy_imports'] loop
    execute format('alter table public.%I enable row level security', tab);
    execute format('create policy own_read on public.%I for select to authenticated using (user_id = (select auth.uid()))', tab);
    execute format('create policy own_create on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', tab);
    execute format('create policy own_edit on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', tab);
    execute format('create policy own_delete on public.%I for delete to authenticated using (user_id = (select auth.uid()))', tab);
    execute format('revoke all on table public.%I from public, anon, authenticated', tab);
  end loop;
end $$;

grant select, delete, insert (id,user_id,name), update (name) on public.projects to authenticated;
grant select, delete, insert (id,user_id,title,description,priority,project_id,due_date,completed_at),
  update (title,description,priority,project_id,due_date,completed_at) on public.tasks to authenticated;
grant select, insert on public.legacy_imports to authenticated;

create function public.list_tasks(
  p_view text, p_today date, p_query text, p_project uuid default null,
  p_priority public.task_priority default null, p_offset integer default 0
) returns setof public.tasks language sql stable security invoker set search_path = ''
as $$
  select t.* from public.tasks t
  where t.user_id = (select auth.uid())
    and case p_view
      when 'inbox' then t.completed_at is null and t.project_id is null
      when 'today' then t.completed_at is null and t.due_date <= p_today
      when 'upcoming' then t.completed_at is null and t.due_date > p_today
      when 'all' then t.completed_at is null
      when 'done' then t.completed_at is not null
      when 'search' then true
      else false end
    and (p_project is null or t.project_id = p_project)
    and (p_priority is null or t.priority = p_priority)
    and (p_query = '' or strpos(lower(t.title || chr(10) || t.description), lower(p_query)) > 0)
  order by case when p_view = 'done' then t.completed_at end desc nulls last,
    (t.completed_at is not null), t.due_date asc nulls last, t.priority desc, t.created_at, t.id
  limit 26 offset greatest(p_offset, 0)
$$;

create function public.import_legacy(p_items jsonb) returns integer
language plpgsql security invoker set search_path = ''
as $$
declare item jsonb; inserted_count integer := 0;
begin
  if auth.uid() is null or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 100 then
    raise exception 'invalid import';
  end if;
  for item in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(item -> 'id') is distinct from 'string' or public.listok_trim(item ->> 'id') = ''
      or jsonb_typeof(item -> 'text') is distinct from 'string'
      or char_length(public.listok_trim(item ->> 'text')) not between 1 and 200
      or jsonb_typeof(item -> 'completed') is distinct from 'boolean' then
      raise exception 'invalid legacy record';
    end if;
    insert into public.legacy_imports (source_hash)
      values (encode(sha256(convert_to(item ->> 'id', 'UTF8')), 'hex'))
      on conflict do nothing;
    if found then
      insert into public.tasks (title, completed_at) values
        (public.listok_trim(item ->> 'text'), case when (item ->> 'completed')::boolean then clock_timestamp() end);
      inserted_count := inserted_count + 1;
    end if;
  end loop;
  return inserted_count;
end $$;

revoke all on function public.list_tasks(text,date,text,uuid,public.task_priority,integer),
  public.import_legacy(jsonb), public.listok_trim(text), public.listok_touch() from public, anon, authenticated;
grant execute on function public.list_tasks(text,date,text,uuid,public.task_priority,integer),
  public.import_legacy(jsonb), public.listok_trim(text) to authenticated;
