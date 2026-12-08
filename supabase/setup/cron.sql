select cron.schedule('school-bells-v2-minute','* * * * *',$job$
select net.http_post(url:='https://efibfevyiepkwpnobaro.supabase.co/functions/v1/school-bells-v2',headers:=jsonb_build_object('Content-Type','application/json','X-School-Worker',(select decrypted_secret from vault.decrypted_secrets where name='sb2_worker_key')),body:='{"path":"/worker"}'::jsonb,timeout_milliseconds:=55000);
$job$);