import {randomBytes} from 'node:crypto';
import {existsSync,writeFileSync,readFileSync} from 'node:fs';
if(existsSync('.env')){console.log('فایل .env موجود است؛ تغییری انجام نشد.');process.exit(0);}
const password=randomBytes(18).toString('base64url'),key=randomBytes(32).toString('hex');const sample=readFileSync('.env.example','utf8');writeFileSync('.env',sample.replace(/^APP_KEY=$/m,'APP_KEY='+key).replace(/^ADMIN_PASSWORD=$/m,'ADMIN_PASSWORD='+password),{mode:0o600,flag:'wx'});console.log('تنظیمات اولیه ایجاد شد. نام کاربری: admin\nرمز عبور اولیه: '+password+'\nرمز را در محل امن نگه دارید. برای اجرا: npm start');
