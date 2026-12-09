import {ApiError} from './provider.js';
export async function baleCall(token,method,params={},file=null,fetcher=fetch){
 if(!/^\d+:[A-Za-z0-9_-]+$/.test(token)||!['getMe','getWebhookInfo','setWebhook','deleteWebhook','sendMessage','sendDocument','answerCallbackQuery','editMessageReplyMarkup'].includes(method))throw new ApiError('توکن یا متد بله نامعتبر است.',true);
 let body,headers={};if(file){body=new FormData();for(const [k,v] of Object.entries(params))body.set(k,typeof v==='object'?JSON.stringify(v):String(v));body.set('document',file.blob,file.name)}else{body=JSON.stringify(params);headers={'Content-Type':'application/json'};}
 let r,j;try{r=await fetcher('https://tapi.bale.ai/bot'+token+'/'+method,{method:'POST',headers,body,redirect:'error',signal:AbortSignal.timeout(10000)});j=await r.json()}catch{throw new ApiError('ارتباط بله نامشخص است.')}
 if(j?.ok!==true||!r.ok){const safe=j?.ok===false;throw new ApiError(safe?'بله درخواست را رد کرد (کد '+String(Number(j.error_code)||r.status)+').':'پاسخ معتبر بله دریافت نشد.',safe,safe?{ok:false,error_code:Number(j.error_code)||r.status,retry_after:Math.max(0,Math.min(3600,Number(j.parameters?.retry_after)||0))}:null)}
 if(['sendMessage','sendDocument'].includes(method)&&!Number.isSafeInteger(j.result?.message_id))throw new ApiError('شناسه پیام معتبر دریافت نشد.');
 return j;
}
export const menu={keyboard:[[{text:'بررسی اطلاعات من'}],[{text:'مشاهده تکالیف انجام نشده'}],[{text:'برنامه درسی'},{text:'امتحانات'}],[{text:'نمرات و کارنامه'},{text:'غیبت و تأخیر'}],[{text:'اعتراض‌ها'},{text:'کلاس زبان'}],[{text:'خلاصه و گزارش'},{text:'تنظیمات یادآوری'}],[{text:'مشاهده اطلاعیه‌ها'},{text:'اتصال حساب مدرسه'}]],resize_keyboard:true};
export const staffMenu={keyboard:[[{text:'پنل کارکنان'}],[{text:'کلاس‌های من'},{text:'مدیریت امتحانات'}],[{text:'مدیریت مدرسه'},{text:'اتصال حساب مدرسه'}]],resize_keyboard:true};
export const homeworkButton=(id,files=[])=>({inline_keyboard:[[{text:'انجام شده',callback_data:'done:'+id}],...files.map((fid,i)=>[{text:'دریافت پیوست '+(i+1),callback_data:'file:'+id+':'+fid}])]});
export const textLimit=t=>Array.from(String(t)).slice(0,4000).join('');
export const privateIdentity=u=>{const c=u.callback_query,m=c?.message||u.message,from=c?.from||m?.from;if(m?.chat?.type!=='private'||!Number.isSafeInteger(m.chat.id)||m.chat.id<=0||!from||from.is_bot||!Number.isSafeInteger(from.id)||from.id<=0)return null;return String(m.chat.id)};
