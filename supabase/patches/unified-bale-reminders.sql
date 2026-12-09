-- Extend only the School Bells queue with durable reminder jobs.
begin;
alter table public.sb2_jobs drop constraint if exists sb2_jobs_source_kind_check;
alter table public.sb2_jobs add constraint sb2_jobs_source_kind_check check (source_kind in ('bell','homework','announcements','test','holiday','reminder'));
commit;
