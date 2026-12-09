import {scopedDocument} from '../dom.js';
const document=scopedDocument('bells');
import {esc,fmtDay,table,btn} from './ui.js';
export function addCalendarDays(day,n){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
export function dayIndex(day){return (new Date(day+'T12:00:00Z').getUTCDay()+1)%7}
export function displayedWeekDay(today,weekday,currentShift,selectedShift){return addCalendarDays(today,Number(weekday)-dayIndex(today)+(selectedShift!==currentShift?7:0))}
export function languageForDate(classes,day){return classes.filter(c=>c.active&&c.start_date<=day&&day<=c.end_date&&c.weekdays.includes(dayIndex(day))).sort((a,b)=>a.start_time.localeCompare(b.start_time)||a.end_time.localeCompare(b.end_time)||a.id-b.id)}
const faTime=v=>String(v||'').replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
export function languagePanel(classes,day){const rows=languageForDate(classes,day);return '<section class="card"><div class="card-head"><div><h2>کلاس زبان</h2><p>'+esc(fmtDay(day))+' · مستقل از نوبت صبح و بعدازظهر مدرسه</p></div>'+btn('مدیریت کلاس زبان','languageSchedule','small')+'</div>'+table(['عنوان کلاس','شروع','پایان','وضعیت','عملیات'],rows.map(c=>[esc(c.title)+(c.note?'<br><small>'+esc(c.note)+'</small>':''),faTime(c.start_time),faTime(c.end_time),'<span class="tag good">برنامه‌ریزی شده</span>',btn('ثبت تکلیف','languageHomework','small primary','data-id="'+Number(c.id)+'" data-day="'+esc(day)+'"')]),'در این تاریخ کلاس زبان فعال ثبت نشده است.')+'</section>'}

function localDateTime(date,tz){const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));return {day:p.year+'-'+p.month+'-'+p.day,time:p.hour+':'+p.minute}}
export function languageHomeworkDraft(classes,id,day,tz,now=new Date()){
 const c=languageForDate(classes,day).find(x=>x.id===Number(id));
 if(!c)throw Error('این کلاس زبان در تاریخ انتخاب‌شده برگزار نمی‌شود.');
 const soon=localDateTime(new Date(now.getTime()+5*60000),tz);
 const send=day>soon.day?{day,time:c.end_time}:soon;
 return {languageSession:true,day,send_day:send.day,send_time:send.time,status:'scheduled',subject:c.title,title:('تکالیف '+c.title).slice(0,180),bell_id:null,bell_number:null};
}
export function openLanguageHomework(classes,button,ctx){return ctx.go('homework',languageHomeworkDraft(classes,button.dataset.id,button.dataset.day,ctx.me.timezone))}
