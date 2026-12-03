create table public.notification_preferences (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('today', 'overdue')),
  enabled boolean not null,
  primary key (user_id, kind)
);

alter table public.notification_preferences enable row level security;
create policy own_read on public.notification_preferences for select to authenticated
  using (user_id = (select auth.uid()));
create policy own_create on public.notification_preferences for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy own_edit on public.notification_preferences for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.notification_preferences from public, anon, authenticated;
grant select, insert, update on public.notification_preferences to authenticated;
