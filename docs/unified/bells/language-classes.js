import {scopedDocument} from '../dom.js';
const document=scopedDocument('bells');
import {api} from './api.js';
import {$,head,btn,icon,esc,table,modal,field,textarea,check,days,fa,formActions,wireClose,bindForm,values,chosen,closeModal,toast,onActions,confirmAction,fmtDay} from './ui.js';
const faTime=v=>String(v||'').replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
export async function languageClasses(root,ctx,openNew=false){
 const data=await api('/language-classes');
 root.innerHTML=head('برنامه کلاس زبان','ثبت بازه برگزاری، روزهای حضور و ساعت کلاس؛ نمایش خودکار در برنامه زنگ‌ها',btn(icon('plus',16)+' برنامه جدید','add','primary'))+'<div class="card"><div class="card-head"><div><h2>برنامه‌های ثبت‌شده</h2><p>'+fa(data.length)+' برنامه</p></div></div><div id="language-table"></div></div>';
 function rows(){const sorted=[...data].sort((a,b)=>a.start_date.localeCompare(b.start_date)||a.start_time.localeCompare(b.start_time));$('#language-table',root).innerHTML=table(['عنوان کلاس','بازه برگزاری','روزهای کلاس','ساعت','وضعیت','عملیات'],sorted.map(c=>[esc(c.title),fmtDay(c.start_date)+'<br><small>تا '+fmtDay(c.end_date)+'</small>',esc(c.weekdays.map(i=>days[i]).join('، ')),faTime(c.start_time)+' تا '+faTime(c.end_time),c.active?'<span class="tag good">فعال</span>':'<span class="tag">غیرفعال</span>','<div class="actions">'+btn('ویرایش','edit','small','data-id="'+c.id+'"')+btn('حذف','remove','small danger','data-id="'+c.id+'"')+'</div>']));}
 rows();
 async function edit(c={title:'کلاس زبان',start_date:ctx.me.today,end_date:ctx.me.today,weekdays:[],start_time:'',end_time:'',active:true,note:''}){
  const r=modal(c.id?'ویرایش برنامه کلاس زبان':'ثبت برنامه کلاس زبان','<form><div class="form-grid">'+field('عنوان کلاس','title',c.title,'text','required maxlength="120"')+field('تاریخ شروع (شمسی)','start_date',c.start_date,'date','required')+field('تاریخ پایان (شمسی)','end_date',c.end_date,'date','required')+'<fieldset class="field-set span2"><legend>روزهای حضور در کلاس</legend><div class="checks">'+days.map((d,i)=>check(d,'weekdays',(c.weekdays||[]).includes(i),i)).join('')+'</div></fieldset>'+field('ساعت شروع کلاس','start_time',c.start_time,'time','required')+field('ساعت پایان کلاس','end_time',c.end_time,'time','required')+textarea('توضیحات (اختیاری)','note',c.note||'')+check('این برنامه فعال باشد','active',c.active)+'</div>'+formActions('ذخیره برنامه')+'</form>');
  wireClose(r);bindForm($('form',r),async f=>{const v=values(f),weekdays=chosen(f,'weekdays');if(!weekdays.length)throw Error('حداقل یک روز حضور در کلاس انتخاب کنید.');if(v.start_date>v.end_date)throw Error('تاریخ پایان باید بعد از تاریخ شروع باشد.');if(v.start_time>=v.end_time)throw Error('ساعت پایان باید بعد از ساعت شروع باشد.');await api('/language-classes'+(c.id?'/'+c.id:''),{method:c.id?'PUT':'POST',data:{...v,weekdays,active:!!v.active}});closeModal();toast('برنامه کلاس زبان ذخیره شد.');await ctx.go('language-classes');});
 }
 onActions(root,{add:()=>edit(),edit:b=>edit(data.find(c=>c.id===Number(b.dataset.id))),remove:async b=>{if(confirmAction('این برنامه کلاس زبان حذف شود؟')){await api('/language-classes/'+b.dataset.id,{method:'DELETE'});toast('برنامه حذف شد.');await ctx.go('language-classes');}}});
 if(openNew)await edit();
}
