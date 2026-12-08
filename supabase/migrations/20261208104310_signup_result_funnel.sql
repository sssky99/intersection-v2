create table private.signup_result_views (
  result_id uuid primary key,
  session_id uuid not null,
  viewed_at timestamptz not null default now(),
  save_clicked_at timestamptz
);
create index signup_result_views_viewed_at_idx on private.signup_result_views(viewed_at);

create function public.record_signup_result_step(p_result_id uuid, p_session_id uuid, p_step text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_result_id is null or p_session_id is null or p_step is null or p_step not in ('view', 'save') then
    raise exception 'invalid result step' using errcode='22023';
  end if;
  -- A click is possible only after the result has been revealed. Keep its
  -- implied view if the initial request was lost or requests arrive reversed.
  insert into private.signup_result_views(result_id, session_id, save_clicked_at)
  values (p_result_id, p_session_id, case when p_step='save' then now() end)
  on conflict (result_id) do update set save_clicked_at = excluded.save_clicked_at
  where signup_result_views.save_clicked_at is null and excluded.save_clicked_at is not null;
end;
$$;
revoke all on function public.record_signup_result_step(uuid,uuid,text) from public;
grant execute on function public.record_signup_result_step(uuid,uuid,text) to anon, authenticated;

create function public.admin_signup_result_summary(p_from timestamptz,p_to timestamptz,p_source text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with verified as (
    select distinct on (r.result_id) r.result_id, e.profile_id, e.created_at
    from private.signup_result_views r
    join public.funnel_events e on e.event_name='otp_verified' and e.event_key=r.result_id::text
      and e.created_at >= r.save_clicked_at and e.profile_id is not null
    order by r.result_id, e.created_at, e.id
  ), first_applications as (
    -- Assign a person's first-ever application to one verified signup,
    -- including when they apply on another device or on a later date.
    select distinct on (v.profile_id) v.result_id
    from verified v
    join lateral (
      select min(a.created_at) as first_at from public.meeting_date_applications a
      where a.user_id=v.profile_id
    ) a on a.first_at >= v.created_at
    order by v.profile_id, v.created_at desc, v.result_id
  )
  select jsonb_build_object('views', count(*), 'saves', count(r.save_clicked_at),
    'verified', count(v.result_id), 'applications', count(a.result_id))
  from private.signup_result_views r
  left join public.funnel_sessions s using (session_id)
  left join verified v using (result_id)
  left join first_applications a using (result_id)
  where r.viewed_at >= p_from and r.viewed_at < p_to and (p_source='all' or
    (s.session_id is not null and private.funnel_source_kind(s.source_type,s.utm_source,s.utm_medium,s.referrer_host)=p_source));
$$;
revoke all on function public.admin_signup_result_summary(timestamptz,timestamptz,text) from public,anon,authenticated;
grant execute on function public.admin_signup_result_summary(timestamptz,timestamptz,text) to service_role;
