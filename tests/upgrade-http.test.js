import {test,after,before} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {spawn} from 'node:child_process';import {randomBytes,randomUUID} from 'node:crypto';
import {createServer} from 'node:net';import {DatabaseSync} from 'node:sqlite';
const dir=mkdtempSync(join(tmpdir(),'school-upgrade-')), key=randomBytes(32).toString('hex');let child,cookie,port,dest;
async function start(k=key){port=await new Promise(r=>{const s=createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>r(p));});});child=spawn(process.execPath,['--import','./tests/fixtures/mock-eitaa.js','backend/server.js'],{env:{...process.env,PORT:String(port),HOST:'127.0.0.1',DATA_DIR:dir,APP_KEY:k,ADMIN_USERNAME:'admin',ADMIN_PASSWORD:'test-only-password-123',TRUSTED_PROXY_IPS:'127.0.0.1',COOKIE_SECURE:'false',APP_ORIGIN:''},stdio:['ignore','pipe','pipe']});await new Promise((resolve,reject)=>{let timeout=setTimeout(()=>reject(Error('server timeout')),8000);child.stdout.on('data',d=>{if(d.toString().includes('ready')){clearTimeout(timeout);resolve();}});child.on('exit',c=>{clearTimeout(timeout);reject(Error('server exit '+c));});});}
async function stop(){if(child&&child.exitCode===null){child.kill();await new Promise(r=>child.once('exit',r));}}
before(()=>start());after(async()=>{await stop();rmSync(dir,{recursive:true,force:true});});
async function request(path,method='GET',data,files,ip='198.51.100.20'){
 const headers={'X-School-Request':'1','X-Forwarded-For':ip,...(cookie?{Cookie:cookie}:{})};let body;
 if(files){body=new FormData();body.set('data',JSON.stringify(data));for(const f of files)body.append('files',new Blob(['sample']),f);}
 else if(data!==undefined){headers['Content-Type']='application/json';body=JSON.stringify(data);}
 const r=await fetch(`http://127.0.0.1:${port}/api${path}`,{method,headers,body});return {status:r.status,j:await r.json(),cookie:r.headers.get('set-cookie')};
}
async function login(){const r=await request('/login','POST',{username:'admin',password:'test-only-password-123'});assert.equal(r.status,200);cookie=r.cookie.split(';')[0];}
async function waitJob(id){for(let i=0;i<40;i++){const r=(await request('/reports/'+id)).j.row;if(['sent','failed','cancelled'].includes(r.status))return r;await new Promise(r=>setTimeout(r,150));}throw Error('queue timeout');}
test('HTTP: proxy separates login rate limits and prevents SQL injection',async()=>{
 for(let i=0;i<8;i++)assert.equal((await request('/login','POST',{username:"admin' OR 1=1 --",password:'wrong'},null,'198.51.100.10')).status,401);
 assert.equal((await request('/login','POST',{username:'admin',password:'wrong'},null,'198.51.100.10')).status,429);
 await login();assert.equal((await request('/settings')).j.token_state,'missing');
});
test('HTTP: token lifecycle, encrypted SQLite, mock getMe and redaction',async()=>{
 assert.equal((await request('/settings','PUT',{token:'private-test-token'})).status,200);
 let s=(await request('/settings')).j;assert.equal(s.token_state,'unchecked');assert.ok(!JSON.stringify(s).includes('private-test-token'));
 const db=new DatabaseSync(join(dir,'school.sqlite'),{readOnly:true});const encrypted=JSON.parse(db.prepare("SELECT value FROM settings WHERE key='api_token'").get().value);db.close();assert.match(encrypted,/^[0-9a-f]{24}:/);assert.ok(!encrypted.includes('private-test-token'));
 const r=(await request('/connection','POST',{})).j;assert.equal(r.ok,true);assert.equal(r.account.username,'mock_account');assert.ok(!JSON.stringify(r).includes('private-test-token'));s=(await request('/settings')).j;assert.equal(s.token_state,'connected');assert.ok(s.connection.at);
 await request('/settings','PUT',{token:'invalid-token'});const bad=(await request('/connection','POST',{})).j;assert.equal(bad.ok,false);assert.ok(!JSON.stringify(bad).includes('invalid-token'));assert.equal((await request('/settings')).j.token_state,'error');
 await request('/settings','PUT',{clear_token:true});assert.equal((await request('/settings')).j.token_state,'missing');
 await request('/settings','PUT',{token:'private-test-token'});dest=(await request('/destinations','POST',{name:'<img src=x onerror=alert(1)>',chat_id:'testchannel',kind:'channel',active:true})).j.id;
});
test('HTTP: test text explicit confirmation, duplicate request and real queue result (mock)',async()=>{
 const data={destination_id:dest,title:'test',text:'hello',request_id:randomUUID()};assert.equal((await request('/text-test','POST',data)).status,400);
 const a=await request('/text-test','POST',{...data,confirm:true});assert.equal(a.status,200,JSON.stringify(a));const b=await request('/text-test','POST',{...data,confirm:true});assert.equal(a.j.id,b.j.id);
 const r=await waitJob(a.j.id);assert.equal(r.status,'sent');assert.equal(r.message_id,'123');assert.equal(r.attempts,1);assert.ok(!r.api_response.includes('private-test-token'));
});
test('HTTP: both file methods explicitly tested; no fallback (mock)',async()=>{
 for(const method of ['sendFile','sendDocument']){const a=await request('/file-test','POST',{destination_id:dest,file_method:method,confirm:true,request_id:randomUUID()},['sample.txt']);assert.equal(a.status,200,JSON.stringify(a));const r=await waitJob(a.j.id);assert.equal(r.status,'sent');assert.match(r.api_response,new RegExp(method));const s=(await request('/settings')).j;assert.equal(s.file_method,method);assert.equal(s.file_verified,true);}
});
test('HTTP: explicit rejection and malformed response do not repeat tests',async()=>{
 await request('/settings','PUT',{retry_count:3});for(const text of ['reject','invalid']){const a=await request('/text-test','POST',{destination_id:dest,title:'test',text,confirm:true,request_id:randomUUID()});assert.equal(a.status,200);const r=await waitJob(a.j.id);assert.equal(r.status,'failed');assert.equal(r.uncertain,text==='invalid'?1:0);assert.equal(r.attempts,1);if(r.uncertain)assert.equal((await request('/reports/'+r.id+'/retry','POST',{})).status,400);}
});
test('HTTP: restart persists data and wrong APP_KEY does not erase token',async()=>{
 await stop();await start(randomBytes(32).toString('hex'));await login();let s=(await request('/settings')).j;assert.equal(s.token_state,'key_error');assert.equal(s.token_configured,true);assert.equal((await request('/connection','POST',{})).j.ok,false);assert.equal((await request('/destinations')).j[0].id,dest);
 await stop();await start();await login();s=(await request('/settings')).j;assert.equal(s.token_configured,true);assert.notEqual(s.token_state,'key_error');assert.equal((await request('/connection','POST',{})).j.ok,true);
});
test('HTTP: API request rate limiting is independent of other proxy clients',async()=>{
 const ip='198.51.100.99';for(let i=0;i<240;i++)assert.equal((await request('/me','GET',undefined,null,ip)).status,200);
 assert.equal((await request('/me','GET',undefined,null,ip)).status,429);assert.equal((await request('/me','GET',undefined,null,'198.51.100.98')).status,200);
});
