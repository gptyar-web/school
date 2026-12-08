-- School Bells 2.0 isolated schema.
begin;
create extension if not exists pgcrypto with schema extensions;
create table public.sb2_state(id integer primary key check(id=1),version bigint not null default 0,data jsonb not null);
insert into public.sb2_state(id,data) values(1,'{"seq":0,"settings":{},"weekly":{},"daily":{},"destinations":[],"homework":[],"announcements":[],"files":{}}');
create table public.sb2_admins(username text primary key,password_hash text not null);
create table public.sb2_sessions(hash text primary key,username text not null references public.sb2_admins on delete cascade,expires_at timestamptz not null);
create table public.sb2_rates(bucket text primary key,n integer not null,expires_at timestamptz not null);
create table public.sb2_activity(id bigint generated always as identity primary key,at bigint not null default extract(epoch from now())::bigint,username text not null,action text not null,detail text not null default '');
create table public.sb2_jobs(id bigint generated always as identity primary key,unique_key text unique not null,source_kind text not null check(source_kind in ('bell','homework','announcements','test','holiday')),source_id bigint not null,day date not null,destination_id bigint not null,bell_number integer,due_at bigint not null,created_at bigint not null default extract(epoch from now())::bigint,data jsonb not null,status text not null default 'pending' check(status in ('pending','processing','sent','failed','cancelled')),attempts integer not null default 0,uncertain boolean not null default false,manual_cancel boolean not null default false,claimed_at bigint,sent_at bigint,message_id text,api_response text,error text);
create index sb2_due on public.sb2_jobs(due_at,id) where status='pending';
create index sb2_source on public.sb2_jobs(source_kind,source_id);
create table public.sb2_logs(id bigint generated always as identity primary key,job_id bigint not null references public.sb2_jobs,at bigint not null default extract(epoch from now())::bigint,status text not null,response text,error text);
create index sb2_logs_job on public.sb2_logs(job_id,id);
create table public.sb2_health(id integer primary key check(id=1),last_tick timestamptz);
insert into public.sb2_health values(1,null);
do $$ declare t text; begin foreach t in array array['sb2_state','sb2_admins','sb2_sessions','sb2_rates','sb2_activity','sb2_jobs','sb2_logs','sb2_health'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on table public.%I from public,anon,authenticated',t);execute format('grant select,insert,update,delete on table public.%I to service_role',t);end loop;end $$;
grant usage,select on sequence public.sb2_activity_id_seq,public.sb2_jobs_id_seq,public.sb2_logs_id_seq to service_role;
insert into storage.buckets(id,name,public,file_size_limit) values('sb2-private','sb2-private',false,10485760);
create policy sb2_fence on storage.objects as restrictive for all to anon,authenticated using(bucket_id<>'sb2-private') with check(bucket_id<>'sb2-private');
select vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'sb2_aes_key');
select vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'sb2_worker_key');
create function public.sb2_keys() returns jsonb language sql security definer set search_path='' as $$select jsonb_object_agg(name,decrypted_secret) from vault.decrypted_secrets where name in ('sb2_aes_key','sb2_worker_key')$$;
create function public.sb2_rate(b text,max_n int,seconds_n int) returns boolean language plpgsql set search_path='' as $$declare hits int;begin delete from public.sb2_rates where expires_at<=now(); insert into public.sb2_rates(bucket,n,expires_at) values(b,1,now()+make_interval(secs=>seconds_n)) on conflict(bucket) do update set n=case when sb2_rates.expires_at<=now() then 1 else sb2_rates.n+1 end,expires_at=case when sb2_rates.expires_at<=now() then now()+make_interval(secs=>seconds_n) else sb2_rates.expires_at end returning n into hits;return hits<=max_n;end$$;
create function public.sb2_login(u text,p text) returns jsonb language plpgsql set search_path='' as $$declare h text;t text;begin
 if not public.sb2_rate('login:global',60,900) then return jsonb_build_object('error','rate');end if;
 select password_hash into h from public.sb2_admins where username=u;
 if not public.sb2_rate('login:'||case when h is null then 'unknown' else u end,8,900) then return jsonb_build_object('error','rate');end if;
 if h is null or octet_length(p)>72 or extensions.crypt(p,h)<>h then return jsonb_build_object('error','invalid');end if;
 delete from public.sb2_sessions where expires_at<=now();t=encode(extensions.gen_random_bytes(32),'hex');insert into public.sb2_sessions values(encode(extensions.digest(t,'sha256'),'hex'),u,now()+interval '8 hours');delete from public.sb2_rates where bucket='login:'||u;insert into public.sb2_activity(username,action) values(u,'ورود به سامانه');return jsonb_build_object('session',t,'username',u);end$$;
