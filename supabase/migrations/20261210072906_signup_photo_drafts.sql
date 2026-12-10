create table public.signup_photo_drafts (
  id uuid primary key,
  secret_hash text not null,
  actor_hash text not null,
  image bytea not null check (octet_length(image) between 1 and 4194304),
  mime text not null check (mime in ('image/jpeg','image/png','image/webp','image/heic','image/heif')),
  claimed_by uuid,
  created_at timestamptz not null default now()
);
alter table public.signup_photo_drafts enable row level security;
revoke all on public.signup_photo_drafts from public, anon, authenticated;
grant select, insert, update, delete on public.signup_photo_drafts to service_role;
create index signup_photo_drafts_created on public.signup_photo_drafts (created_at);
create index signup_photo_drafts_actor on public.signup_photo_drafts (actor_hash, created_at);

create function public.stage_signup_photo(p_id uuid, p_secret_hash text, p_actor_hash text, p_image bytea, p_mime text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('signup_photo_drafts'));
  if (select count(*) from public.signup_photo_drafts where actor_hash=p_actor_hash and created_at > now() - interval '1 hour') >= 30
    or (select count(*) from public.signup_photo_drafts where created_at > now() - interval '1 hour') >= 500 then
    return false;
  end if;
  insert into public.signup_photo_drafts(id,secret_hash,actor_hash,image,mime)
    values (p_id,p_secret_hash,p_actor_hash,p_image,p_mime);
  return true;
end;
$$;
revoke all on function public.stage_signup_photo(uuid,text,text,bytea,text) from public, anon, authenticated;
grant execute on function public.stage_signup_photo(uuid,text,text,bytea,text) to service_role;

select cron.schedule('expire-signup-photo-drafts','*/10 * * * *',
  $$delete from public.signup_photo_drafts where created_at <= now() - interval '24 hours'$$);

create function public.complete_signup_v18_with_photo(p_user_id uuid, p_phone text, p_name text,
  p_gender text, p_birth_date date, p_type text, p_answers jsonb, p_photo_url text, p_photo_id uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.signup_photo_drafts
    where id=p_photo_id and claimed_by=p_user_id and created_at > now()-interval '24 hours' for update;
  if not found then raise exception 'Missing photo draft'; end if;
  if not public.complete_signup_v18(p_user_id,p_phone,p_name,p_gender,p_birth_date,p_type,p_answers) then
    return false;
  end if;
  update public.profiles set photo_url=p_photo_url where user_id=p_user_id;
  delete from public.signup_photo_drafts where id=p_photo_id;
  return true;
end;
$$;
revoke all on function public.complete_signup_v18_with_photo(uuid,text,text,text,date,text,jsonb,text,uuid) from public, anon, authenticated;
grant execute on function public.complete_signup_v18_with_photo(uuid,text,text,text,date,text,jsonb,text,uuid) to service_role;
