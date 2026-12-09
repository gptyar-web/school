import {registerScope} from './dom.js';
const $=s=>document.querySelector(s),stage=$('#unified-stage'),nav=$('#unified-nav');
const base=new URL('../',import.meta.url),url=p=>new URL(p,base).href;
const sources={
 system:{name:'آموزش و ارزیابی',login:'اتصال حساب آموزشی',html:'modules/system/embedded-view.html',css:['modules/system/styles.css','modules/system/styles-v7.css'],nav:'#mainNav button',ready:r=>!!r.querySelector('#appView:not(.hidden)'),role:r=>r.querySelector('#userRole')?.textContent||'',scripts:['app.js','js/core.js','js/auth.js','js/timetable.js','js/attendance.js','js/exams.js','js/calendar.js','js/notifications.js','js/forms.js','js/polls.js','js/extracurricular.js','js/appointments.js','js/behavior.js','js/search.js','js/dashboard.js','js/reports.js','js/student-profile.js','js/admin.js','js/start.js']},
 kh2:{name:'پرونده، حضور و دفتر دبیران',login:'اتصال حساب اجرایی',html:'modules/kolahdozan2/dist/index.html',css:['modules/kolahdozan2/dist/styles.css','modules/kolahdozan2/dist/portal.css','modules/kolahdozan2/dist/login.css'],nav:'.sidebar nav button[data-page]',ready:r=>!!r.querySelector('.layout .sidebar'),role:r=>r.querySelector('.crumb-role')?.textContent||''},
 bells:{name:'زنگ‌ها، تکالیف و بازوی بله',login:'اتصال حساب زنگ‌ها',html:'bells.html',css:['css/style.css','css/responsive.css'],nav:'#nav button[data-page]',ready:r=>!!r.querySelector('#nav button[data-page]'),role:r=>r.querySelector('#avatar')?.title||''}
};
const mounted=new Map();let current=null,serial=0,paintQueued=false;
function node(tag,text,cls){const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n}
function script(src){return new Promise((ok,fail)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>fail(Error('بارگیری کتابخانه ممکن نشد.'));document.head.append(s)})}
function paintSoon(){if(paintQueued)return;paintQueued=true;requestAnimationFrame(()=>{paintQueued=false;paintNav()})}
function paintNav(){const filter=$('#unified-search').value.trim().toLowerCase();nav.replaceChildren();let connected=0;
 for(const [key,cfg] of Object.entries(sources)){const instance=mounted.get(key),root=instance?.root,ready=root&&cfg.ready(root);if(ready)connected++;
  const group=node('section','','unified-group'),title=node('h3',cfg.name);group.append(title);
  const buttons=ready?[...root.querySelectorAll(cfg.nav)]:[];
  if(!buttons.length){const btn=node('button',cfg.login,'unified-route'+(current===key?' active':''));btn.type='button';btn.onclick=()=>void open(key);if(!filter||btn.textContent.includes(filter))group.append(btn)}
  else for(const source of buttons){const text=source.textContent.trim().replace(/\s+/g,' ');if(!text||filter&&!text.toLowerCase().includes(filter))continue;const button=node('button',text,'unified-route'+(current===key&&source.classList.contains('active')?' active':''));button.type='button';const route=source.dataset.route||source.dataset.page||null;button.onclick=async()=>{await open(key);const r=mounted.get(key)?.root;const live=[...r.querySelectorAll(cfg.nav)].find(x=>route?(x.dataset.route||x.dataset.page)===route:x.textContent.trim().replace(/\s+/g,' ')===text);if(current===key)live?.click();paintSoon()};group.append(button)}
  if(group.children.length>1)nav.append(group);
 }
 $('#unified-logout').hidden=!mounted.get(current)?.root||!sources[current]?.ready(mounted.get(current).root);$('#unified-status').textContent=connected?connected.toLocaleString('fa-IR')+' حساب فعال · '+(sources[current]?.role(mounted.get(current)?.root||document)||'سامانه مدرسه'):'ورود به حساب';
}
function normalizeCss(text,cssUrl){return text.replace(/:root\b/g,'.module-body').replace(/(^|[},])(\s*)(html|body)(?=[\s,{.\[#])/gm,'$1$2.module-body').replace(/url\((['"]?)([^'")]+)\1\)/g,(_,q,v)=>{if(/^(data:|blob:|https?:|#)/i.test(v))return 'url('+q+v+q+')';return 'url("'+new URL(v,cssUrl).href+'")'})}
const sharedOverride='.module-body{--sidebar:0px!important;min-width:0;min-height:calc(100vh - 66px)}.module-body .sidebar,.module-body #overlay,.module-body #screen-mask,.module-body #mobileMenuBtn,.module-body .mobile-toggle,.module-body #toggle-menu,.module-body .unified-portal-return{display:none!important}.module-body .app-shell{display:block;grid-template-columns:minmax(0,1fr)!important}.module-body .app-shell.hidden{display:none!important}.module-body .workspace,.module-body .layout>.topbar,.module-body .layout>.main,.module-body .app-shell>.main{margin-inline-start:0!important;grid-column:auto!important}.module-body .shell{display:block}.module-body .workspace{min-height:calc(100vh - 66px)}.module-body .topbar{position:relative;top:auto}.module-body .login-shell,.module-body .login-page,.module-body .login-layout{min-height:calc(100vh - 66px)}.module-body .layout{min-height:calc(100vh - 66px)}.module-body .login-art{min-height:0}.module-body .login-main{min-height:0}.module-body .skip-link{display:none!important}';
async function mount(key){
 const cfg=sources[key],host=node('div','','unified-module');host.hidden=true;host.dataset.module=key;stage.append(host);const root=host.attachShadow({mode:'open'}),body=node('div','','module-body');root.append(body);registerScope(key,root,body);const instance={host,root,body,failed:false};mounted.set(key,instance);
 try{
  const pageUrl=url(cfg.html),resp=await fetch(pageUrl,{cache:'no-store'});if(!resp.ok)throw Error('فایل رابط در دسترس نیست.');
  const doc=new DOMParser().parseFromString(await resp.text(),'text/html');doc.querySelectorAll('script,.unified-portal-return').forEach(n=>n.remove());for(const x of doc.body.querySelectorAll('[src],[href]'))for(const attr of ['src','href'])if(x.hasAttribute(attr)){const v=x.getAttribute(attr);if(v&&!v.startsWith('#'))x.setAttribute(attr,new URL(v,pageUrl).href)}
  body.className='module-body '+doc.body.className;body.replaceChildren(...Array.from(doc.body.childNodes).map(n=>document.importNode(n,true)));
  const styles=await Promise.all(cfg.css.map(async p=>{const u=url(p),r=await fetch(u);if(!r.ok)throw Error('استایل در دسترس نیست.');return normalizeCss(await r.text(),u)}));for(const css of styles){const st=node('style');st.textContent=css;root.insertBefore(st,body)}const over=node('style');over.textContent=sharedOverride;root.append(over);
  new MutationObserver(paintSoon).observe(body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  if(key==='system'){if(!window.supabase)await script('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2');await import(url('modules/system/config.js'));for(const p of cfg.scripts)await import(url('modules/system/embedded/'+p));}
  else if(key==='kh2')await import(url('modules/kolahdozan2/dist/embedded-app.js'));
  else await import(url('unified/bells/login.js'));
 }catch(e){instance.failed=true;body.replaceChildren(node('p','بارگیری این بخش ناموفق بود. '+e.message,'unified-error'));const retry=node('button','بارگیری مجدد','unified-route');retry.onclick=()=>location.reload();body.append(retry)}
 return instance;
}
const pending=new Map();
async function open(key){if(!Object.hasOwn(sources,key))key='system';const n=++serial;current=key;sessionStorage.setItem('unified-active',key);$('#unified-sidebar').classList.remove('open');for(const v of mounted.values()){v.host.hidden=true;v.host.inert=true;}$('#unified-loading').hidden=false;paintNav();if(!pending.has(key))pending.set(key,mount(key));const v=await pending.get(key);if(n!==serial)return;v.host.hidden=false;v.host.inert=false;$('#unified-loading').hidden=true;paintNav();}
$('#unified-logout').onclick=()=>{const r=mounted.get(current)?.root,selector={system:'#logoutBtn',kh2:'.sidebar [data-action="logout"]',bells:'#logout'}[current];if(r&&selector)r.querySelector(selector)?.click()};
$('#unified-toggle').onclick=()=>$('#unified-sidebar').classList.toggle('open');$('#unified-search').oninput=paintNav;
const initial=new URLSearchParams(location.search).get('section');paintNav();void open(Object.hasOwn(sources,initial)?initial:sessionStorage.getItem('unified-active')||'system');
