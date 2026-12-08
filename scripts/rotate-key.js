// Offline key rotation for the local .env deployment. Stop all workers first.
// A crash between database commit and rename leaves .env.next for recovery.
import {existsSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
if(!process.argv.includes('--offline-confirmed')){console.error('ابتدا سرور را متوقف و پشتیبان تهیه کنید؛ سپس --offline-confirmed را اضافه کنید.');process.exit(1);}
if(!existsSync('.env')||existsSync('.env.next')||existsSync('.env.previous')){console.error('فایل .env موجود نیست یا فایل بازیابی قبلی وجود دارد؛ ابتدا وضعیت را بررسی کنید.');process.exit(1);}
const oldKey=process.env.APP_KEY, source=readFileSync('.env','utf8');
if(!/^[a-f0-9]{64}$/i.test(oldKey||'')||!source.split(/\r?\n/).includes('APP_KEY='+oldKey)){console.error('این ابزار به APP_KEY بدون نقل قول و مطابق فایل .env نیاز دارد.');process.exit(1);}
const {db,setting,set,tx}=await import('../backend/database/db.js');
const {decrypt,encrypt}=await import('../backend/middleware/security.js');
let committed=false;
try{
 const encrypted=setting('api_token'), plain=encrypted?decrypt(encrypted):null;
 const next=randomBytes(32).toString('hex');
 writeFileSync('.env.previous',source,{mode:0o600,flag:'wx'});
 writeFileSync('.env.next',source.replace(/^APP_KEY=[a-f0-9]{64}(?=\r?$)/im,'APP_KEY='+next),{mode:0o600,flag:'wx'});
 process.env.APP_KEY=next;
 tx(()=>{if(plain)set('api_token',encrypt(plain));});committed=true;
 renameSync('.env.next','.env');
 console.log('کلید تغییر کرد؛ قبل از حذف امن .env.previous اتصال را بررسی کنید.');
}catch{process.env.APP_KEY=oldKey;console.error(committed?'داده با کلید جدید رمز شده است؛ فایل .env.next را به .env منتقل کنید.':'تغییر کلید کامل نشد؛ کلید قبلی معتبر است. فایل‌های بازیابی را بررسی کنید.');process.exitCode=1;}
finally{db.close();}
