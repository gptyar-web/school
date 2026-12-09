import {validDay,validTime,validZone,weekday,persianDay,unix,localDay,plusDay} from './time.js';
export const now=()=>Math.floor(Date.now()/1000);
export const defaults={school_name:'مدرسه من',timezone:'Asia/Tehran',holidays:[5,6],rotation_anchor_date:'2026-12-05',rotation_anchor_shift:'morning',shift_windows:{morning:{start:'07:15',end:'12:15'},afternoon:{start:'12:15',end:'17:15'}},bell_template:'🔔 اطلاعیه {bell_title}\nدانش‌آموزان عزیز کلاس {class_name}، زنگ {bell_number} آغاز شد.\n🏫 {school_name}\n📅 {date}\n⏰ {start_time}',homework_template:'📚 تکالیف زنگ {bell_number}\n🏫 {school_name}\n📅 {date}\nکلاس: {class_name}\n📘 {subject} | {teacher}\n{title}\n{body}\n⏰ مهلت: {deadline}',retry_count:0,retry_delay:120,grace_minutes:60,file_method:'sendFile',notifications:true};
export const fail=m=>{throw new Error(m)};
export function str(v,max=300,required=false){if(v==null)v='';if(typeof v!=='string'||v.length>max||(required&&!v.trim()))fail('مقدار متنی نامعتبر است.');return v.trim()}
export function int(v,min=1,max=2147483647){if(typeof v==='string'&&/^\d+$/.test(v))v=Number(v);if(!Number.isSafeInteger(v)||v<min||v>max)fail('عدد نامعتبر است.');return v}
export const flag=v=>v===true||v===1;
export function day(v){if(!validDay(v))fail('تاریخ نامعتبر است.');return v}
export function time(v){if(!validTime(v))fail('ساعت نامعتبر است.');return v}
export function choice(v,opts){if(!opts.includes(v))fail('گزینه نامعتبر است.');return v}
export const methods=['sendFile','sendDocument'];
export function chatId(v){v=str(v,100,true).replace(/^@/,'');if(!/^(?:-?\d{1,24}|[a-zA-Z][a-zA-Z0-9_]{2,63})$/.test(v))fail('شناسه مقصد نامعتبر است.');return v}
export function getRec(a,id){const r=a.find(x=>x.id===int(id));if(!r)fail('رکورد یافت نشد.');return r}
export function destIds(s,a=[]){if(!Array.isArray(a)||a.length>100)fail('فهرست مقصد نامعتبر است.');return [...new Set(a.map(x=>getRec(s.destinations,x).id))]}
export function opts(v={}){const o={};for(const k of ['disable_notification','pin'])if(flag(v[k]))o[k]=1;for(const k of ['reply_to_message_id','viewCountForDelete'])if(v[k]!=null&&v[k]!=='')o[k]=int(v[k]);return o}
export const next=s=>++s.seq;
export function normalize(s){s.settings={...defaults,...s.settings};s.weekly_shifts??={morning:s.weekly||{},afternoon:{}};s.weekly_shifts.morning??={};s.weekly_shifts.afternoon??={};s.closures??=[];s.weekly??={};s.language_classes??=[];s.classes??=[];s.students??=[];s.bale_chats??={};s.bale_done??={};s.bale_updates??=[];s.bale_links??={};s.bale_challenges??={};s.bale_pending??={};s.bale_exam_cache??={};s.bale_reminder_prefs??={};s.settings.provider??='eitaa';return s}
export function rotationShift(s,d){const anchor=validDay(s.settings.rotation_anchor_date)?s.settings.rotation_anchor_date:'2026-12-05',base=plusDay(anchor,-weekday(anchor)),target=plusDay(d,-weekday(d)),weeks=Math.floor((Date.parse(target+'T00:00:00Z')-Date.parse(base+'T00:00:00Z'))/604800000),first=choice(s.settings.rotation_anchor_shift||'morning',['morning','afternoon']);return ((weeks%2)+2)%2===0?first:(first==='morning'?'afternoon':'morning')}
export function planned(s,d){const shift=rotationShift(s,d);if(s.daily[d])return {source:'daily',shift,holiday:flag(s.daily[d].holiday),note:s.daily[d].note||'',bells:flag(s.daily[d].holiday)?[]:s.daily[d].bells||[]};const h=(s.settings.holidays||[]).includes(weekday(d));return {source:'weekly',shift,holiday:h,note:'',bells:h?[]:(s.weekly_shifts?.[shift]?.[weekday(d)]||s.weekly?.[weekday(d)]||[])}}
export function effective(s,d){const c=(s.closures||[]).find(x=>x.active&&x.day===d);if(c){const p=planned(s,d);const partial=s.settings.provider==='bale'&&c.audience==='class'&&c.class_id;return {source:'closure',shift:p.shift,holiday:partial?p.holiday:true,note:c.note||c.title||'تعطیلی مدرسه',bells:partial?p.bells.filter(b=>b.class_id!==c.class_id):[],closure:c,planned_subjects:p.bells.filter(b=>b.active&&b.kind==='lesson'&&(!partial||b.class_id===c.class_id)).map(b=>b.title)}}return planned(s,d)}
export function classRef(s,v){if(!v)return null;return getRec(s.classes,v)}
export const baleMode=s=>s.settings.provider==='bale';
export const classStudents=(s,id)=>s.students.filter(x=>x.active&&x.class_id===id&&s.classes.some(c=>c.id===id&&c.active)&&s.bale_chats[x.chat_id]?.bot_id===s.settings.bale_bot_id);
export function saveSchedule(s,type,key,v,shift='morning'){const old=type==='weekly'?(s.weekly_shifts?.[shift]?.[int(key,0,6)]||s.weekly?.[int(key,0,6)]||[]):(s.daily[day(key)]?.bells||[]);if(!Array.isArray(v.bells)||v.bells.length>40)fail('حداکثر ۴۰ زنگ.');const used=new Set();const bells=v.bells.map((b,i)=>{const st=str(b.start_time,5),et=str(b.end_time,5),send=str(b.send_time||'',5),ds=destIds(s,b.destinations),cl=classRef(s,b.class_id);if(Boolean(st)!==Boolean(et))fail('برای هر زنگ، ساعت شروع و پایان را با هم وارد کنید.');if(st){time(st);time(et);if(st>=et)fail('پایان زنگ باید بعد از شروع باشد.')}if(send)time(send);if(flag(b.auto_send)&&(!st||!et||!send||!(baleMode(s)?cl?.active:ds.some(id=>s.destinations.some(d=>d.id===id&&d.active)))))fail('برای ارسال خودکار، ساعت شروع، پایان، ساعت اطلاعیه و کلاس یا مقصد فعال لازم است.');const id=b.id?getRec(old,b.id).id:next(s);if(used.has(id))fail('شناسه تکراری است.');used.add(id);return {id,bell_number:i+1,position:i,title:str(b.title,120,true),class_id:cl?.id||null,class_name:cl?.name||str(b.class_name,120),kind:choice(b.kind,['lesson','break']),start_time:st,end_time:et,send_time:send,active:flag(b.active),auto_send:flag(b.auto_send),template:str(b.template,12000),destinations:ds}});const active=bells.filter(x=>x.active&&x.start_time&&x.end_time).sort((a,b)=>a.start_time.localeCompare(b.start_time));if(active.some((x,i)=>active.slice(0,i).some(y=>x.start_time<y.end_time&&(!x.class_id||!y.class_id||x.class_id===y.class_id))))fail('هم‌پوشانی ساعت زنگ‌ها.');if(type==='weekly'){s.weekly_shifts??={morning:{},afternoon:{}};s.weekly_shifts[choice(shift,['morning','afternoon'])][key]=bells;}else s.daily[key]={holiday:flag(v.holiday),note:str(v.note,500),bells}}
export function saveClosure(s,v,id=null){const d=day(v.day),send=time(v.send_time||'07:00'),destinations=destIds(s,v.destinations),cl=classRef(s,v.class_id),audience=v.audience==='all'?'all':cl?'class':null;if(!(baleMode(s)?audience==='all'||cl?.active:destinations.some(x=>s.destinations.some(y=>y.id===x&&y.active))))fail('برای یادآوری تعطیلی، کلاس یا مخاطب فعال انتخاب کنید.');if(s.closures.some(x=>x.day===d&&x.id!==id&&x.active))fail('برای این تاریخ تعطیلی فعال دیگری ثبت شده است.');const old=id?getRec(s.closures,id):null;const c={id:id||next(s),day:d,title:str(v.title||'تعطیلی مدرسه',150,true),note:str(v.note,1000),send_time:send,destinations,class_id:cl?.id||null,audience,active:flag(v.active??true),created_at:old?.created_at||now()};s.closures=s.closures.filter(x=>x.id!==id);s.closures.push(c);return c}
export function render(t,vars){return t.replace(/\{([a-z_]+)\}/g,(m,k)=>Object.hasOwn(vars,k)?String(vars[k]??''):m)}
const context=(s,d,b,extra={})=>({school_name:s.settings.school_name,date:persianDay(d),bell_number:b?.bell_number||'',bell_title:b?.title||'',start_time:b?.start_time||'',end_time:b?.end_time||'',class_name:b?.class_name||'',...extra});
export function publicationBody(s,kind,p){const b=effective(s,p.day).bells.find(x=>x.id===p.bell_id);return render(kind==='homework'?s.settings.homework_template:p.body,context(s,p.day,b,{class_name:s.classes?.find(c=>c.id===p.class_id)?.name||p.class_name||b?.class_name||'',bell_number:b?.bell_number||p.bell_number||'',...(p.school_name?{school_name:p.school_name}:{}),title:p.title,body:p.body,subject:p.subject||'',teacher:p.teacher||'',deadline:p.deadline||''}))}
export function pubFields(s,kind,v){const d=day(v.day),sd=day(v.send_day||d),st=time(v.send_time),bid=v.bell_id?int(v.bell_id):null,b=effective(s,d).bells.find(x=>x.id===bid);if(bid&&!b)fail('زنگ در برنامه این تاریخ وجود ندارد.');const status=choice(v.status,['draft','scheduled','cancelled']),destinations=destIds(s,v.destinations),cl=classRef(s,v.class_id);if(baleMode(s)&&!cl?.active)fail('کلاس فعال انتخاب کنید.');if(baleMode(s)&&b?.class_id&&b.class_id!==cl?.id)fail('زنگ به کلاس دیگری تعلق دارد.');if(status==='scheduled'&&!baleMode(s)&&!destinations.some(id=>s.destinations.find(x=>x.id===id)?.active))fail('مقصد فعال انتخاب کنید.');unix(sd,st,s.settings.timezone);const f={title:str(v.title,180,true),body:str(v.body,12000,true),class_id:cl?.id||null,class_name:cl?.name||str(v.class_name,120),bell_id:bid,bell_number:b?.bell_number||(v.bell_number?int(v.bell_number,1,100):null),day:d,send_day:sd,send_time:st,status,options:opts(v.options),destinations};if(kind==='homework')Object.assign(f,{subject:str(v.subject,120,true),teacher:str(v.teacher,120),deadline:str(v.deadline,150)});else f.school_name=str(v.school_name,150);return f}
export function makeJob(s,key,kind,id,d,num,dest,title,body,attachment,options,due,method=null){return {unique_key:key,source_kind:kind,source_id:id,day:d,bell_number:num,destination_id:dest.id,due_at:due,data:{chat_id:dest.chat_id,destination_name:dest.name,title,body,attachment_id:attachment,options,method,token_revision:s.settings.token_revision||null}}}
export function desired(s,epoch=now()){if(baleMode(s))return baleDesired(s,epoch);const out=[],z=s.settings.timezone,today=localDay(z,epoch*1000),ds=ids=>s.destinations.filter(x=>x.active&&ids.includes(x.id));for(let i=-1;i<8;i++){const d=plusDay(today,i);for(const b of effective(s,d).bells.filter(x=>x.active&&x.auto_send&&x.send_time)){let due;try{due=unix(d,b.send_time,z)}catch{continue}if(due<epoch-s.settings.grace_minutes*60)continue;for(const dest of ds(b.destinations))out.push(makeJob(s,'bell:'+b.id+':'+d+':'+dest.id,'bell',b.id,d,b.bell_number,dest,b.title,render(b.template||s.settings.bell_template,context(s,d,b)),null,{},due))}}
for(const c of s.closures.filter(x=>x.active)){let due;try{due=unix(c.day,c.send_time||'07:00',z)}catch{continue}if(due<epoch-s.settings.grace_minutes*60)continue;const p=planned(s,c.day),subjects=p.bells.filter(b=>b.active&&b.kind==='lesson').map(b=>b.title),body='🏫 '+s.settings.school_name+'\n📢 یادآوری تعطیلی مدرسه\n📅 '+persianDay(c.day)+'\n'+c.title+(c.note?'\n'+c.note:'')+'\n📚 درس‌های برنامه این روز:\n'+(subjects.length?subjects.map((x,i)=>(i+1)+'. '+x).join('\n'):'برای این روز در برنامه هفتگی درسی ثبت نشده است.');for(const dest of ds(c.destinations))out.push(makeJob(s,'holiday:'+c.id+':'+dest.id,'holiday',c.id,c.day,null,dest,c.title,body,null,{},due))}
for(const k of ['homework','announcements'])for(const p of s[k].filter(x=>x.status==='scheduled')){let due;try{due=p.immediate_at||unix(p.send_day,p.send_time,z)}catch{continue}for(const dest of ds(p.destinations)){const base=k+':'+p.id+':'+dest.id+':';out.push(makeJob(s,base+'text',k,p.id,p.day,p.bell_number,dest,p.title,publicationBody(s,k,p),null,p.options,due));for(const fid of p.file_ids||[])if(s.files[fid])out.push(makeJob(s,base+'file:'+fid,k,p.id,p.day,p.bell_number,dest,p.title,'📎 '+p.title+'\n'+s.files[fid].original_name,fid,p.options,due))}}return out}
export function flat(j){const {data,...row}=j;const {token_revision,method,...safe}=data;return {...row,...safe}}
export const activeJob=(s,j)=>baleMode(s)?j.data.provider==='bale'&&j.data.token_revision===(s.settings.token_revision||null)&&desired(s).some(x=>x.unique_key===j.unique_key):!j.data.provider&&s.destinations.some(x=>x.id===j.destination_id&&x.active&&x.chat_id===j.data.chat_id)&&j.data.token_revision===(s.settings.token_revision||null)&&(j.source_kind==='test'||desired(s).some(x=>x.unique_key===j.unique_key));

