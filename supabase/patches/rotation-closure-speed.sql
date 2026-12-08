begin;
update public.sb2_state
set data=jsonb_set(
  jsonb_set(
    jsonb_set(
      jsonb_set(data,'{weekly_shifts}','{"morning":{"0":[{"id":4,"bell_number":1,"position":0,"title":"فارسی","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]},{"id":5,"bell_number":2,"position":1,"title":"مطالعات","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]},{"id":6,"bell_number":3,"position":2,"title":"پیام","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]}],"1":[{"id":10,"bell_number":1,"position":0,"title":"قرآن","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]},{"id":11,"bell_number":2,"position":1,"title":"ریاضی","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]},{"id":12,"bell_number":3,"position":2,"title":"زبان","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]}],"2":[{"id":16,"bell_number":1,"position":0,"title":"مطالعات","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]},{"id":17,"bell_number":2,"position":1,"title":"هنر","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]},{"id":18,"bell_number":3,"position":2,"title":"علوم","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]}],"3":[{"id":22,"bell_number":1,"position":0,"title":"فناوری","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]},{"id":23,"bell_number":2,"position":1,"title":"عربی","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]},{"id":24,"bell_number":3,"position":2,"title":"ریاضی","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]}],"4":[{"id":28,"bell_number":1,"position":0,"title":"ورزش","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]},{"id":29,"bell_number":2,"position":1,"title":"نگارش","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]},{"id":30,"bell_number":3,"position":2,"title":"دفاعی","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]}]},"afternoon":{"0":[{"id":7,"bell_number":1,"position":0,"title":"پیام","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]},{"id":8,"bell_number":2,"position":1,"title":"علوم","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]},{"id":9,"bell_number":3,"position":2,"title":"فارسی","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]}],"1":[{"id":13,"bell_number":1,"position":0,"title":"زبان","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]},{"id":14,"bell_number":2,"position":1,"title":"ریاضی","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]},{"id":15,"bell_number":3,"position":2,"title":"قرآن","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]}],"2":[{"id":19,"bell_number":1,"position":0,"title":"علوم","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]},{"id":20,"bell_number":2,"position":1,"title":"هنر","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]},{"id":21,"bell_number":3,"position":2,"title":"مطالعات","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]}],"3":[{"id":25,"bell_number":1,"position":0,"title":"ریاضی","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]},{"id":26,"bell_number":2,"position":1,"title":"عربی","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]},{"id":27,"bell_number":3,"position":2,"title":"فناوری","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]}],"4":[{"id":31,"bell_number":1,"position":0,"title":"دفاعی","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]},{"id":32,"bell_number":2,"position":1,"title":"نگارش","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]},{"id":33,"bell_number":3,"position":2,"title":"ورزش","class_name":"","kind":"lesson","start_time":"","end_time":"","send_time":"","active":true,"auto_send":false,"template":"","destinations":[]}]}}'::jsonb,true),
    '{closures}','[]'::jsonb,true
  ),
  '{settings}',coalesce(data->'settings','{}'::jsonb)||jsonb_build_object(
    'rotation_anchor_date','2026-12-05',
    'rotation_anchor_shift','morning',
    'shift_windows',jsonb_build_object(
      'morning',jsonb_build_object('start','07:15','end','12:15'),
      'afternoon',jsonb_build_object('start','12:15','end','17:15')
    )
  ),true
),
'{seq}',to_jsonb(greatest(coalesce((data->>'seq')::integer,0),33)),true
),
version=version+1
where id=1 and data->'weekly_shifts' is null;


alter table public.sb2_jobs drop constraint if exists sb2_jobs_source_kind_check;
alter table public.sb2_jobs add constraint sb2_jobs_source_kind_check check (source_kind in ('bell','homework','announcements','test','holiday'));

drop function if exists public.sb2_reports(text,text,bigint,integer,date,text,integer,integer,integer);
create or replace function public.sb2_reports(p_status text default null,p_kind text default null,p_destination bigint default null,p_day date default null,p_weekday integer default null,p_bell integer default null,p_search text default null,p_limit integer default 30,p_offset integer default 0)
returns jsonb language sql stable set search_path='' as $$
with filtered as materialized (
 select j.* from public.sb2_jobs j
 where (p_status is null or j.status=p_status)
 and (p_kind is null or j.source_kind=p_kind)
 and (p_destination is null or j.destination_id=p_destination)
 and (p_day is null or j.day=p_day)
 and (p_weekday is null or ((extract(dow from j.day)::integer+1)%7)=p_weekday)
 and (p_bell is null or j.bell_number=p_bell)
 and (p_search is null or concat_ws(' ',j.data->>'title',j.data->>'body',j.data->>'destination_name') ilike '%'||p_search||'%')
), page as (
 select * from filtered order by due_at desc,id desc limit greatest(1,least(p_limit,500)) offset greatest(0,p_offset)
)
select jsonb_build_object(
 'total',(select count(*) from filtered),
 'rows',coalesce((select jsonb_agg((to_jsonb(x)-'data')||jsonb_build_object('chat_id',x.data->>'chat_id','destination_name',x.data->>'destination_name','title',x.data->>'title','body',x.data->>'body','attachment_id',x.data->>'attachment_id','options',coalesce(x.data->'options','{}'::jsonb)) order by x.due_at desc,x.id desc) from page x),'[]'::jsonb)
)
$$;
revoke all on function public.sb2_reports(text,text,bigint,date,integer,integer,text,integer,integer) from public,anon,authenticated;
grant execute on function public.sb2_reports(text,text,bigint,date,integer,integer,text,integer,integer) to service_role;
create index if not exists sb2_jobs_status_kind_due on public.sb2_jobs(status,source_kind,due_at,id);
create index if not exists sb2_jobs_destination_day on public.sb2_jobs(destination_id,day);
create index if not exists sb2_activity_recent on public.sb2_activity(id desc);
notify pgrst,'reload schema';
commit;
