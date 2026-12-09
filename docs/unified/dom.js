const scopes=new Map();
export function registerScope(key,root,body){if(scopes.has(key))throw Error('Scope already mounted');scopes.set(key,{root,body});}
export function scopedDocument(key){
 const s=scopes.get(key);if(!s)throw Error('Module not mounted: '+key);
 return new Proxy(document,{get(target,prop){
  if(prop==='body'||prop==='documentElement')return s.body;
  if(prop==='activeElement')return s.root.activeElement||s.body;
  if(prop==='querySelector'||prop==='querySelectorAll'||prop==='getElementById')return s.root[prop].bind(s.root);
  if(prop==='contains')return node=>s.root.contains(node);
  if(prop==='getElementsByClassName')return name=>s.root.querySelectorAll('.'+CSS.escape(name));
  if(prop==='getElementsByTagName')return name=>s.root.querySelectorAll(CSS.escape(name));
  if(prop==='addEventListener'||prop==='removeEventListener')return (type,...args)=>(['visibilitychange','beforeprint','afterprint'].includes(type)?target:s.root)[prop](type,...args);
  const v=Reflect.get(target,prop,target);return typeof v==='function'?v.bind(target):v;
 },set(target,prop,value){if(prop==='title')return true;return Reflect.set(target,prop,value,target)}});
}
export function resetBells(){sessionStorage.setItem('unified-active','bells');window.location.reload();}
