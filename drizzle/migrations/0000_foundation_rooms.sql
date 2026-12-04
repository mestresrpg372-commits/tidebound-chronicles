
create type public.app_role as enum ('master','player');
create type public.room_status as enum ('active','paused','ended');
create type public.member_status as enum ('active','suspended');
create type public.invite_status as enum ('pending','accepted','declined','revoked');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  bio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Profiles readable by signed-in" on public.profiles for select to authenticated using (true);
create policy "Own profile update" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
create index on public.user_roles(user_id);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Read own roles" on public.user_roles for select to authenticated using (auth.uid() = user_id);

-- Server-side configuration: who may be Master. No client access.
create table public.master_allowlist (email text primary key);
grant all on public.master_allowlist to service_role;
alter table public.master_allowlist enable row level security;
insert into public.master_allowlist(email) values ('mestresrpg372@gmail.com');

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)));
  insert into public.user_roles(user_id, role) values (new.id, 'player') on conflict do nothing;
  if exists (select 1 from public.master_allowlist where lower(email) = lower(new.email)) then
    insert into public.user_roles(user_id, role) values (new.id, 'master') on conflict do nothing;
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  description text not null default '',
  cover_url text,
  rules text not null default '',
  settings jsonb not null default '{}'::jsonb,
  status room_status not null default 'active',
  master_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.rooms(master_id);

create table public.room_members (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status member_status not null default 'active',
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create index on public.room_members(user_id);

create table public.room_invites (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  status invite_status not null default 'pending',
  invited_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  responded_at timestamptz
);
create index on public.room_invites(room_id);
create index on public.room_invites(lower(email));
create unique index room_invites_one_pending on public.room_invites(room_id, lower(email)) where status = 'pending';

create table public.audit_log (
  id bigint generated always as identity primary key,
  room_id uuid references public.rooms(id) on delete cascade,
  actor_id uuid,
  entity text not null,
  entity_id text,
  action text not null,
  old_value jsonb,
  new_value jsonb,
  created_at timestamptz not null default now()
);
create index on public.audit_log(room_id, created_at desc);

create or replace function public.is_room_master(_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.rooms where id = _room and master_id = auth.uid()) and public.has_role(auth.uid(),'master')
$$;
create or replace function public.is_room_member(_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.room_members where room_id = _room and user_id = auth.uid() and status = 'active')
$$;
revoke execute on function public.is_room_master(uuid), public.is_room_member(uuid) from public, anon;
grant execute on function public.is_room_master(uuid), public.is_room_member(uuid) to authenticated, service_role;

grant select, insert, update, delete on public.rooms to authenticated;
grant all on public.rooms to service_role;
alter table public.rooms enable row level security;
create policy "View own or joined rooms" on public.rooms for select to authenticated using (master_id = auth.uid() or public.is_room_member(id));
create policy "Master creates rooms" on public.rooms for insert to authenticated with check (master_id = auth.uid() and public.has_role(auth.uid(),'master'));
create policy "Master updates rooms" on public.rooms for update to authenticated using (public.is_room_master(id)) with check (master_id = auth.uid());
create policy "Master deletes rooms" on public.rooms for delete to authenticated using (public.is_room_master(id));

grant select, update, delete on public.room_members to authenticated;
grant all on public.room_members to service_role;
alter table public.room_members enable row level security;
create policy "View members" on public.room_members for select to authenticated using (public.is_room_master(room_id) or public.is_room_member(room_id) or user_id = auth.uid());
create policy "Master updates members" on public.room_members for update to authenticated using (public.is_room_master(room_id));
create policy "Master removes members" on public.room_members for delete to authenticated using (public.is_room_master(room_id));

grant select, insert, update on public.room_invites to authenticated;
grant all on public.room_invites to service_role;
alter table public.room_invites enable row level security;
create policy "View invites" on public.room_invites for select to authenticated using (public.is_room_master(room_id) or lower(email) = lower(auth.jwt()->>'email'));
create policy "Master invites" on public.room_invites for insert to authenticated with check (public.is_room_master(room_id) and invited_by = auth.uid() and status = 'pending');
create policy "Master revokes" on public.room_invites for update to authenticated using (public.is_room_master(room_id)) with check (status = 'revoked');

grant select on public.audit_log to authenticated;
grant all on public.audit_log to service_role;
alter table public.audit_log enable row level security;
create policy "Master reads room history" on public.audit_log for select to authenticated using (room_id is not null and public.is_room_master(room_id));

-- Player responds to invite (validated server-side against the signed-in email)
create or replace function public.respond_invite(_invite uuid, _accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare inv public.room_invites;
begin
  select * into inv from public.room_invites where id = _invite for update;
  if inv.id is null or lower(inv.email) <> lower(auth.jwt()->>'email') then raise exception 'Convite não encontrado'; end if;
  if inv.status <> 'pending' then raise exception 'Convite já respondido'; end if;
  if exists(select 1 from public.rooms where id = inv.room_id and status = 'ended') then raise exception 'Campanha encerrada'; end if;
  update public.room_invites set status = case when _accept then 'accepted'::invite_status else 'declined'::invite_status end, responded_at = now() where id = _invite;
  if _accept then
    insert into public.room_members(room_id, user_id) values (inv.room_id, auth.uid())
    on conflict (room_id, user_id) do nothing;
  end if;
end $$;
revoke execute on function public.respond_invite(uuid, boolean) from public, anon;
grant execute on function public.respond_invite(uuid, boolean) to authenticated;

-- Audit trigger
create or replace function public.audit_trigger()
returns trigger language plpgsql security definer set search_path = public as $$
declare rid uuid; eid text;
begin
  if tg_table_name = 'rooms' then rid := coalesce(new.id, old.id); eid := rid::text;
  elsif tg_table_name = 'room_members' then rid := coalesce(new.room_id, old.room_id); eid := coalesce(new.user_id, old.user_id)::text;
  else rid := coalesce(new.room_id, old.room_id); eid := coalesce(new.id, old.id)::text; end if;
  if tg_op = 'DELETE' and tg_table_name = 'rooms' then rid := null; end if;
  insert into public.audit_log(room_id, actor_id, entity, entity_id, action, old_value, new_value)
  values (rid, auth.uid(), tg_table_name, eid, lower(tg_op),
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;
create trigger audit_rooms after insert or update or delete on public.rooms for each row execute function public.audit_trigger();
create trigger audit_members after insert or update or delete on public.room_members for each row execute function public.audit_trigger();
create trigger audit_invites after insert or update on public.room_invites for each row execute function public.audit_trigger();

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger rooms_touch before update on public.rooms for each row execute function public.touch_updated_at();
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
