create table public.unlinked_signup_photo_cleanup (
  storage_path text primary key,
  queued_at timestamptz not null default now()
);
alter table public.unlinked_signup_photo_cleanup enable row level security;
revoke all on public.unlinked_signup_photo_cleanup from public, anon, authenticated;
grant select, insert, delete on public.unlinked_signup_photo_cleanup to service_role;

create function private.queue_expired_signup_photo() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  -- On success the signup transaction deletes an unexpired draft. Only a timed-out
  -- reservation can have an abandoned copy left behind in the profile bucket.
  if old.claimed_by is not null and old.created_at <= now() - interval '24 hours' then
    insert into public.unlinked_signup_photo_cleanup(storage_path)
      values(old.claimed_by::text || '/signup-' || old.id::text || '.' || split_part(old.mime,'/',2))
      on conflict do nothing;
  end if;
  return old;
end;
$$;
create trigger expired_signup_photo after delete on public.signup_photo_drafts
  for each row execute function private.queue_expired_signup_photo();
