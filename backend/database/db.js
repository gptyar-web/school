import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
export const dataDir=resolve(process.env.DATA_DIR||'data');
export const uploadDir=resolve(dataDir,'uploads');
mkdirSync(uploadDir,{recursive:true,mode:0o700});
export const db=new DatabaseSync(resolve(dataDir,'school.sqlite'));
db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
export const run=(s,...a)=>db.prepare(s).run(...a);
export const get=(s,...a)=>db.prepare(s).get(...a);
export const all=(s,...a)=>db.prepare(s).all(...a);
export function tx(fn){db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}}
export const now=()=>Math.floor(Date.now()/1000);
export const setting=(key,fallback=null)=>{const r=get('SELECT value FROM settings WHERE key=?',key);return r?JSON.parse(r.value):fallback;};
export const set=(key,value)=>run('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,JSON.stringify(value));
export const defaults={school_name:'مدرسه من',timezone:'Asia/Tehran',holidays:[6],bell_template:'🔔 اطلاعیه {bell_title}\n\nدانش‌آموزان عزیز کلاس {class_name}، زنگ {bell_number} آغاز شد.\n🏫 {school_name}\n📅 {date}\n⏰ {start_time}',homework_template:'📚 تکالیف زنگ {bell_number}\n🏫 {school_name}\n📅 {date}\nکلاس: {class_name}\n📘 {subject} | {teacher}\n{title}\n{body}\n⏰ مهلت: {deadline}',retry_count:0,retry_delay:120,grace_minutes:60,file_method:'sendFile',notifications:true};
for(let i=0;i<7;i++)run('INSERT OR IGNORE INTO weekly_schedules(weekday) VALUES(?)',i);
for(const [k,v] of Object.entries(defaults))if(setting(k)===null)set(k,v);
export function activity(user,action,detail=''){run('INSERT INTO activity_logs(at,user_id,action,detail) VALUES(?,?,?,?)',now(),user||null,action,detail);}
export function log(id,status,response=null,error=null){run('INSERT INTO message_logs(message_id,at,status,response,error) VALUES(?,?,?,?,?)',id,now(),status,response,error);}
