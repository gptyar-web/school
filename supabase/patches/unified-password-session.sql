-- Staged migration for the unified school application.
-- Does not remove any Auth identities, enrolled factors, data, or other application policies.
-- Replaces only the existing System account readiness check and adds a service-only session check.
begin;
create or replace function public.account_ready()
returns boolean language sql stable security definer set search_path = ''
as $$
 select coalesce(auth.jwt()->>'client_id','')=''
   and coalesce(auth.jwt()->>'role','')='authenticated'
   and exists (
     select 1 from public.profiles p
     join auth.users u on u.id=p.id
     join auth.sessions s on s.user_id=p.id
       and s.id::text=auth.jwt()->>'session_id'
     where p.id=auth.uid() and p.active and not p.must_change_password
       and (s.not_after is null or s.not_after>now())
       and (u.banned_until is null or u.banned_until<=now())
       and nullif(to_jsonb(u)->>'deleted_at','') is null
   )
$$;
revoke all on function public.account_ready() from public, anon;
grant execute on function public.account_ready() to authenticated;
-- The service verifies the exact JWT with native Auth before calling this.
-- Keep the role, active account, live session and ban checks independent of the UI.
create or replace function public.assert_unified_manager_session(p_user uuid,p_session uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare current_session auth.sessions;
begin
 if current_user is null or p_user is null or p_session is null or not exists(
   select 1 from public.profiles p join auth.users u on u.id=p.id
   where p.id=p_user and p.role='manager' and p.active
     and (u.banned_until is null or u.banned_until<=clock_timestamp())
     and nullif(to_jsonb(u)->>'deleted_at','') is null
 ) then raise exception 'SESSION_REQUIRED'; end if;
 select * into current_session from auth.sessions where id=p_session and user_id=p_user for share nowait;
 if not found or (current_session.not_after is not null and current_session.not_after<=clock_timestamp()) then raise exception 'SESSION_REQUIRED'; end if;
 return true;
exception when lock_not_available then raise exception 'SESSION_REQUIRED';
end
$$;
revoke all on function public.assert_unified_manager_session(uuid,uuid) from public,anon,authenticated;
grant execute on function public.assert_unified_manager_session(uuid,uuid) to service_role;
commit;