create function public.sb2_password(u text,old_p text,new_p text,session_hash text) returns boolean language plpgsql set search_path='' as $$declare h text;begin if length(new_p)<12 or octet_length(new_p)>72 or octet_length(old_p)>72 then return false;end if;select password_hash into h from public.sb2_admins where username=u for update;if h is null or extensions.crypt(old_p,h)<>h then return false;end if;update public.sb2_admins set password_hash=extensions.crypt(new_p,extensions.gen_salt('bf',12)) where username=u;delete from public.sb2_sessions where username=u and hash<>session_hash;insert into public.sb2_activity(username,action) values(u,'تغییر رمز عبور');return true;end$$;
create function public.sb2_log_trigger() returns trigger language plpgsql set search_path='' as $$begin if tg_op='INSERT' then insert into public.sb2_logs(job_id,status,response,error) values(new.id,new.status,new.api_response,new.error);elsif old.status is distinct from new.status or old.attempts is distinct from new.attempts then insert into public.sb2_logs(job_id,status,response,error) values(new.id,new.status,new.api_response,new.error);end if;return new;end$$;
create trigger sb2_log after insert or update on public.sb2_jobs for each row execute function public.sb2_log_trigger();
create function public.sb2_sync(expected bigint,next_data jsonb,desired jsonb,actor text,act text,lock_kind text,lock_id bigint,test_job jsonb default null) returns boolean language plpgsql set search_path='' as $$declare v bigint;j jsonb;begin
 select version into v from public.sb2_state where id=1 for update;if v<>expected then return false;end if;
 if lock_kind is not null and exists(select 1 from public.sb2_jobs where source_kind=lock_kind and source_id=lock_id and (case when act='حذف پیام' then status='processing' else attempts>0 end)) then raise exception 'publication_locked';end if;
 if next_data is not null then update public.sb2_state set data=next_data,version=version+1 where id=1;end if;
 update public.sb2_jobs set status='failed',error='مهلت ارسال سپری شد' where status='pending' and due_at<floor(extract(epoch from clock_timestamp()))::bigint-coalesce((coalesce(next_data,(select data from public.sb2_state where id=1))->'settings'->>'grace_minutes')::bigint,60)*60;
 update public.sb2_jobs set status='cancelled',error='برنامه یا مقصد تغییر کرده است' where status='pending' and source_kind<>'test' and not exists(select 1 from jsonb_array_elements(desired) e where e->>'unique_key'=sb2_jobs.unique_key);
 for j in select * from jsonb_array_elements(desired) loop
 if j->>'source_kind'='bell' and exists(select 1 from public.sb2_jobs x where x.source_kind='bell' and x.day=(j->>'day')::date and x.destination_id=(j->>'destination_id')::bigint and x.bell_number=(j->>'bell_number')::int and x.unique_key<>j->>'unique_key' and x.attempts>0) then continue;end if;
 insert into public.sb2_jobs(unique_key,source_kind,source_id,day,destination_id,bell_number,due_at,data) values(j->>'unique_key',j->>'source_kind',(j->>'source_id')::bigint,(j->>'day')::date,(j->>'destination_id')::bigint,(j->>'bell_number')::int,(j->>'due_at')::bigint,j->'data')
 on conflict(unique_key) do update set data=excluded.data,due_at=excluded.due_at,bell_number=excluded.bell_number,status='pending',error=null where sb2_jobs.attempts=0 and not sb2_jobs.manual_cancel and sb2_jobs.status in('pending','cancelled');
 end loop;
 if test_job is not null then j=test_job;insert into public.sb2_jobs(unique_key,source_kind,source_id,day,destination_id,bell_number,due_at,data) values(j->>'unique_key','test',0,(j->>'day')::date,(j->>'destination_id')::bigint,null,(j->>'due_at')::bigint,j->'data') on conflict(unique_key) do nothing;end if;
 if actor is not null and act is not null then insert into public.sb2_activity(username,action) values(actor,act);end if;return true;end$$;
