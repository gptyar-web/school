import {esc,fmtDay,table,btn} from './ui.js';
export function addCalendarDays(day,n){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
export function dayIndex(day){return (new Date(day+'T12:00:00Z').getUTCDay()+1)%7}
export function displayedWeekDay(today,weekday,currentShift,selectedShift){return addCalendarDays(today,Number(weekday)-dayIndex(today)+(selectedShift!==currentShift?7:0))}
export function languageForDate(classes,day){return classes.filter(c=>c.active&&c.start_date<=day&&day<=c.end_date&&c.weekdays.includes(dayIndex(day))).sort((a,b)=>a.start_time.localeCompare(b.start_time)||a.end_time.localeCompare(b.end_time)||a.id-b.id)}
const faTime=v=>String(v||'').replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
export function languagePanel(classes,day){const rows=languageForDate(classes,day);return '<section class="card"><div class="card-head"><div><h2>کلاس زبان</h2><p>'+esc(fmtDay(day))+' · مستقل از نوبت صبح و بعدازظهر مدرسه</p></div>'+btn('مدیریت کلاس زبان','languageSchedule','small')+'</div>'+table(['عنوان کلاس','شروع','پایان','وضعیت'],rows.map(c=>[esc(c.title)+(c.note?'<br><small>'+esc(c.note)+'</small>':''),faTime(c.start_time),faTime(c.end_time),'<span class="tag good">برنامه‌ریزی شده</span>']),'در این تاریخ کلاس زبان فعال ثبت نشده است.')+'</section>'}