export function publicationDue(s,p){return p.immediate_at||unix(p.send_day,p.send_time,s.settings.timezone)}
export function visibleHomework(s,student,p,epoch=now()){return !!(student?.active&&s.classes.some(c=>c.id===student.class_id&&c.active)&&p?.class_id===student.class_id&&p.status==='scheduled'&&publicationDue(s,p)<=epoch&&!s.bale_done[student.id+':'+p.id])}
export function baleDesired(s,epoch=now()){
 if(!s.settings.bale_ready)return [];
 const z=s.settings.timezone,today=localDay(z,epoch*1000),out=[],grace=s.settings.grace_minutes*60;
 const emit=(kind,src,d,num,students,title,body,files,due)=>{
  if(due<epoch-grace)return;
  for(const st of students){
   if(st.registered_at>due)continue;
   const dest={id:st.id,name:st.first_name+' '+st.last_name,chat_id:st.chat_id};
   const base='bale:'+kind+':'+src.id+':'+(kind==='bell'?d+':':'')+st.id+':';
   const push=(suffix,content,file=null)=>{const job=makeJob(s,base+suffix,kind,src.id,d,num,dest,title,content,file,{},due,file?'sendDocument':null);job.data.provider='bale';job.data.student_id=st.id;if(kind==='homework'&&!file)job.data.options={reply_markup:{inline_keyboard:[[{text:'انجام شده',callback_data:'done:'+src.id}]]}};out.push(job)};
   if(kind==='homework'&&s.bale_done[st.id+':'+src.id])continue;
   const chunks=splitText(body);for(let i=0;i<chunks.length;i++)push(i===0?'text':'text:'+i,chunks[i]);for(const id of files||[])if(s.files[id])push('file:'+id,'📎 '+title,id);
  }
 };
 for(let i=-1;i<8;i++){const d=plusDay(today,i);for(const b of effective(s,d).bells.filter(x=>x.active&&x.auto_send&&x.send_time&&x.class_id)){const due=unix(d,b.send_time,z);emit('bell',b,d,b.bell_number,classStudents(s,b.class_id),b.title,render(b.template||s.settings.bell_template,context(s,d,b,{class_name:s.classes.find(c=>c.id===b.class_id)?.name||''})),[],due)}}
 for(const c of s.closures.filter(x=>x.active&&(x.audience==='all'||x.class_id))){const due=unix(c.day,c.send_time,z);const cs=c.audience==='all'?s.classes.filter(x=>x.active):s.classes.filter(x=>x.id===c.class_id&&x.active);for(const cl of cs){const titles=planned(s,c.day).bells.filter(b=>b.active&&b.kind==='lesson'&&(!b.class_id||b.class_id===cl.id)).map(b=>b.title);emit('holiday',c,c.day,null,classStudents(s,cl.id),c.title,'🏫 '+s.settings.school_name+'\n📢 '+c.title+'\n📅 '+persianDay(c.day)+(c.note?'\n'+c.note:'')+'\n📚 '+(titles.join('، ')||'درسی ثبت نشده است.'),[],due)}}
 for(const k of ['homework','announcements'])for(const p of s[k].filter(x=>x.status==='scheduled'&&x.class_id)){const due=publicationDue(s,p);emit(k,p,p.day,p.bell_number,classStudents(s,p.class_id),p.title,publicationBody(s,k,p),p.file_ids,due)}
 return out.concat(reminderJobs(s,epoch));
}

