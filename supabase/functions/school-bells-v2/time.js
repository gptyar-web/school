export const days=['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];
export function validZone(z){try{new Intl.DateTimeFormat('en',{timeZone:z});return typeof z==='string'&&z.length<=80;}catch{return false;}}
function parts(ms,z){return Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:z,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(ms).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));}
export function localDay(z,ms=Date.now()){const p=parts(ms,z);return `${p.year}-${p.month}-${p.day}`;}
export function validDay(d){return typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;}
export const validTime=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
export const plusDay=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
export const weekday=d=>(new Date(d+'T00:00:00Z').getUTCDay()+1)%7;
export function unix(d,t,z){if(!validDay(d)||!validTime(t)||!validZone(z))throw Error('تاریخ، ساعت یا منطقه زمانی نامعتبر است.');const base=Date.parse(`${d}T${t}:00Z`);const offsets=new Set();for(const delta of [-86400000,0,86400000]){const sample=base+delta,p=parts(sample,z);offsets.add(Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`)-sample);}const candidates=[...offsets].map(o=>base-o).filter(ms=>{const p=parts(ms,z);return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`===`${d} ${t}`;}).sort((a,b)=>a-b);if(!candidates.length)throw Error('این ساعت محلی به علت تغییر ساعت رسمی وجود ندارد.');return candidates[0]/1000;}
export function persianDay(d){return new Intl.DateTimeFormat('fa-IR',{dateStyle:'full',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));}
