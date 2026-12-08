import {panelUrl} from './config.js';
import {panelLink} from './validate.js';
const link=document.getElementById('panel-link');
const status=document.getElementById('panel-status');
const note=document.getElementById('panel-note');
const url=panelLink(panelUrl, location.origin);
if(url){
  link.href=url;link.hidden=false;status.hidden=true;
  note.textContent='با ورود به پنل، به دامنه امن سرور مدرسه منتقل می‌شوید. این صفحه هیچ رمز یا توکنی دریافت نمی‌کند.';
}else{
  link.hidden=true;status.textContent='نشانی پنل هنوز تنظیم نشده است.';
  note.textContent='مدیر سامانه باید نشانی HTTPS سرور را در فایل docs/assets/config.js تنظیم کند. هیچ اطلاعات ورود را در GitHub قرار ندهید.';
}