export function splitText(v){const a=Array.from(String(v));const out=[];for(let i=0;i<a.length;i+=3800)out.push(a.slice(i,i+3800).join(''));return out.length?out:['—']}

export function homeworkSubjectKey(p){return String(p.subject||'بدون نام درس').normalize('NFC').replace(/[يى]/g,'ی').replace(/ك/g,'ک').trim().replace(/\s+/g,' ').toLowerCase()||'بدون نام درس'}
export function unfinishedSubjects(s,st,epoch=now()){
 const groups=new Map();
 for(const p of s.homework){if(!visibleHomework(s,st,p,epoch))continue;const key=homeworkSubjectKey(p);let g=groups.get(key);if(!g){g={key,id:p.id,name:String(p.subject||'بدون نام درس').trim()||'بدون نام درس',count:0};groups.set(key,g)}g.count++;}
 return [...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,'fa')||a.id-b.id);
}
export function unfinishedSubjectHomework(s,st,anchor,epoch=now()){
 const ref=s.homework.find(p=>p.id===Number(anchor)&&p.class_id===st?.class_id);
 if(!ref)return null;
 const key=homeworkSubjectKey(ref);
 return {name:String(ref.subject||'بدون نام درس').trim()||'بدون نام درس',items:s.homework.filter(p=>homeworkSubjectKey(p)===key&&visibleHomework(s,st,p,epoch)).sort((a,b)=>b.day.localeCompare(a.day)||b.id-a.id)};
}

