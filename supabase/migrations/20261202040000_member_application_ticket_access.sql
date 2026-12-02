-- The invitation instance remains the grant, independently of subsequent ticket responses.
with candidates as (
  select e.id as event_id, min(i.id::text) as instance_id
  from public.meeting_events e
  join public.ticket_user_interactions x on x.event_id = e.id
  join public.ticket_instances i on i.template_id = x.ticket_template_id
    and i.event_date = e.event_date and i.event_time = e.starts_at
  join public.ticket_templates t on t.id = i.template_id
  join public.ticket_invitations v on v.ticket_instance_id = i.id and v.user_id = x.user_id
  where e.visibility = 'draft' and e.detail_snapshot @> '{"memberPreview":true}'::jsonb
    and not (e.detail_snapshot ? 'memberPreviewInstanceId')
    and i.visibility = 'invite_only' and t.visibility = 'invite_only'
    and i.operation_code = 'MEMBER-PREVIEW' and t.operation_code = 'MEMBER-PREVIEW'
  group by e.id having count(distinct i.id) = 1
)
update public.meeting_events e
set detail_snapshot = e.detail_snapshot || jsonb_build_object('memberPreviewInstanceId', c.instance_id)
from candidates c where c.event_id = e.id;

create or replace function public.member_application_ticket_access(
  p_user_id uuid, p_event_id uuid default null, p_include_image boolean default false
)
returns table(
  id uuid, program_id uuid, title text, short_description text, event_date date,
  starts_at time, region text, capacity integer, confirmed_application_count integer,
  application_closes_at timestamptz, detail_snapshot jsonb, visibility text,
  source_template_id uuid, private_image text, rejected boolean
)
language sql stable security invoker set search_path = '' as $$
  select e.id, e.program_id, e.title, e.short_description, e.event_date, e.starts_at,
    e.region, e.capacity, e.confirmed_application_count, e.application_closes_at,
    e.detail_snapshot, e.visibility, t.id, case when p_include_image then t.image_url end,
    exists(select 1 from public.meeting_event_rejections r
           where r.event_id = e.id and r.user_id = v.user_id)
  from public.ticket_invitations v
  join public.ticket_instances i on i.id = v.ticket_instance_id
  join public.ticket_templates t on t.id = i.template_id
  join public.meeting_events e on e.detail_snapshot->>'memberPreviewInstanceId' = i.id::text
  where v.user_id = p_user_id and v.status in ('sent', 'viewed', 'accepted')
    and v.expires_at > now()
    and i.visibility = 'invite_only' and t.visibility = 'invite_only'
    and i.operation_code = 'MEMBER-PREVIEW' and t.operation_code = 'MEMBER-PREVIEW'
    and e.visibility = 'draft' and e.detail_snapshot @> '{"memberPreview":true}'::jsonb
    and (p_event_id is null or p_event_id = e.id)
    and (e.event_date + e.starts_at) at time zone 'Asia/Seoul' > now()
  order by e.event_date, e.starts_at, e.title, e.id;
$$;
revoke all on function public.member_application_ticket_access(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.member_application_ticket_access(uuid, uuid, boolean) to service_role;
