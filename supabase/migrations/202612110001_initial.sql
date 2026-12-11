-- QueueLess initial schema. Safe to run once in the Supabase SQL editor.
create extension if not exists pgcrypto;

create table if not exists public.ql_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null default 'student' check (role in ('student','teacher','staff','admin')),
  department text,
  college_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.ql_create_profile_for_auth_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.ql_profiles(id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists ql_on_auth_user_created_profile on auth.users;
create trigger ql_on_auth_user_created_profile after insert on auth.users
for each row execute function public.ql_create_profile_for_auth_user();

create table if not exists public.ql_service_centres (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  location text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.ql_services (
  id uuid primary key default gen_random_uuid(),
  centre_id uuid not null references public.ql_service_centres(id) on delete restrict,
  name text not null,
  description text,
  average_service_minutes integer not null default 10 check (average_service_minutes > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (centre_id, name)
);
create table if not exists public.ql_counters (
  id uuid primary key default gen_random_uuid(),
  centre_id uuid not null references public.ql_service_centres(id) on delete restrict,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (centre_id, name)
);
create table if not exists public.ql_counter_services (
  counter_id uuid not null references public.ql_counters(id) on delete cascade,
  service_id uuid not null references public.ql_services(id) on delete cascade,
  primary key (counter_id, service_id)
);
create table if not exists public.ql_staff_assignments (
  staff_id uuid not null references public.ql_profiles(id) on delete cascade,
  counter_id uuid not null references public.ql_counters(id) on delete cascade,
  primary key (staff_id, counter_id)
);
create table if not exists public.ql_queue_sequences (
  service_id uuid not null references public.ql_services(id) on delete cascade,
  queue_date date not null default current_date,
  last_number integer not null default 0,
  primary key (service_id, queue_date)
);
create table if not exists public.ql_queue_tokens (
  id uuid primary key default gen_random_uuid(),
  token_number text not null,
  service_id uuid not null references public.ql_services(id) on delete restrict,
  centre_id uuid not null references public.ql_service_centres(id) on delete restrict,
  student_id uuid not null references public.ql_profiles(id) on delete restrict,
  counter_id uuid references public.ql_counters(id) on delete set null,
  status text not null default 'waiting' check (status in ('waiting','called','serving','completed','cancelled','skipped')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  called_at timestamptz,
  completed_at timestamptz,
  unique(service_id, token_number)
);
create index if not exists ql_queue_tokens_waiting_idx on public.ql_queue_tokens(service_id, status, created_at);
create index if not exists ql_queue_tokens_student_idx on public.ql_queue_tokens(student_id, created_at desc);
create table if not exists public.ql_queue_token_history (
  id uuid primary key default gen_random_uuid(),
  token_id uuid not null references public.ql_queue_tokens(id) on delete cascade,
  old_status text,
  new_status text not null,
  changed_by uuid references public.ql_profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.ql_teacher_profiles (
  user_id uuid primary key references public.ql_profiles(id) on delete cascade,
  designation text not null default 'Teacher',
  availability_status text not null default 'unavailable' check (availability_status in ('available','busy','in_class','unavailable')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.ql_meeting_sequences (
  queue_date date primary key default current_date,
  last_number integer not null default 0
);
create table if not exists public.ql_meeting_tokens (
  id uuid primary key default gen_random_uuid(),
  token_number text not null unique,
  student_id uuid not null references public.ql_profiles(id) on delete restrict,
  teacher_id uuid not null references public.ql_profiles(id) on delete restrict,
  reason text not null check (length(trim(reason)) between 2 and 1000),
  meeting_type text not null check (meeting_type in ('Academic Doubt','Project Discussion','Assignment Clarification','Mentorship','Personal Discussion','Other')),
  status text not null default 'pending' check (status in ('pending','scheduled','accepted','in_progress','completed','rejected','cancelled')),
  scheduled_at timestamptz,
  teacher_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ql_meeting_tokens_teacher_status_idx on public.ql_meeting_tokens(teacher_id, status, created_at desc);
create index if not exists ql_meeting_tokens_student_idx on public.ql_meeting_tokens(student_id, created_at desc);
create table if not exists public.ql_meeting_token_history (
  id uuid primary key default gen_random_uuid(),
  meeting_token_id uuid not null references public.ql_meeting_tokens(id) on delete cascade,
  old_status text,
  new_status text not null,
  changed_by uuid references public.ql_profiles(id) on delete set null,
  message text,
  created_at timestamptz not null default now()
);
create table if not exists public.ql_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.ql_profiles(id) on delete cascade,
  title text not null,
  message text not null,
  kind text not null default 'info',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists ql_notifications_user_idx on public.ql_notifications(user_id, created_at desc);

-- Profile role is managed by administrators in Supabase; clients can edit only public profile fields.
revoke all on public.ql_profiles from anon, authenticated;
grant select on public.ql_profiles to authenticated;
grant update(full_name, department, college_id) on public.ql_profiles to authenticated;

alter table public.ql_profiles enable row level security;
alter table public.ql_service_centres enable row level security;
alter table public.ql_services enable row level security;
alter table public.ql_counters enable row level security;
alter table public.ql_counter_services enable row level security;
alter table public.ql_staff_assignments enable row level security;
alter table public.ql_queue_sequences enable row level security;
alter table public.ql_queue_tokens enable row level security;
alter table public.ql_queue_token_history enable row level security;
alter table public.ql_teacher_profiles enable row level security;
alter table public.ql_meeting_sequences enable row level security;
alter table public.ql_meeting_tokens enable row level security;
alter table public.ql_meeting_token_history enable row level security;
alter table public.ql_notifications enable row level security;

create or replace function public.ql_current_role() returns text language sql stable security definer set search_path=public as $$
  select role from public.ql_profiles where id=auth.uid()
$$;
create or replace function public.ql_can_manage_counter(p_counter uuid) returns boolean language sql stable security definer set search_path=public as $$
  select public.ql_current_role()='admin' or exists(select 1 from public.ql_staff_assignments where staff_id=auth.uid() and counter_id=p_counter)
$$;
create or replace function public.ql_can_manage_service(p_service uuid) returns boolean language sql stable security definer set search_path=public as $$
  select public.ql_current_role()='admin' or exists(select 1 from public.ql_counter_services cs join public.ql_staff_assignments sa on sa.counter_id=cs.counter_id where sa.staff_id=auth.uid() and cs.service_id=p_service)
$$;

drop policy if exists profiles_read on public.ql_profiles;
create policy profiles_read on public.ql_profiles for select to authenticated using (id=auth.uid() or public.ql_current_role() in ('teacher','staff','admin') or exists(select 1 from public.ql_teacher_profiles tp where tp.user_id=id));
drop policy if exists profiles_update_self on public.ql_profiles;
create policy profiles_update_self on public.ql_profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid());
drop policy if exists centres_read on public.ql_service_centres;
create policy centres_read on public.ql_service_centres for select to authenticated using (is_active or public.ql_current_role() in ('staff','admin'));
drop policy if exists services_read on public.ql_services;
create policy services_read on public.ql_services for select to authenticated using (is_active or public.ql_current_role() in ('staff','admin'));
drop policy if exists counters_read on public.ql_counters;
create policy counters_read on public.ql_counters for select to authenticated using (is_active and (public.ql_current_role()='admin' or exists(select 1 from public.ql_staff_assignments sa where sa.staff_id=auth.uid() and sa.counter_id=id)));
drop policy if exists counter_services_read on public.ql_counter_services;
create policy counter_services_read on public.ql_counter_services for select to authenticated using (true);
drop policy if exists staff_assignments_read on public.ql_staff_assignments;
create policy staff_assignments_read on public.ql_staff_assignments for select to authenticated using (staff_id=auth.uid() or public.ql_current_role()='admin');
drop policy if exists queue_sequences_read on public.ql_queue_sequences;
create policy queue_sequences_read on public.ql_queue_sequences for select to authenticated using (true);
drop policy if exists queue_tokens_read on public.ql_queue_tokens;
create policy queue_tokens_read on public.ql_queue_tokens for select to authenticated using (student_id=auth.uid() or public.ql_current_role()='admin' or (public.ql_current_role()='staff' and public.ql_can_manage_service(service_id)));
drop policy if exists queue_history_read on public.ql_queue_token_history;
create policy queue_history_read on public.ql_queue_token_history for select to authenticated using (exists(select 1 from public.ql_queue_tokens q where q.id=token_id));
drop policy if exists teachers_read on public.ql_teacher_profiles;
create policy teachers_read on public.ql_teacher_profiles for select to authenticated using (true);
drop policy if exists teachers_update_self on public.ql_teacher_profiles;
create policy teachers_update_self on public.ql_teacher_profiles for update to authenticated using ((user_id=auth.uid() and public.ql_current_role()='teacher') or public.ql_current_role()='admin') with check ((user_id=auth.uid() and public.ql_current_role()='teacher') or public.ql_current_role()='admin');
drop policy if exists meeting_sequences_read on public.ql_meeting_sequences;
create policy meeting_sequences_read on public.ql_meeting_sequences for select to authenticated using (true);
drop policy if exists meetings_read on public.ql_meeting_tokens;
create policy meetings_read on public.ql_meeting_tokens for select to authenticated using (student_id=auth.uid() or teacher_id=auth.uid() or public.ql_current_role()='admin');
drop policy if exists meeting_history_read on public.ql_meeting_token_history;
create policy meeting_history_read on public.ql_meeting_token_history for select to authenticated using (exists(select 1 from public.ql_meeting_tokens m where m.id=meeting_token_id));
drop policy if exists notifications_read on public.ql_notifications;
create policy notifications_read on public.ql_notifications for select to authenticated using (user_id=auth.uid() or public.ql_current_role()='admin');
drop policy if exists notifications_update on public.ql_notifications;
create policy notifications_update on public.ql_notifications for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());

create or replace function public.ql_create_queue_token(p_service_id uuid)
returns public.ql_queue_tokens language plpgsql security definer set search_path=public as $$
declare v_service public.ql_services; v_num integer; v_token public.ql_queue_tokens;
begin
  if auth.uid() is null or public.ql_current_role()<>'student' then raise exception 'Only students can create queue tokens'; end if;
  select * into v_service from public.ql_services where id=p_service_id and is_active;
  if not found then raise exception 'Service is unavailable'; end if;
  insert into public.ql_queue_sequences(service_id,queue_date,last_number) values(p_service_id,current_date,1)
    on conflict(service_id,queue_date) do update set last_number=public.ql_queue_sequences.last_number+1 returning last_number into v_num;
  insert into public.ql_queue_tokens(token_number,service_id,centre_id,student_id)
    values(to_char(current_date,'YYMMDD')||'-'||lpad(v_num::text,3,'0'),p_service_id,v_service.centre_id,auth.uid()) returning * into v_token;
  insert into public.ql_queue_token_history(token_id,old_status,new_status,changed_by) values(v_token.id,null,'waiting',auth.uid());
  insert into public.ql_notifications(user_id,title,message,kind) values(auth.uid(),'Queue token created','Your token '||v_token.token_number||' is in the queue.','queue');
  return v_token;
end $$;

create or replace function public.ql_cancel_queue_token(p_token_id uuid)
returns public.ql_queue_tokens language plpgsql security definer set search_path=public as $$
declare v_token public.ql_queue_tokens;
begin
  update public.ql_queue_tokens set status='cancelled',updated_at=now() where id=p_token_id and student_id=auth.uid() and status='waiting' returning * into v_token;
  if not found then raise exception 'This token cannot be cancelled'; end if;
  insert into public.ql_queue_token_history(token_id,old_status,new_status,changed_by) values(v_token.id,'waiting','cancelled',auth.uid());
  return v_token;
end $$;

create or replace function public.ql_get_queue_position(p_token_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare v_token public.ql_queue_tokens; v_avg integer; v_ahead integer; v_active integer;
begin
  select * into v_token from public.ql_queue_tokens where id=p_token_id and (student_id=auth.uid() or public.ql_current_role()='admin');
  if not found then raise exception 'Queue token not found'; end if;
  select average_service_minutes into v_avg from public.ql_services where id=v_token.service_id;
  if v_token.status<>'waiting' then return jsonb_build_object('status',v_token.status,'position',case when v_token.status in ('called','serving') then 0 else null end,'estimated_wait_minutes',0); end if;
  select count(*)::integer into v_ahead from public.ql_queue_tokens where service_id=v_token.service_id and status in ('waiting','called','serving') and (created_at<v_token.created_at or (created_at=v_token.created_at and id<v_token.id));
  select count(*)::integer into v_active from public.ql_queue_tokens where service_id=v_token.service_id and status in ('waiting','called','serving');
  return jsonb_build_object('status',v_token.status,'position',v_ahead+1,'estimated_wait_minutes',v_ahead*coalesce(v_avg,10),'people_waiting',v_active);
end $$;

create or replace function public.ql_call_next_queue_token(p_counter_id uuid)
returns public.ql_queue_tokens language plpgsql security definer set search_path=public as $$
declare v_token public.ql_queue_tokens;
begin
  if public.ql_current_role() not in ('staff','admin') or not public.ql_can_manage_counter(p_counter_id) then raise exception 'Counter access denied'; end if;
  select q.* into v_token from public.ql_queue_tokens q
    join public.ql_counter_services cs on cs.service_id=q.service_id
    where cs.counter_id=p_counter_id and q.status='waiting'
    order by q.created_at for update of q skip locked limit 1;
  if not found then return null; end if;
  update public.ql_queue_tokens set status='called',counter_id=p_counter_id,called_at=now(),updated_at=now() where id=v_token.id returning * into v_token;
  insert into public.ql_queue_token_history(token_id,old_status,new_status,changed_by) values(v_token.id,'waiting','called',auth.uid());
  insert into public.ql_notifications(user_id,title,message,kind) values(v_token.student_id,'Your turn is next','Token '||v_token.token_number||' has been called.','queue');
  return v_token;
end $$;

create or replace function public.ql_transition_queue_token(p_token_id uuid,p_new_status text)
returns public.ql_queue_tokens language plpgsql security definer set search_path=public as $$
declare v_token public.ql_queue_tokens; v_old text;
begin
  select * into v_token from public.ql_queue_tokens where id=p_token_id for update;
  if not found then raise exception 'Queue token not found'; end if;
  if public.ql_current_role() not in ('staff','admin') or not public.ql_can_manage_counter(v_token.counter_id) then raise exception 'Counter access denied'; end if;
  if p_new_status not in ('serving','completed','skipped','cancelled') or not ((v_token.status='called' and p_new_status in ('serving','completed','skipped')) or (v_token.status='serving' and p_new_status in ('completed','skipped'))) then raise exception 'Invalid queue status transition'; end if;
  v_old:=v_token.status;
  update public.ql_queue_tokens set status=p_new_status,updated_at=now(),completed_at=case when p_new_status='completed' then now() else completed_at end where id=p_token_id returning * into v_token;
  insert into public.ql_queue_token_history(token_id,old_status,new_status,changed_by) values(v_token.id,v_old,p_new_status,auth.uid());
  if p_new_status in ('completed','skipped','cancelled') then insert into public.ql_notifications(user_id,title,message,kind) values(v_token.student_id,'Queue update','Your token '||v_token.token_number||' is '||p_new_status||'.','queue'); end if;
  return v_token;
end $$;

-- When a token leaves the active line, tell each later waiting student their new place.
create or replace function public.ql_notify_queue_reposition()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_row record; v_position integer;
begin
  if old.status in ('waiting','called','serving') and new.status in ('completed','cancelled','skipped') then
    for v_row in select id,student_id,token_number,created_at from public.ql_queue_tokens
      where service_id=new.service_id and status='waiting'
        and (created_at>new.created_at or (created_at=new.created_at and id>new.id))
      order by created_at,id
    loop
      select count(*)::integer+1 into v_position from public.ql_queue_tokens q
        where q.service_id=new.service_id and q.status in ('waiting','called','serving')
          and (q.created_at<v_row.created_at or (q.created_at=v_row.created_at and q.id<v_row.id));
      insert into public.ql_notifications(user_id,title,message,kind)
        values(v_row.student_id,'Your queue position changed','Token '||v_row.token_number||' is now number '||v_position||' in line.','queue');
    end loop;
  end if;
  return new;
end $$;
drop trigger if exists ql_queue_position_notification on public.ql_queue_tokens;
create trigger ql_queue_position_notification after update of status on public.ql_queue_tokens
for each row when (old.status is distinct from new.status)
execute function public.ql_notify_queue_reposition();

create or replace function public.ql_create_meeting_token(p_teacher_id uuid,p_reason text,p_meeting_type text)
returns public.ql_meeting_tokens language plpgsql security definer set search_path=public as $$
declare v_num integer; v_meeting public.ql_meeting_tokens;
begin
  if auth.uid() is null or public.ql_current_role()<>'student' then raise exception 'Only students can request a meeting'; end if;
  if not exists(select 1 from public.ql_teacher_profiles where user_id=p_teacher_id) then raise exception 'Teacher profile not found'; end if;
  insert into public.ql_meeting_sequences(queue_date,last_number) values(current_date,1)
    on conflict(queue_date) do update set last_number=public.ql_meeting_sequences.last_number+1 returning last_number into v_num;
  insert into public.ql_meeting_tokens(token_number,student_id,teacher_id,reason,meeting_type)
    values('M'||to_char(current_date,'YYMMDD')||'-'||lpad(v_num::text,3,'0'),auth.uid(),p_teacher_id,trim(p_reason),p_meeting_type) returning * into v_meeting;
  insert into public.ql_meeting_token_history(meeting_token_id,old_status,new_status,changed_by) values(v_meeting.id,null,'pending',auth.uid());
  insert into public.ql_notifications(user_id,title,message,kind) values(auth.uid(),'Meeting request sent','Your meeting token '||v_meeting.token_number||' was sent to the teacher.','meeting');
  insert into public.ql_notifications(user_id,title,message,kind) values(p_teacher_id,'New student meeting request','A student has requested a meeting.','meeting');
  return v_meeting;
end $$;

create or replace function public.ql_transition_meeting_token(p_token_id uuid,p_action text,p_scheduled_at timestamptz default null,p_message text default null)
returns public.ql_meeting_tokens language plpgsql security definer set search_path=public as $$
declare v_meeting public.ql_meeting_tokens; v_old text; v_next text; v_recipient uuid; v_title text;
begin
  select * into v_meeting from public.ql_meeting_tokens where id=p_token_id for update;
  if not found then raise exception 'Meeting request not found'; end if;
  if public.ql_current_role()='teacher' and v_meeting.teacher_id<>auth.uid() then raise exception 'This is not your request'; end if;
  if public.ql_current_role()='student' and v_meeting.student_id<>auth.uid() then raise exception 'This is not your request'; end if;
  if public.ql_current_role() not in ('teacher','student','admin') then raise exception 'Meeting access denied'; end if;
  v_old:=v_meeting.status;
  if p_action='schedule' and public.ql_current_role() in ('teacher','admin') and v_old='pending' and p_scheduled_at>now() then v_next:='scheduled';
  elsif p_action='accept' and public.ql_current_role() in ('teacher','admin') and v_old='pending' then v_next:='accepted';
  elsif p_action='start' and public.ql_current_role() in ('teacher','admin') and v_old in ('accepted','scheduled') then v_next:='in_progress';
  elsif p_action='complete' and public.ql_current_role() in ('teacher','admin') and v_old='in_progress' then v_next:='completed';
  elsif p_action='reject' and public.ql_current_role() in ('teacher','admin') and v_old='pending' then v_next:='rejected';
  elsif p_action='cancel' and ((public.ql_current_role()='student' and v_meeting.student_id=auth.uid() and v_old in ('pending','scheduled')) or (public.ql_current_role()='teacher' and v_meeting.teacher_id=auth.uid() and v_old in ('pending','scheduled','accepted'))) then v_next:='cancelled';
  else raise exception 'This action is not allowed for the current status'; end if;
  update public.ql_meeting_tokens set status=v_next,scheduled_at=case when p_action='schedule' then p_scheduled_at else scheduled_at end,teacher_message=case when p_message is not null then p_message else teacher_message end,updated_at=now() where id=p_token_id returning * into v_meeting;
  insert into public.ql_meeting_token_history(meeting_token_id,old_status,new_status,changed_by,message) values(v_meeting.id,v_old,v_next,auth.uid(),p_message);
  v_recipient:=case when public.ql_current_role()='admin' or auth.uid()=v_meeting.teacher_id then v_meeting.student_id else v_meeting.teacher_id end;
  v_title:=case v_next when 'scheduled' then 'Meeting scheduled' when 'accepted' then 'Teacher is available now' when 'rejected' then 'Meeting request declined' when 'cancelled' then 'Meeting cancelled' when 'completed' then 'Meeting completed' when 'in_progress' then 'Meeting started' else 'Meeting updated' end;
  insert into public.ql_notifications(user_id,title,message,kind) values(v_recipient,v_title,coalesce(p_message,'Your meeting '||v_meeting.token_number||' is now '||replace(v_next,'_',' ')||'.'),'meeting');
  return v_meeting;
end $$;

revoke all on function public.ql_create_queue_token(uuid) from public;
revoke all on function public.ql_cancel_queue_token(uuid) from public;
revoke all on function public.ql_call_next_queue_token(uuid) from public;
revoke all on function public.ql_transition_queue_token(uuid,text) from public;
revoke all on function public.ql_create_meeting_token(uuid,text,text) from public;
revoke all on function public.ql_transition_meeting_token(uuid,text,timestamptz,text) from public;
grant execute on function public.ql_create_queue_token(uuid),public.ql_cancel_queue_token(uuid),public.ql_get_queue_position(uuid),public.ql_call_next_queue_token(uuid),public.ql_transition_queue_token(uuid,text),public.ql_create_meeting_token(uuid,text,text),public.ql_transition_meeting_token(uuid,text,timestamptz,text) to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.ql_queue_tokens;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.ql_meeting_tokens;
exception when duplicate_object then null; when undefined_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.ql_notifications;
exception when duplicate_object then null; when undefined_object then null; end $$;
