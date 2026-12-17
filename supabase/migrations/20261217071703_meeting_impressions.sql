create table private.meeting_impressions (
  meeting_id uuid not null,
  sender_id uuid not null,
  recipient_id uuid not null,
  tags smallint[] not null,
  release_at timestamptz not null,
  primary key (meeting_id,sender_id,recipient_id),
  check (sender_id <> recipient_id),
  check (cardinality(tags) between 1 and 3 and tags <@ array[0,1,2,3,4,5,6,7,8,9,10,11]::smallint[])
);
create index meeting_impressions_recipient on private.meeting_impressions(recipient_id, release_at);
alter table private.meeting_impressions enable row level security;
revoke all on private.meeting_impressions from public, anon, authenticated;
grant usage on schema private to service_role;
grant select, insert on private.meeting_impressions to service_role;

create function public.save_meeting_feedback_with_impressions(
  p_participation_id bigint, p_user_id uuid, p_instance_id uuid, p_template_id uuid,
  p_snapshot jsonb, p_selected_member_ids uuid[], p_member_feedback jsonb,
  p_place_feedback jsonb, p_impressions jsonb
) returns timestamptz language plpgsql security invoker set search_path='' as $$
declare
  participant public.ticket_participations%rowtype;
  saved_at timestamptz;
  target record;
  picks smallint[];
  meeting uuid;
  scope text;
  unlock_at timestamptz;
begin
  select * into strict participant from public.ticket_participations
    where id=p_participation_id and user_id=p_user_id for update;
  saved_at := public.save_validated_meeting_feedback(p_participation_id,p_user_id,p_instance_id,
    p_template_id,p_snapshot,p_selected_member_ids,p_member_feedback,p_place_feedback);
  if participant.status='feedback_done' or p_impressions='{}'::jsonb then return saved_at; end if;
  if participant.ticket_instance_id is distinct from p_instance_id or
    nullif(participant.ticket_snapshot->>'feedbackPreviewSourceInstanceId','') is not null then
    raise exception 'Invalid impression source';
  end if;
  select coalesce(g.event_id,i.id), nullif(trim(g.feedback_scope_key),''),
    ((i.event_date+1)+time '12:00') at time zone 'Asia/Seoul'
    into strict meeting,scope,unlock_at
    from public.ticket_instances i left join public.meeting_groups g on g.legacy_ticket_instance_id=i.id
    where i.id=p_instance_id;
  for target in select * from jsonb_each(p_impressions) loop
    if not exists (
      select 1 from public.ticket_participations t
      left join public.meeting_groups g on g.legacy_ticket_instance_id=t.ticket_instance_id
      where t.user_id=target.key::uuid and t.status in ('approved','completed','feedback_done')
      and nullif(t.ticket_snapshot->>'feedbackPreviewSourceInstanceId','') is null
      and (t.ticket_instance_id=p_instance_id or
         (g.event_id=meeting and (scope is null or trim(g.feedback_scope_key)=scope)))
    ) then raise exception 'Invalid impression recipient'; end if;
    select array_agg(distinct value::smallint) into picks from jsonb_array_elements_text(target.value);
    if cardinality(picks) <> jsonb_array_length(target.value) then raise exception 'Duplicate impression'; end if;
    insert into private.meeting_impressions values (meeting,p_user_id,target.key::uuid,picks,unlock_at)
      on conflict do nothing;
  end loop;
  return saved_at;
end $$;

create function public.my_meeting_impressions(p_user_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  with latest as (
    select coalesce(g.event_id,i.id) as meeting,
      ((i.event_date+1)+time '12:00') at time zone 'Asia/Seoul' as deadline
    from public.ticket_participations t
    join public.ticket_instances i on t.ticket_instance_id=i.id
    left join public.meeting_groups g on g.legacy_ticket_instance_id=i.id
    where t.user_id=p_user_id and t.status in ('approved','completed','feedback_done')
      and nullif(t.ticket_snapshot->>'feedbackPreviewSourceInstanceId','') is null
      and (i.event_date+i.event_time) at time zone 'Asia/Seoul' <= now()
    order by i.event_date desc,i.event_time desc,i.id limit 1
  ), counts as (
    select tag, count(*) as total,
      count(*) filter(where meeting_id=(select meeting from latest)) as recent
    from private.meeting_impressions cross join lateral unnest(tags) tag
    where recipient_id=p_user_id and release_at<=now()
    group by tag
  )
  select jsonb_build_object('serverNow',now(),'releaseAt',(select deadline from latest),
    'totals',coalesce(jsonb_object_agg(tag,total),'{}'),
    'recent',coalesce(jsonb_object_agg(tag,recent) filter(where recent>0),'{}'))
  from counts
$$;
revoke all on function public.my_meeting_impressions(uuid),
  public.save_meeting_feedback_with_impressions(bigint,uuid,uuid,uuid,jsonb,uuid[],jsonb,jsonb,jsonb)
  from public, anon, authenticated;
grant execute on function public.my_meeting_impressions(uuid),
  public.save_meeting_feedback_with_impressions(bigint,uuid,uuid,uuid,jsonb,uuid[],jsonb,jsonb,jsonb)
  to service_role;
