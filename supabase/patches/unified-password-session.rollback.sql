-- Restore the pre-unification account readiness requirement.
begin;
CREATE OR REPLACE FUNCTION public.account_ready()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(auth.jwt()->>'client_id','')=''
    and coalesce((
      select active and not must_change_password
        and (role<>'manager' or coalesce(auth.jwt()->>'aal','aal1')='aal2')
      from public.profiles where id=auth.uid()
    ),false)
$function$;
commit;
