const URL=Deno.env.get('SUPABASE_URL'),KEY=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
export async function request(path,{method='GET',data,body,headers={}}={}){if(!URL||!KEY)throw Error('پیکربندی سرویس ناقص است.');const r=await fetch(URL+path,{method,headers:{apikey:KEY,Authorization:'Bearer '+KEY,...(data!==undefined?{'Content-Type':'application/json'}:{}),...headers},body:data!==undefined?JSON.stringify(data):body,signal:AbortSignal.timeout(15000)});if(!r.ok){let j;try{j=await r.json()}catch{}if(j?.message==='publication_locked')throw Error('پیام قبلاً برای ارسال اقدام شده است؛ کپی جدید بسازید.');throw Error('خطای پایگاه داده یا فضای ذخیره‌سازی.')}return r}
export const rpc=async(name,data={})=>(await request('/rest/v1/rpc/sb2_'+name,{method:'POST',data})).json();
export const select=async(t,q='')=>(await request('/rest/v1/sb2_'+t+'?'+q)).json();
export const eq=(k,v)=>k+'=eq.'+encodeURIComponent(String(v));
export async function insert(t,data){return (await request('/rest/v1/sb2_'+t,{method:'POST',data,headers:{Prefer:'return=representation'}})).json()}
export async function remove(t,q){await request('/rest/v1/sb2_'+t+'?'+q,{method:'DELETE'})}
export const storagePath=name=>'/storage/v1/object/sb2-private/'+encodeURIComponent(name);
export async function putFile(name,blob,mime){await request(storagePath(name),{method:'POST',body:blob,headers:{'Content-Type':mime,'x-upsert':'false'}})}
export async function readFile(name){return (await request('/storage/v1/object/authenticated/sb2-private/'+encodeURIComponent(name))).blob()}
export async function deleteFile(name){await request('/storage/v1/object/sb2-private',{method:'DELETE',data:{prefixes:[name]}})}
