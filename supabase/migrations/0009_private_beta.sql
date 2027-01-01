-- S8: private beta. Invite codes gate access to the app; signed-in users send feedback.
-- Idempotent: safe to run more than once.

-- Invite codes (table created in 0001). One code per invited person by default;
-- max_uses > 1 makes a shareable code (e.g. for a community).
alter table invite_codes add column if not exists email text;
alter table invite_codes add column if not exists note text;
alter table invite_codes add column if not exists max_uses integer not null default 1;
alter table invite_codes add column if not exists uses integer not null default 0;
alter table invite_codes add column if not exists sent_at timestamptz;
alter table invite_codes add column if not exists used_at timestamptz;
create index if not exists invite_codes_email_idx on invite_codes (lower(email));

-- Who has beta access. The app lets a signed-in user in only if they have a row here.
create table if not exists beta_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code text references invite_codes(code) on delete set null,
  joined_at timestamptz not null default now()
);

alter table beta_members enable row level security;
drop policy if exists "read own membership" on beta_members;
create policy "read own membership" on beta_members for select to authenticated using (auth.uid() = user_id);
grant select on beta_members to authenticated;
grant all on beta_members to service_role;

-- Everyone who already has an account keeps access.
insert into beta_members (user_id)
select id from auth.users
on conflict (user_id) do nothing;

-- Redeems a code for the signed-in user, atomically.
-- Returns 'ok', 'already' (already a member), 'invalid' or 'used_up'.
create or replace function redeem_invite(p_code text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_row invite_codes%rowtype;
begin
  if v_user is null then
    return 'invalid';
  end if;
  if exists (select 1 from beta_members where user_id = v_user) then
    return 'already';
  end if;

  select * into v_row from invite_codes where code = upper(trim(p_code)) for update;
  if not found then
    return 'invalid';
  end if;
  if v_row.uses >= v_row.max_uses then
    return 'used_up';
  end if;

  update invite_codes
     set uses = uses + 1,
         used_by = coalesce(used_by, v_user),
         used_at = coalesce(used_at, now())
   where code = v_row.code;
  insert into beta_members (user_id, code) values (v_user, v_row.code)
  on conflict (user_id) do nothing;
  return 'ok';
end;
$$;

revoke all on function redeem_invite(text) from public, anon;
grant execute on function redeem_invite(text) to authenticated;

-- Feedback (table created in 0001): 5 questions + NPS.
alter table feedback alter column message drop not null;
alter table feedback add column if not exists nps smallint;
alter table feedback add column if not exists answers jsonb;
alter table feedback add column if not exists path text;
alter table feedback drop constraint if exists feedback_nps_range;
alter table feedback add constraint feedback_nps_range check (nps is null or nps between 0 and 10);

drop policy if exists "insert own feedback" on feedback;
create policy "insert own feedback" on feedback for insert to authenticated with check (auth.uid() = user_id);
grant all on feedback to service_role;
