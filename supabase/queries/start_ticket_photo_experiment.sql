-- Run once after the UI is live. Re-running enrolls no existing event twice.
with enrolled as (
  insert into public.ticket_photo_experiment_events (event_id, cover_url)
  select id, detail_snapshot->>'coverImageUrl'
  from public.meeting_events
  where visibility = 'public' and event_date in ('2026-12-05', '2026-12-12')
    and nullif(detail_snapshot->>'coverImageUrl','') is not null
  on conflict do nothing
  returning event_id, started_at
), history as (
  select i.user_id, e.event_id from enrolled e
  join public.ticket_user_interactions i on i.event_id = e.event_id and i.created_at <= e.started_at
  union
  select a.user_id, e.event_id from enrolled e
  join public.meeting_date_applications a on a.event_id = e.event_id and a.created_at <= e.started_at
  union
  select p.user_id, e.event_id from enrolled e
  join public.meeting_groups g on g.event_id = e.event_id
  join public.ticket_participations p on p.ticket_instance_id = g.legacy_ticket_instance_id and p.created_at <= e.started_at
  union
  select f.profile_id, e.event_id from enrolled e
  join public.funnel_events f on f.event_name = 'ticket_detail_view' and f.created_at <= e.started_at
    and e.event_id::text in (f.metadata->>'event_id', f.metadata->>'ticket_instance_id')
  where f.profile_id is not null
)
insert into public.ticket_photo_experiment_steps (user_id, event_id, step)
select user_id, event_id, 'prior' from history
on conflict do nothing;