export function studentPlan(s,st,d){
 if(!st?.active||!s.classes.some(c=>c.id===st.class_id&&c.active))return {holiday:true,bells:[],language:[],shift:null,note:'کلاس فعال نیست.'};
 const p=planned(s,d),closure=s.closures.find(c=>c.active&&c.day===d&&(c.audience==='all'||c.class_id===st.class_id));
 const legacy=s.classes.filter(c=>c.active).length===1;
 return {holiday:!!(p.holiday||closure),note:closure?.title||p.note||'',shift:p.shift,bells:closure||p.holiday?[]:p.bells.filter(b=>b.active&&(b.class_id===st.class_id||(!b.class_id&&legacy))).sort((a,b)=>(a.start_time||'99').localeCompare(b.start_time||'99')||a.bell_number-b.bell_number),language:s.language_classes.filter(c=>c.active&&c.start_date<=d&&c.end_date>=d&&c.weekdays.includes(weekday(d))&&(c.class_id===st.class_id||(!c.class_id&&legacy))).sort((a,b)=>a.start_time.localeCompare(b.start_time))};
}
export function studentScheduleText(s,st,d){
 const p=studentPlan(s,st,d);
 return '📅 '+persianDay(d)+'\nنوبت: '+(p.shift==='morning'?'صبح':p.shift==='afternoon'?'بعدازظهر':'—')+'\n'+(p.holiday?'مدرسه تعطیل است.'+(p.note?' '+p.note:''):p.bells.length?p.bells.map(b=>(b.bell_number?'زنگ '+b.bell_number+' · ':'')+b.title+(b.start_time?' | '+b.start_time+(b.end_time?' تا '+b.end_time:''):'')).join('\n'):'برنامه مدرسه ثبت نشده است.')+'\n'+(p.language.length?p.language.map(c=>'🌐 '+c.title+' | '+c.start_time+' تا '+c.end_time).join('\n'):'');
}
export function upcomingExams(s,st,epoch=now()){
 if(!st?.active)return [];
 return (s.bale_exam_cache[st.id]||[]).filter(e=>e.end>epoch).sort((a,b)=>a.start-b.start);
}
export function examText(s,e){const date=new Date(e.start*1000),d=localDay(s.settings.timezone,date.getTime()),t=new Intl.DateTimeFormat('fa-IR',{timeZone:s.settings.timezone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(date);return '📝 '+e.title+(e.subject?' · '+e.subject:'')+'\n'+persianDay(d)+'، '+t+(e.description?'\n'+e.description:'')}
export function reminderPrefs(s,st){return {homework:true,language:true,exam:true,daily:true,weekly:true,...s.bale_reminder_prefs[st.id]}}
export function reminderJobs(s,epoch=now()){
 if(!s.bale_reminder_start||!s.settings.bale_ready)return [];
 const z=s.settings.timezone,today=localDay(z,epoch*1000),out=[],grace=s.settings.grace_minutes*60;
 const emit=(st,kind,ref,d,due,title,body,options={})=>{
  if(due<Math.max(epoch-grace,s.bale_reminder_start,st.registered_at||0)||due>epoch+2*86400)return;
  const dest={id:st.id,name:st.first_name+' '+st.last_name,chat_id:st.chat_id};
  const key='bale:reminder:'+kind+':'+ref+':'+st.id+':'+d;
  const j=makeJob(s,key,'reminder',st.id,d,null,dest,title,Array.from(body).slice(0,3800).join(''),null,options,due);
  j.data.provider='bale';j.data.student_id=st.id;j.data.reminder_kind=kind;out.push(j);
 };
 for(const cl of s.classes.filter(c=>c.active))for(const st of classStudents(s,cl.id)){
  const pref=reminderPrefs(s,st),all=s.homework.filter(p=>p.class_id===st.class_id&&p.status==='scheduled');
  const unfinished=s.homework.filter(p=>visibleHomework(s,st,p,epoch));
  const groups=unfinishedSubjects(s,st,epoch),groupText=groups.map(g=>g.name+': '+g.count).join('، ');
  const exams=upcomingExams(s,st,epoch);
  for(const d of [plusDay(today,-1),today,plusDay(today,1)]){
   if(pref.homework&&unfinished.length)emit(st,'homework','daily',d,unix(d,'18:00',z),'یادآوری تکالیف','📚 یادآوری تکالیف انجام‌نشده\n'+groupText+'\nبرای مشاهده و ثبت انجام، گزینه زیر را بزنید.',{reply_markup:{inline_keyboard:[[{text:'مشاهده تکالیف انجام‌نشده',callback_data:'hsubjects:0'}]]}});
   if(pref.daily)emit(st,'daily','daily',d,unix(d,'20:00',z),'خلاصه روزانه','🌙 خلاصه فردا\n'+studentScheduleText(s,st,plusDay(d,1))+'\n📚 تکالیف باقی‌مانده: '+unfinished.length+(groupText?' ('+groupText+')':'')+'\n📝 امتحانات نزدیک: '+exams.filter(e=>e.start<unix(plusDay(d,8),'00:00',z)).length);
   if(pref.weekly&&weekday(d)===5){const first=plusDay(d,-5),weekly=all.filter(p=>p.day>=first&&p.day<=d&&publicationDue(s,p)<=epoch),done=weekly.filter(p=>s.bale_done[st.id+':'+p.id]).length;emit(st,'weekly','weekly',d,unix(d,'19:00',z),'گزارش هفتگی','📊 گزارش هفتگی تکالیف\n'+persianDay(first)+' تا '+persianDay(d)+'\nکل تکالیف منتشرشده: '+weekly.length+'\nانجام‌شده: '+done+'\nباقی‌مانده هفته: '+(weekly.length-done)+'\nکل تکالیف انجام‌نشده: '+unfinished.length)}
   if(pref.language)for(const c of studentPlan(s,st,d).language)emit(st,'language',c.id,d,unix(d,c.start_time,z)-1800,'یادآوری کلاس زبان','🌐 '+c.title+'\nکلاس تا ۳۰ دقیقه دیگر شروع می‌شود.\n'+persianDay(d)+'\n'+c.start_time+' تا '+c.end_time);
  }
  if(pref.exam)for(const e of exams){const day=localDay(z,e.start*1000);for(const [n,secs] of [['24h',86400],['1h',3600]]){const due=e.start-secs;if(e.start>epoch)emit(st,'exam',e.id+':'+n+':'+e.start,day,due,'یادآوری امتحان','⏰ یادآوری امتحان '+(n==='24h'?'(یک روز مانده)':'(یک ساعت مانده)')+'\n'+examText(s,e))}}
 }
 return out;
}
