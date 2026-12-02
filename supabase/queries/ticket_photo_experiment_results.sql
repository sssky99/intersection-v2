-- One member per arm, even when they view or apply to multiple tickets.
with pairs as (
  select user_id, event_id,
    min(seen_at) filter (where step in ('list','card','detail')) as first_view,
    min(seen_at) filter (where step = 'detail') as detail_view,
    min(seen_at) filter (where step = 'applied') as completed
  from public.ticket_photo_experiment_steps
  group by user_id, event_id
  having not bool_or(step = 'prior')
), members as (
  select user_id, case when get_byte(uuid_send(user_id),15) % 2 = 0 then 'text' else 'photo' end as variant,
    bool_or(detail_view is not null) as opened,
    bool_or(completed >= first_view) as applied
  from pairs
  where first_view is not null and (completed is null or completed >= first_view)
  group by user_id
)
select v.variant, count(m.user_id) as exposed_members,
  count(*) filter (where opened) as detail_members,
  round(100.0 * count(*) filter (where opened) / nullif(count(m.user_id),0),2) as detail_pct,
  count(*) filter (where applied) as applied_members,
  round(100.0 * count(*) filter (where applied) / nullif(count(m.user_id),0),2) as application_pct
from (values ('text'),('photo')) as v(variant)
left join members m using (variant)
group by v.variant order by v.variant;
