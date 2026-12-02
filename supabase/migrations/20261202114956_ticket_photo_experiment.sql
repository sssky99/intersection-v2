create table public.ticket_photo_experiment_events (
  event_id uuid primary key references public.meeting_events(id) on delete cascade,
  cover_url text not null,
  started_at timestamptz not null default now()
);

create table public.ticket_photo_experiment_steps (
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references public.ticket_photo_experiment_events(event_id) on delete cascade,
  step text not null check (step in ('prior', 'list', 'card', 'detail', 'applied')),
  seen_at timestamptz not null default clock_timestamp(),
  primary key (user_id, event_id, step)
);

alter table public.ticket_photo_experiment_events enable row level security;
alter table public.ticket_photo_experiment_steps enable row level security;
revoke all on public.ticket_photo_experiment_events, public.ticket_photo_experiment_steps from public, anon, authenticated;
grant select, insert on public.ticket_photo_experiment_events, public.ticket_photo_experiment_steps to service_role;

-- The server identifies the member from their session. The browser cannot write rows directly.
create function public.record_ticket_photo_views(member_id uuid, views jsonb)
returns void language sql security invoker set search_path = '' as $$
  insert into public.ticket_photo_experiment_steps (user_id, event_id, step)
  select distinct member_id, e.event_id, v.step
  from jsonb_to_recordset(views) as v(event_id uuid, step text)
  join public.ticket_photo_experiment_events e using (event_id)
  join public.meeting_events m on m.id = e.event_id and m.visibility = 'public'
    and (m.application_opens_at is null or now() >= m.application_opens_at)
    and now() < coalesce(m.application_closes_at, (m.event_date + m.starts_at) at time zone 'Asia/Seoul')
  join public.profiles p on p.user_id = member_id and p.is_test_participant is not true
  where v.step in ('list','card','detail')
  on conflict do nothing;
$$;
revoke all on function public.record_ticket_photo_views(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.record_ticket_photo_views(uuid,jsonb) to service_role;

-- Keep the first successful application even if it is later cancelled.
create function public.record_ticket_photo_application() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.status in ('waitlisted','approved','on_hold','assigned','confirmed') then
    return new;
  end if;
  insert into public.ticket_photo_experiment_steps (user_id, event_id, step)
  select new.user_id, e.event_id, 'applied'
  from public.ticket_photo_experiment_events e
  join public.profiles p on p.user_id = new.user_id and p.is_test_participant is not true
  where e.event_id = new.event_id
  on conflict do nothing;
  return new;
exception when others then
  raise warning 'Ticket photo conversion measurement failed (%)', sqlstate;
  return new;
end;
$$;
revoke all on function public.record_ticket_photo_application() from public, anon, authenticated;
create trigger record_ticket_photo_application after insert or update of status on public.meeting_date_applications
for each row when (new.event_id is not null and new.status in ('waitlisted','approved','on_hold','assigned','confirmed'))
execute function public.record_ticket_photo_application();
