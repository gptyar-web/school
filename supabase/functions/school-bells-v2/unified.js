// Access to academic records always uses the authenticated user's token and existing RLS/RPC policies.
import * as db from './db.js';
import * as m from './model.js';
import {digest,encrypt,decrypt} from './provider.js';
import {menu,staffMenu,baleCall} from './bale.js';
import {localDay,plusDay,persianDay,weekday} from './time.js';
const SITE='https://gptyar-web.github.io/school/';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROLES={system:['student','teacher','manager'],kh2:['student','teacher','deputy','admin','gate']};
const names={student:'دانش‌آموز',teacher:'دبیر',manager:'مدیر',admin:'مدیر',deputy:'معاون',gate:'نماینده'};
const moduleNames={system:'سامانه آموزشی',kh2:'سامانه اجرایی'};
const modules={system:SITE+'modules/system/',kh2:SITE+'modules/kolahdozan2/'};
const safeId=x=>{if(typeof x!=='string'||!UUID.test(x))throw Error('شناسه نامعتبر است.');return x};
const eq=(k,v)=>k+'=eq.'+encodeURIComponent(String(v));
const rows=async(token,table,q)=>userRequest(token,'/rest/v1/'+table+'?'+q);
const rpc=(token,name,data={})=>userRequest(token,'/rest/v1/rpc/'+name,{method:'POST',data});
export async function userRequest(token,path,{method='GET',data}={},fetcher=fetch){
 const url=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_ANON_KEY');
 if(!url||!key||typeof token!=='string'||token.length>8192||!/^[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+$/.test(token))throw Error('نشست حساب مدرسه معتبر نیست.');
 let res;try{res=await fetcher(url+path,{method,headers:{apikey:key,Authorization:'Bearer '+token,...(data!==undefined?{'Content-Type':'application/json'}:{})},body:data===undefined?undefined:JSON.stringify(data),signal:AbortSignal.timeout(10000),redirect:'error'})}catch{throw Error('ارتباط سامانه آموزشی برقرار نشد.')}
 if(!res.ok)throw Error('دسترسی مجاز نیست یا نشست پایان یافته است. از سایت دوباره اتصال را تأیید کنید.');
 const raw=await res.text();try{return raw?JSON.parse(raw):null}catch{throw Error('پاسخ سامانه آموزشی معتبر نیست.')}
}
function jwtExpiry(token){try{const p=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');const v=JSON.parse(atob(p.padEnd(Math.ceil(p.length/4)*4,'=')));return Number(v.exp)||0}catch{return 0}}
export async function verifyAccount(token,app){
 if(!ROLES[app])throw Error('نوع حساب معتبر نیست.');
 const user=await userRequest(token,'/auth/v1/user');const id=safeId(user?.id);
 let p,overview=null;
 if(app==='system'){if(await rpc(token,'account_ready')!==true)throw Error('ابتدا رمز اولیه و در صورت نیاز احراز دومرحله‌ای حساب را تکمیل کنید.');[p]=await rows(token,'profiles',eq('id',id)+'&select=id,full_name,role,active,must_change_password&limit=1');if(!p?.active||p.must_change_password)throw Error('حساب فعال و آماده نیست.')}
 else{overview=await rpc(token,'kh2_overview');p=overview?.me;if(p?.role==='gate'&&p.gate_revoked_at)throw Error('دسترسی نمایندگی لغو شده است.')}
 if(p?.id!==id||!ROLES[app].includes(p.role))throw Error('حساب این سامانه معتبر نیست.');
 const expires=Math.min(jwtExpiry(token),m.now()+900);if(expires<=m.now())throw Error('نشست حساب پایان یافته است.');
 return {id,role:p.role,name:p.full_name,expires,overview};
}
export function linked(s,chat,app){const x=s.bale_links[chat]?.[app],c=s.bale_chats[chat];return x&&c&&x.bot_id===s.settings.bale_bot_id&&x.user_id===c.user_id?x:null}
export function roleCompatible(s,chat,role){const a=s.students.find(x=>x.chat_id===chat);if(a&&role!=='student')return false;if(a&&!a.active)return false;const other=Object.values(s.bale_links[chat]||{});return !other.some(x=>(x.role==='student')!==(role==='student'))}
export async function createChallenge(s,chat,from){
 const code=Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('');
 for(const [id,x] of Object.entries(s.bale_challenges))if(x.expires<=m.now())delete s.bale_challenges[id];
 s.bale_challenges[chat]={hash:await digest(code),expires:m.now()+600,user_id:from,bot_id:s.settings.bale_bot_id};return code;
}
export async function linkAccount(s,v,key){
 const app=m.choice(v.app,['system','kh2']),code=m.str(v.code,24,true).toLowerCase();
 if(!/^[a-f0-9]{24}$/.test(code)||v.confirm!==true)throw Error('کد اتصال یا تأیید نامعتبر است.');
 const hash=await digest(code),found=Object.entries(s.bale_challenges).find(([chat,c])=>c.hash===hash&&c.expires>m.now()&&c.bot_id===s.settings.bale_bot_id&&s.bale_chats[chat]?.user_id===c.user_id);
 if(!found||!m.baleMode(s)||!s.settings.bale_ready)throw Error('کد اتصال منقضی یا نامعتبر است. از بازو کد جدید بگیرید.');
 const [chat,c]=found;if(!await db.rpc('rate',{b:'bale-link:'+hash,max_n:5,seconds_n:600}))throw Error('تعداد تلاش بیش از حد مجاز است. کد جدید بگیرید.');const account=await verifyAccount(v.access_token,app);
 if(!roleCompatible(s,chat,account.role))throw Error('نقش حساب با عضویت فعلی این گفتگو سازگار نیست.');
 for(const [other,apps] of Object.entries(s.bale_links))if(other!==chat&&apps[app]?.id===account.id)throw Error('این حساب به گفتگوی دیگری متصل است. ابتدا اتصال قبلی را لغو کنید.');
 const old=s.bale_links[chat]?.[app];if(old&&old.id!==account.id)throw Error('ابتدا اتصال حساب قبلی این سامانه را از بازو لغو کنید.');
 s.bale_links[chat]??={};s.bale_links[chat][app]={id:account.id,role:account.role,bot_id:c.bot_id,user_id:c.user_id,linked_at:old?.linked_at||m.now(),expires:account.expires,token_enc:await encrypt(v.access_token,key)};
 delete s.bale_challenges[chat];return {chat,role:account.role,app,expires:account.expires};
}
async function grant(s,chat,app,key,studentOnly=false){
 const l=linked(s,chat,app);if(!l||l.expires<=m.now()||!l.token_enc)throw Error('برای این بخش، از «اتصال حساب مدرسه» کد جدید بگیرید و در '+moduleNames[app]+' وارد کنید. دسترسی اطلاعات حساس ۱۵ دقیقه اعتبار دارد.');
 const token=await decrypt(l.token_enc,key),a=await verifyAccount(token,app);
 if(a.id!==l.id||a.role!==l.role||!roleCompatible(s,chat,a.role)||(studentOnly&&a.role!=='student'))throw Error('نقش یا دسترسی حساب تغییر کرده است. دوباره اتصال را تأیید کنید.');
 return {...a,token};
}
export function connectedMenu(s,chat,st){const a=['system','kh2'].map(app=>linked(s,chat,app)).filter(Boolean);return !st&&a.some(x=>x.role!=='student')?staffMenu:menu}
const inline=items=>({inline_keyboard:items.map(x=>[{text:x[0],callback_data:x[1]}])});
const fmtDate=d=>{try{return persianDay(String(d).slice(0,10))}catch{return '—'}};
const statusFa=x=>({pending:'در انتظار بررسی',approved:'پذیرفته‌شده',rejected:'ردشده',resolved:'بررسی‌شده',cancelled:'لغوشده',active:'ثبت‌شده',present:'حاضر',absent:'غایب',late:'تأخیر',excused_absent:'غیبت موجه',unexcused_absent:'غیبت غیرموجه',early_leave:'خروج زودهنگام',excused:'موجه',unexcused:'غیرموجه'})[x]||String(x||'—');
const n=v=>v==null?'—':Number(v).toLocaleString('fa-IR',{maximumFractionDigits:2});
const faTime=v=>new Intl.DateTimeFormat('fa-IR',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Tehran'}).format(new Date(v));
const scoreRows=async g=>{const [settings]=await rows(g.token,'school_settings','id=eq.true&select=report_cards_open,objections_open');if(settings?.report_cards_open!==true)throw Error('نمایش کارنامه در سامانه آموزشی بسته است.');const data=await rows(g.token,'scores',eq('student_id',g.id)+'&select=id,class_id,subject_id,period,continuous_score,final_score,lesson_score,subjects(title),classes(title,academic_year)&order=period.desc&limit=120');return {data,settings}};
const subj=x=>x.subjects?.title||'درس';
const schoolClass=x=>[x.classes?.title,x.classes?.academic_year].filter(Boolean).join(' · ');
function reportText(data){
 const groups=new Map();
 for(const x of data){const k=x.class_id+':'+x.subject_id;let a=groups.get(k);if(!a){a={title:subj(x),className:schoolClass(x),periods:[]};groups.set(k,a)}a.periods.push(x)}
 const blocks=[];for(const a of groups.values()){const p1=a.periods.find(x=>String(x.period).includes('اول')),p2=a.periods.find(x=>String(x.period).includes('دوم'));const annual=p1?.lesson_score!=null&&p2?.lesson_score!=null?(Number(p1.lesson_score)+Number(p2.lesson_score))/2:null;blocks.push(a.title+' | '+a.className+'\n'+a.periods.map(p=>p.period+'؛ تکوینی '+n(p.continuous_score)+'، پایانی '+n(p.final_score)+'، نمره درس '+n(p.lesson_score)).join('\n')+'\nسالانه: '+n(annual))}
 return blocks.length?'📊 کارنامه و نمرات ثبت‌شده\n'+blocks.join('\n\n')+'\nبرای کارنامه رسمی، معدل و چاپ به سایت مراجعه کنید.': 'نمره قابل مشاهده‌ای ثبت نشده است.';
}
export async function refreshExamCache(s){
 const result={};for(const st of s.students.filter(x=>x.active&&s.classes.some(c=>c.id===x.class_id&&c.active))){
  const l=linked(s,st.chat_id,'system');if(!l||l.role!=='student'||!UUID.test(l.id))continue;
  try{
   const [profile]=await (await db.request('/rest/v1/profiles?'+eq('id',l.id)+'&select=id,active,role,must_change_password&limit=1')).json();
   if(!profile?.active||profile.role!=='student'||profile.must_change_password)continue;
   const memberships=await (await db.request('/rest/v1/class_students?'+eq('student_id',l.id)+'&select=class_id&limit=100')).json();
   const ids=memberships.map(x=>x.class_id).filter(x=>UUID.test(x));if(!ids.length)continue;
   const q='class_id=in.('+ids.join(',')+')&published=eq.true&end_at=gt.'+encodeURIComponent(new Date().toISOString())+'&select=id,title,description,start_at,end_at,subjects(title)&order=start_at.asc&limit=100';
   const exams=await (await db.request('/rest/v1/exams?'+q)).json();
   result[st.id]=exams.map(e=>({id:e.id,title:String(e.title||'امتحان').slice(0,180),description:String(e.description||'').slice(0,500),subject:e.subjects?.title||'',start:Math.floor(Date.parse(e.start_at)/1000),end:Math.floor(Date.parse(e.end_at)/1000)})).filter(e=>UUID.test(e.id)&&Number.isFinite(e.start)&&Number.isFinite(e.end)&&e.end>m.now());
  }catch{ /* no stale or unverified exam data is used */ }
 }
 return result;
}
export async function handleUnified({s,chat,from,st,cb,text,send,save,key,token}){
 const action=cb?.data||'',student=!!st,hasStudentAccount=['system','kh2'].some(a=>linked(s,chat,a)?.role==='student'),staff=!st&&['system','kh2'].some(a=>{const l=linked(s,chat,a);return l&&l.role!=='student'}),mk=connectedMenu(s,chat,st);
 const recognized=action.startsWith('u:')||['اتصال حساب مدرسه','/link','برنامه درسی','امتحانات','نمرات و کارنامه','غیبت و تأخیر','اعتراض‌ها','کلاس زبان','خلاصه و گزارش','تنظیمات یادآوری','پنل کارکنان','کلاس‌های من','مدیریت امتحانات','مدیریت مدرسه'].includes(text)||(!cb&&s.bale_pending[chat]?.stage==='reason');
 if(!recognized)return false;
 if(cb)try{await baleCall(token,'answerCallbackQuery',{callback_query_id:String(cb.id)})}catch{}
 const current=localDay(s.settings.timezone);
 const account=app=>grant(s,chat,app,key,true);
 const requireStudent=()=>{if(!student)throw Error('ابتدا در پنل زنگ‌ها به عنوان دانش‌آموز ثبت‌نام کنید.')};
 const showLink=async()=>{const code=await createChallenge(s,chat,from);await save();await send('🔐 کد اتصال یک‌بارمصرف (۱۰ دقیقه):\n'+code+'\nدر حساب خود در یکی از سایت‌ها وارد شوید و گزینه «اتصال بازوی بله» را انتخاب کنید. کد را فقط در سایت وارد کنید؛ رمز عبور را برای بازو نفرستید.\n'+modules.system+'\n'+modules.kh2+'\nپس از اتصال، برای اطلاعات حساس تا ۱۵ دقیقه از نشست همان حساب استفاده می‌شود.',inline([['قطع اتصال آموزشی','u:unlink:system'],['قطع اتصال اجرایی','u:unlink:kh2']]))};
 try{
 if(text==='اتصال حساب مدرسه'||text==='/link'){await showLink();return true}
 if(action==='u:unlink:system'||action==='u:unlink:kh2'){const app=action.split(':')[2];if(s.bale_links[chat])delete s.bale_links[chat][app];delete s.bale_pending[chat];delete s.bale_challenges[chat];if(st&&app==='system')delete s.bale_exam_cache[st.id];await save();await send('اتصال '+moduleNames[app]+' لغو شد.',connectedMenu(s,chat,st));return true}
 if(!student&&!hasStudentAccount&&!staff){await send('ابتدا ثبت‌نام یا اتصال حساب مدرسه را انجام دهید.');return true}
 if(text==='برنامه درسی'){requireStudent();await send('📅 برنامه درسی را انتخاب کنید.',inline([['امروز','u:plan:0'],['فردا','u:plan:1'],['هفته جاری','u:plan:week'],['هفته آینده','u:plan:next']]));return true}
 if(/^u:plan:(0|1|week|next)$/.test(action)){requireStudent();const a=action.split(':')[2];if(a==='0'||a==='1')await send(m.studentScheduleText(s,st,plusDay(current,Number(a))),mk);else{const first=plusDay(current,-weekday(current)+(a==='next'?7:0));await send(Array.from({length:7},(_,i)=>m.studentScheduleText(s,st,plusDay(first,i))).join('\n\n'),mk)}return true}
 if(text==='کلاس زبان'){requireStudent();const sessions=[];for(let i=0;i<30&&sessions.length<8;i++){const day=plusDay(current,i);for(const c of m.studentPlan(s,st,day).language)sessions.push(c.title+' · '+fmtDate(day)+'\n'+c.start_time+' تا '+c.end_time)}await send(sessions.length?'🌐 جلسات پیش‌روی کلاس زبان\n'+sessions.slice(0,8).join('\n\n'):'جلسه فعال کلاس زبان در ۳۰ روز آینده ثبت نشده است.',mk);return true}
 if(text==='خلاصه و گزارش'){requireStudent();await send('نوع گزارش را انتخاب کنید.',inline([['خلاصه فردا','u:summary:daily'],['گزارش هفته جاری','u:summary:weekly']]));return true}
 if(/^u:summary:(daily|weekly)$/.test(action)){requireStudent();const first=plusDay(current,-weekday(current)),all=s.homework.filter(p=>p.class_id===st.class_id&&p.status==='scheduled'&&m.publicationDue(s,p)<=m.now()),weekly=all.filter(p=>p.day>=first&&p.day<=current),done=weekly.filter(p=>s.bale_done[st.id+':'+p.id]).length,groups=m.unfinishedSubjects(s,st),count=groups.reduce((n,g)=>n+g.count,0);await send(action.endsWith('daily')?'🌙 خلاصه فردا\n'+m.studentScheduleText(s,st,plusDay(current,1))+'\nتکالیف باقی‌مانده: '+count+'\nامتحانات پیش‌رو: '+m.upcomingExams(s,st).length:'📊 گزارش هفته جاری\nکل تکالیف: '+weekly.length+'\nانجام‌شده: '+done+'\nباقی‌مانده هفته: '+(weekly.length-done)+'\nکل تکالیف باقی‌مانده: '+count,mk);return true}
 const prefs={homework:'تکالیف',language:'کلاس زبان',exam:'امتحانات',daily:'خلاصه روزانه',weekly:'گزارش هفتگی'};
 if(text==='تنظیمات یادآوری'||/^u:pref:(homework|language|exam|daily|weekly)$/.test(action)){requireStudent();let values=m.reminderPrefs(s,st);if(action){const k=action.split(':')[2];s.bale_reminder_prefs[st.id]={...values,[k]:!values[k]};await save();values=m.reminderPrefs(s,st)}await send('🔔 تنظیمات یادآوری\nبا انتخاب هر گزینه وضعیت آن تغییر می‌کند.',inline(Object.entries(prefs).map(([k,v])=>[(values[k]?'✅ ':'⬜ ')+v,'u:pref:'+k])));return true}
 if(text==='امتحانات'&&!staff){if(!student&&!hasStudentAccount)throw Error('حساب دانش‌آموز را متصل کنید.');const g=await account('system');const exams=await rows(g.token,'exams','published=eq.true&end_at=gt.'+encodeURIComponent(new Date().toISOString())+'&select=id,title,description,start_at,end_at,subjects(title)&order=start_at.asc&limit=40');await send(exams.length?'📝 امتحانات پیش‌رو\n'+exams.map(e=>e.title+' · '+subj(e)+'\n'+faTime(e.start_at)+'\n'+String(e.description||'').slice(0,500)).join('\n\n'):'امتحان منتشرشده‌ای در پیش نیست.',mk);return true}
 if(text==='نمرات و کارنامه'){await send('منبع نمرات را انتخاب کنید.',inline([['نمرات و کارنامه آموزشی','u:grades:system'],['نمرات سامانه اجرایی','u:grades:kh2']]));return true}
 if(action==='u:grades:system'){const g=await account('system'),{data}=await scoreRows(g);await send(reportText(data),mk);return true}
 if(action==='u:grades:kh2'){const g=await account('kh2'),data=await rpc(g.token,'kh2_student_coursework');const a=(data?.entries||[]).filter(x=>x.score!=null);await send(a.length?'📊 نمرات دفتر دیجیتال (سامانه اجرایی)\n'+a.slice(0,100).map(x=>fmtDate(x.date_on)+' · '+x.subject+' : '+n(x.score)).join('\n'):'نمره‌ای در دفتر دیجیتال شما ثبت نشده است.',mk);return true}
 if(text==='غیبت و تأخیر'){await send('منبع سوابق را انتخاب کنید.',inline([['حضور و غیاب آموزشی','u:att:system'],['تأخیرهای سامانه اجرایی','u:att:kh2']]));return true}
 if(action==='u:att:system'){const g=await account('system'),data=await rows(g.token,'attendance_records',eq('student_id',g.id)+'&select=attendance_date,status,delay_minutes,subjects(title)&order=attendance_date.desc&limit=60');const a=data.filter(x=>x.status!=='present');await send(a.length?'🕒 آخرین غیبت‌ها و تأخیرها\n'+a.map(x=>fmtDate(x.attendance_date)+' · '+subj(x)+' · '+statusFa(x.status)+(x.delay_minutes?' ('+n(x.delay_minutes)+' دقیقه)':'')).join('\n'):'مورد غیبت یا تأخیر در آخرین ۶۰ سابقه ثبت نشده است.',mk);return true}
 if(action==='u:att:kh2'){const g=await account('kh2'),a=(g.overview.delays||[]).filter(x=>x.student_id===g.id),course=await rpc(g.token,'kh2_student_coursework'),b=(course?.entries||[]).filter(x=>x.attendance&&x.attendance!=='present');await send('🕒 تأخیرهای درب مدرسه\n'+(a.length?a.slice(0,40).map(x=>fmtDate(x.date_on)+' · '+statusFa(x.status)+(x.excused?' · موجه':'')).join('\n'):'تأخیری ثبت نشده است.')+'\n\nحضور و غیاب دفتر دیجیتال\n'+(b.length?b.slice(0,40).map(x=>fmtDate(x.date_on)+' · '+x.subject+' · '+statusFa(x.attendance)).join('\n'):'مورد غیبت یا تأخیر ثبت نشده است.'),mk);return true}
 if(text==='اعتراض‌ها'){await send('نوع درخواست را انتخاب کنید.',inline([['اعتراض جدید به نمره','u:obj:new:system'],['اعتراض جدید به تأخیر','u:obj:new:kh2'],['پیگیری اعتراض نمره','u:obj:list:system'],['پیگیری اعتراض تأخیر','u:obj:list:kh2']]));return true}
 if(action==='u:obj:list:system'){const g=await account('system'),a=await rows(g.token,'objections',eq('student_id',g.id)+'&select=component,reason,status,teacher_response,created_at&order=created_at.desc&limit=40');await send(a.length?a.map(x=>fmtDate(x.created_at)+' · '+statusFa(x.status)+'\n'+x.reason+(x.teacher_response?'\nپاسخ: '+x.teacher_response:'')).join('\n\n'):'اعتراضی ثبت نشده است.',mk);return true}
 if(action==='u:obj:list:kh2'){const g=await account('kh2'),a=(g.overview.appeals||[]).filter(x=>x.student_id===g.id);await send(a.length?a.slice(0,40).map(x=>fmtDate(x.date_on)+' · '+statusFa(x.status)+'\n'+x.reason+(x.response?'\nپاسخ: '+x.response:'')).join('\n\n'):'اعتراضی ثبت نشده است.',mk);return true}
 if(action==='u:obj:new:system'){const g=await account('system'),{data,settings}=await scoreRows(g);if(!settings.objections_open)throw Error('ثبت اعتراض نمره بسته است.');const a=data.slice(0,15);await send(a.length?'نمره مورد اعتراض را انتخاب کنید (۱۵ مورد اخیر).':'نمره‌ای برای اعتراض وجود ندارد.',a.length?inline(a.map(x=>[Array.from(subj(x)+' · '+x.period).slice(0,60).join(''),'u:os:'+x.id])):mk);return true}
 if(action==='u:obj:new:kh2'){const g=await account('kh2'),a=(g.overview.delays||[]).filter(x=>x.student_id===g.id&&x.status==='active'&&!x.cancelled_at).slice(0,15);await send(a.length?'تاریخ تأخیر را انتخاب کنید (۱۵ مورد اخیر).':'تأخیر قابل اعتراض وجود ندارد.',a.length?inline(a.map(x=>[fmtDate(x.date_on),'u:od:'+x.id])):mk);return true}
 const scoreSelect=action.match(/^u:os:([0-9a-f-]{36})$/i);
 if(scoreSelect){const g=await account('system'),{data,settings}=await scoreRows(g);if(!settings.objections_open||!data.some(x=>x.id===scoreSelect[1]))throw Error('این نمره قابل اعتراض نیست.');await send('بخش نمره را انتخاب کنید.',inline([['تکوینی','u:oc:'+scoreSelect[1]+':c'],['پایانی','u:oc:'+scoreSelect[1]+':f']]));return true}
 const comp=action.match(/^u:oc:([0-9a-f-]{36}):([cf])$/i),delay=action.match(/^u:od:([0-9a-f-]{36})$/i);
 if(comp||delay){const app=comp?'system':'kh2',g=await account(app),id=safeId((comp||delay)[1]);if(comp){const {data,settings}=await scoreRows(g);if(!settings.objections_open||!data.some(x=>x.id===id))throw Error('این نمره قابل اعتراض نیست.')}else if(!(g.overview.delays||[]).some(x=>x.id===id&&x.student_id===g.id&&x.status==='active'&&!x.cancelled_at))throw Error('این تأخیر قابل اعتراض نیست.');s.bale_pending[chat]={app,id,component:comp?(comp[2]==='c'?'continuous':'final'):null,stage:'reason',expires:m.now()+300};await save();await send('دلیل اعتراض را در یک پیام ۵ تا ۸۰۰ نویسه‌ای بفرستید.',inline([['لغو','u:cancel']]));return true}
 if(action==='u:cancel'){delete s.bale_pending[chat];await save();await send('درخواست لغو شد.',mk);return true}
 if(!cb&&s.bale_pending[chat]?.stage==='reason'){const p=s.bale_pending[chat];if(p.expires<=m.now()){delete s.bale_pending[chat];await save();throw Error('مهلت ثبت اعتراض پایان یافته است. دوباره اعتراض جدید را انتخاب کنید.')}const reason=m.str(text,800,true);if(reason.length<5)throw Error('دلیل اعتراض باید حداقل ۵ نویسه باشد.');p.reason=reason;p.stage='confirm';await save();await send('دلیل اعتراض:\n'+reason+'\nثبت نهایی شود؟',inline([['تأیید ثبت','u:confirm'],['لغو','u:cancel']]));return true}
 if(action==='u:confirm'){const p=s.bale_pending[chat];if(!p||p.stage!=='confirm'||p.expires<=m.now())throw Error('درخواست منقضی شده است.');const g=await account(p.app);
  if(p.app==='system'){const {data,settings}=await scoreRows(g);if(!settings.objections_open||!data.some(x=>x.id===p.id))throw Error('این نمره قابل اعتراض نیست.');const existing=await rows(g.token,'objections',eq('student_id',g.id)+'&'+eq('score_id',p.id)+'&'+eq('component',p.component)+'&select=id,status&limit=1');if(existing.length)throw Error('برای این بخش نمره قبلاً اعتراض ثبت شده است.');await userRequest(g.token,'/rest/v1/objections',{method:'POST',data:{score_id:p.id,student_id:g.id,component:p.component,reason:p.reason}})}
  else{if(!(g.overview.delays||[]).some(x=>x.id===p.id&&x.student_id===g.id&&x.status==='active'&&!x.cancelled_at))throw Error('این تأخیر قابل اعتراض نیست.');await rpc(g.token,'kh2_act',{p_action:'send_appeal',p_data:{delay_id:p.id,reason:p.reason}})}
  delete s.bale_pending[chat];await save();await send('✅ اعتراض در سامانه مربوط ثبت شد. از بخش پیگیری اعتراض‌ها نتیجه را ببینید.',mk);return true}
 if(staff&&['پنل کارکنان','کلاس‌های من','مدیریت امتحانات','مدیریت مدرسه'].includes(text)){
  const a=[];for(const app of ['system','kh2'])if(linked(s,chat,app))try{a.push({app,...await grant(s,chat,app,key)})}catch{}
  if(!a.length)throw Error('برای مشاهده پنل کارکنان، اتصال حساب را در سایت دوباره تأیید کنید.');
  if(text==='کلاس‌های من'){const data=[];for(const g of a){if(g.app==='system'&&g.role==='teacher'){const x=await rows(g.token,'teacher_assignments',eq('teacher_id',g.id)+'&select=classes(title),subjects(title)&limit=100');data.push(...x.map(r=>r.classes?.title+' · '+r.subjects?.title))}if(g.app==='kh2'&&['teacher','deputy'].includes(g.role)){const x=await rpc(g.token,'kh2_staff_directory');const r=Array.isArray(x)?x:x?.assignments||[];for(const y of r.filter(y=>y.staff_id===g.id&&!y.archived_at))data.push(String(y.class_name||'')+' · '+String(y.subject||''))}}await send(data.length?'کلاس‌ها و درس‌های تخصیص‌یافته\n'+data.join('\n'):'تخصیص قابل مشاهده‌ای یافت نشد؛ دفتر دیجیتال را در سایت بررسی کنید.',staffMenu);return true}
  if(text==='مدیریت امتحانات'){if(!a.some(g=>g.app==='system'&&['manager','teacher'].includes(g.role)))throw Error('برای مدیریت امتحانات، حساب مجاز سامانه آموزشی لازم است.');const g=a.find(g=>g.app==='system'&&['manager','teacher'].includes(g.role));const data=await rows(g.token,'exams',(g.role==='teacher'?eq('teacher_id',g.id)+'&':'')+'end_at=gt.'+encodeURIComponent(new Date().toISOString())+'&select=title,start_at,published,classes(title),subjects(title)&order=start_at.asc&limit=30');await send('📝 امتحانات پیش‌رو در محدوده مجاز شما\n'+(data.length?data.map(x=>x.title+' · '+(x.classes?.title||'')+' · '+faTime(x.start_at)+' · '+(x.published?'منتشرشده':'پیش‌نویس')).join('\n'):'آزمون پیش‌رویی ثبت نشده است.')+'\n\nثبت، ویرایش و بانک سؤال در پنل آموزشی:\n'+modules.system,staffMenu);return true}
  if(text==='مدیریت مدرسه'){if(!a.some(g=>['manager','admin','deputy'].includes(g.role)))throw Error('این بخش فقط برای مدیر یا معاون مجاز است.');const info=[];for(const g of a.filter(g=>['manager','admin','deputy'].includes(g.role))){let extra='';if(g.app==='system'&&g.role==='manager'){const [students,classes,objections]=await Promise.all([rows(g.token,'profiles','role=eq.student&active=eq.true&select=id&limit=1000'),rows(g.token,'classes','select=id&limit=1000'),rows(g.token,'objections','status=eq.pending&select=id&limit=1000')]);extra='\nدانش‌آموز فعال: '+students.length+'\nکلاس: '+classes.length+'\nاعتراض در انتظار: '+objections.length+' (حداکثر ۱۰۰۰ رکورد در هر شمارش)'}else if(g.app==='kh2'&&g.role==='admin'){extra='\nدانش‌آموز: '+(g.overview.students||[]).length+'\nاعتراض در انتظار: '+(g.overview.appeals||[]).filter(x=>x.status==='pending').length}info.push(moduleNames[g.app]+' · '+names[g.role]+extra+'\n'+modules[g.app])}await send('🏫 پنل مدیریت و معاونت\n'+info.join('\n\n')+'\nثبت و تغییر اطلاعات در سایت و با مجوزهای همان نقش انجام می‌شود.',staffMenu);return true}
  await send('👨‍🏫 پنل کارکنان\n'+a.map(g=>moduleNames[g.app]+': '+g.name+' · '+names[g.role]+'\n'+modules[g.app]).join('\n\n'),staffMenu);return true
 }
 if(action.startsWith('u:')){await send('این گزینه دیگر در دسترس نیست.',mk);return true}
 return false;
 }catch(e){await send(e?.message||'درخواست انجام نشد.',mk);return true}
}
