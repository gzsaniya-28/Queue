-- Optional, repeatable sample campus data for a QueueLess demo.
begin;

insert into public.ql_service_centres(id,name,description,location,is_active)
values ('00000000-0000-4000-8000-000000000101','Campus Services','Student support and administration services','Main academic block',true)
on conflict(id) do update set name=excluded.name,description=excluded.description,location=excluded.location,is_active=excluded.is_active;

insert into public.ql_services(id,centre_id,name,description,average_service_minutes,is_active) values
('00000000-0000-4000-8000-000000000201','00000000-0000-4000-8000-000000000101','Bonafide Certificate','Request a bonafide or enrollment certificate.',8,true),
('00000000-0000-4000-8000-000000000202','00000000-0000-4000-8000-000000000101','Transcript Request','Request official semester transcripts.',12,true),
('00000000-0000-4000-8000-000000000203','00000000-0000-4000-8000-000000000101','Student ID Card','New, replacement, and ID-card corrections.',7,true),
('00000000-0000-4000-8000-000000000204','00000000-0000-4000-8000-000000000101','Fee Payment & Scholarships','Fee receipts, payment questions, and scholarship support.',10,true),
('00000000-0000-4000-8000-000000000205','00000000-0000-4000-8000-000000000101','Examination Cell','Exam forms, timetable questions, and results support.',10,true),
('00000000-0000-4000-8000-000000000206','00000000-0000-4000-8000-000000000101','Library Help Desk','Library account, borrowing, and resource support.',6,true),
('00000000-0000-4000-8000-000000000207','00000000-0000-4000-8000-000000000101','IT Help Desk','Campus Wi-Fi, student portal, and account support.',8,true),
('00000000-0000-4000-8000-000000000208','00000000-0000-4000-8000-000000000101','Hostel & Facilities','Hostel office and campus facilities requests.',9,true)
on conflict(id) do update set name=excluded.name,description=excluded.description,average_service_minutes=excluded.average_service_minutes,is_active=excluded.is_active;

insert into public.ql_counters(id,centre_id,name,is_active) values
('00000000-0000-4000-8000-000000000301','00000000-0000-4000-8000-000000000101','Student Records',true),
('00000000-0000-4000-8000-000000000302','00000000-0000-4000-8000-000000000101','Finance & Scholarships',true),
('00000000-0000-4000-8000-000000000303','00000000-0000-4000-8000-000000000101','Examination Cell',true),
('00000000-0000-4000-8000-000000000304','00000000-0000-4000-8000-000000000101','Campus Help Desk',true)
on conflict(id) do update set name=excluded.name,is_active=excluded.is_active;

insert into public.ql_counter_services(counter_id,service_id) values
('00000000-0000-4000-8000-000000000301','00000000-0000-4000-8000-000000000201'),
('00000000-0000-4000-8000-000000000301','00000000-0000-4000-8000-000000000202'),
('00000000-0000-4000-8000-000000000301','00000000-0000-4000-8000-000000000203'),
('00000000-0000-4000-8000-000000000302','00000000-0000-4000-8000-000000000204'),
('00000000-0000-4000-8000-000000000303','00000000-0000-4000-8000-000000000205'),
('00000000-0000-4000-8000-000000000304','00000000-0000-4000-8000-000000000206'),
('00000000-0000-4000-8000-000000000304','00000000-0000-4000-8000-000000000207'),
('00000000-0000-4000-8000-000000000304','00000000-0000-4000-8000-000000000208')
on conflict do nothing;

commit;
