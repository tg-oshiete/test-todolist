-- The original lists continue to read and update completed_at.
alter table public.tasks
  add column task_number bigint generated always as identity unique,
  add column stage text not null default 'todo' check (stage in ('todo','progress','review')),
  add column assigned boolean not null default true,
  add column tag text not null default '' check (char_length(tag) <= 200),
  add column acceptance text not null default '' check (char_length(acceptance) <= 5000),
  add column checklist jsonb not null default '[]' check (jsonb_typeof(checklist) = 'array'),
  add column comments jsonb not null default '[]' check (jsonb_typeof(comments) = 'array');
alter table public.projects
  add column description text not null default '' check (char_length(description) <= 5000),
  add column due_date date check (due_date between date '0001-01-01' and date '9999-12-31');
grant insert (stage,assigned,tag,acceptance,checklist,comments),
      update (stage,assigned,tag,acceptance,checklist,comments) on public.tasks to authenticated;
grant insert (description,due_date), update (description,due_date) on public.projects to authenticated;