create function public.sb2_claim(expected bigint) returns setof public.sb2_jobs language plpgsql set search_path='' as $$declare v bigint;s jsonb;n bigint=extract(epoch from clock_timestamp())::bigint;begin
 select version,data into v,s from public.sb2_state where id=1 for update;if v<>expected then return;end if;update public.sb2_health set last_tick=now() where id=1;
 update public.sb2_jobs set status='failed',uncertain=true,error='نتیجه ارسال پس از توقف نامشخص است' where status='processing' and claimed_at<n-300;
 update public.sb2_jobs set status='failed',error='مهلت ارسال سپری شد' where status='pending' and due_at<n-coalesce((s->'settings'->>'grace_minutes')::bigint,60)*60;
 if s->'settings'->>'token_enc' is null then return;end if;
 return query with pick as(select id from public.sb2_jobs where status='pending' and due_at<=n order by due_at,id for update skip locked limit 1) update public.sb2_jobs j set status='processing',attempts=j.attempts+1,claimed_at=n from pick where j.id=pick.id returning j.*;end$$;
create function public.sb2_finish(job bigint,claim bigint,new_status text,resp text,err text,ambiguous boolean,mid text,retry_at bigint,verified_method text,revision text) returns boolean language plpgsql set search_path='' as $$declare s jsonb;begin
 select data into s from public.sb2_state where id=1 for update;
 update public.sb2_jobs set status=new_status,api_response=resp,error=err,uncertain=ambiguous,message_id=mid,sent_at=case when new_status='sent' then extract(epoch from clock_timestamp())::bigint else null end,due_at=coalesce(retry_at,due_at) where id=job and status='processing' and claimed_at=claim;
 if not found then return false;end if;
 if new_status='sent' and verified_method in('sendFile','sendDocument') and revision=s->'settings'->>'token_revision' then update public.sb2_state set data=jsonb_set(data,'{settings}',(data->'settings')||jsonb_build_object('file_method',verified_method,'file_verified',true)),version=version+1 where id=1;end if;return true;end$$;
create function public.sb2_job_action(job bigint,act text,actor text) returns boolean language plpgsql set search_path='' as $$declare s jsonb;j public.sb2_jobs;begin select data into s from public.sb2_state where id=1 for update;select * into j from public.sb2_jobs where id=job for update;if not found then return false;end if;
 if act='cancel' and j.status='pending' then update public.sb2_jobs set status='cancelled',manual_cancel=true,error='لغو توسط مدیر' where id=job;
 elsif act='retry' and j.status='failed' and not j.uncertain and not j.manual_cancel and j.data->>'token_revision' is not distinct from s->'settings'->>'token_revision' then
 if not exists(select 1 from jsonb_array_elements(s->'destinations') d where (d->>'id')::bigint=j.destination_id and d->>'active'='true' and d->>'chat_id'=j.data->>'chat_id') then return false;end if;
 update public.sb2_jobs set status='pending',due_at=extract(epoch from now())::bigint,error=null where id=job;
 else return false;end if;insert into public.sb2_activity(username,action,detail) values(actor,act,job::text);return true;end$$;
create function public.sb2_stats(start_at bigint,end_at bigint,windows jsonb) returns jsonb language sql stable set search_path='' as $$
select jsonb_build_object('pending',(select count(*) from public.sb2_jobs where status in('pending','processing')),'sent',(select count(*) from public.sb2_jobs where status='sent' and sent_at>=start_at and sent_at<end_at),'failed',(select count(*) from public.sb2_jobs where status='failed' and due_at>=start_at and due_at<end_at),'chart',(select coalesce(jsonb_agg(jsonb_build_object('day',w->>'day','label',w->>'label','sent',(select count(*) from public.sb2_jobs where status='sent' and sent_at>=(w->>'a')::bigint and sent_at<(w->>'b')::bigint),'failed',(select count(*) from public.sb2_jobs where status='failed' and due_at>=(w->>'a')::bigint and due_at<(w->>'b')::bigint)) order by w->>'day'),'[]'::jsonb) from jsonb_array_elements(windows) w))
$$;
create index sb2_status_sent on public.sb2_jobs(sent_at) where status='sent';
create index sb2_status_failed on public.sb2_jobs(due_at) where status='failed';
do $$declare f regprocedure;begin for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'sb2_%' loop execute format('revoke all on function %s from public,anon,authenticated',f);execute format('grant execute on function %s to service_role',f);end loop;end$$;
notify pgrst,'reload schema';
commit;