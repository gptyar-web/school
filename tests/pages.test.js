import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, mkdtempSync, writeFileSync, cpSync, rmSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createServer} from 'node:http';
import {panelLink} from '../docs/assets/validate.js';
const root=new URL('../docs/',import.meta.url);
const html=readFileSync(new URL('index.html',root),'utf8');
test('Pages: unified shell, relative assets, exact connection allowlist and no Jekyll',()=>{
 const endpoint=readFileSync(new URL('js/config.js',root),'utf8').match(/endpoint='([^']+)'/)[1];
 const url=new URL(endpoint);assert.equal(url.protocol,'https:');assert.match(url.hostname,/^[a-z0-9]+\.supabase\.co$/);
 for(const page of ['index.html','unified.html']){
  const source=readFileSync(new URL(page,root),'utf8');
  assert.match(source,/<html lang="fa" dir="rtl">/);
  const csp=source.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  const directives=Object.fromEntries(csp.split(';').map(x=>x.trim().split(/\s+/)).filter(x=>x[0]).map(([k,...v])=>[k,v]));
  assert.deepEqual(directives['connect-src'],["'self'",url.origin,'wss://'+url.host]);
  for(const name of ['form-action','object-src','base-uri'])assert.deepEqual(directives[name],["'none'"]);
  assert.deepEqual(directives['default-src'],["'self'"]);
  assert.doesNotMatch(source,/<form\b|<iframe\b|\/api\//i);
  assert.match(source,/id="unified-nav"/);assert.match(source,/id="unified-stage"/);
  for(const [,path] of source.matchAll(/(?:src|href)="([^"]+)"/g)){assert.ok(path.startsWith('./'),path);assert.ok(existsSync(new URL(path,root)),path);}
 }
 assert.ok(existsSync(new URL('.nojekyll',root)));
 assert.match(readFileSync(new URL('assets/config.js',root),'utf8'),/export const panelUrl = '';/);
});
test('Pages: accepts only configured HTTPS server origin, no embedded credentials',()=>{
 assert.equal(panelLink('https://school.example.org'), 'https://school.example.org/login.html');
 assert.equal(panelLink('https://school.example.org/'), 'https://school.example.org/login.html');
 for(const x of ['', 'http://school.example.org','javascript:alert(1)','https://user:pass@school.example.org','https://school.example.org/?token=x','https://school.example.org/#secret','https://school.example.org/foo','https://gptyar-web.github.io','https://github.io','https://localhost','https://127.0.0.1','https://[::1]']) assert.equal(panelLink(x),null,x);
 assert.equal(panelLink('https://school.example.org','https://school.example.org'),null);
});
test('Pages: portal enables actual login link only when configured (DOM simulation)',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'school-pages-'));const original={document:globalThis.document,location:globalThis.location};
 try{
  writeFileSync(join(dir,'package.json'),'{"type":"module"}');
  for(const [name,value] of [['empty',''],['configured','https://school.example.org'],['invalid','http://school.example.org']]){
   const dest=join(dir,name);cpSync(new URL('assets/',root),dest,{recursive:true});writeFileSync(join(dest,'config.js'),`export const panelUrl=${JSON.stringify(value)};`);
   const elements={'panel-link':{hidden:true},'panel-status':{hidden:false},'panel-note':{}};
   globalThis.document={getElementById:id=>elements[id]};globalThis.location={origin:'https://owner.github.io'};
   await import(pathToFileURL(join(dest,'portal.js')).href);
   assert.equal(elements['panel-link'].hidden,name!=='configured');
   if(name==='configured'){assert.equal(elements['panel-link'].href,'https://school.example.org/login.html');assert.equal(elements['panel-status'].hidden,true);}
   else assert.match(elements['panel-status'].textContent,/تنظیم نشده/);
  }
 }finally{if(original.document===undefined)delete globalThis.document;else globalThis.document=original.document;if(original.location===undefined)delete globalThis.location;else globalThis.location=original.location;rmSync(dir,{recursive:true,force:true});}
});
test('Pages: HTTP static deployment under repository subpath resolves all assets',async()=>{
 const files={'/school/':'index.html','/school/assets/portal.js':'assets/portal.js','/school/assets/portal.css':'assets/portal.css','/school/assets/config.js':'assets/config.js','/school/assets/validate.js':'assets/validate.js'};
 const server=createServer((req,res)=>{const file=files[req.url];if(!file){res.writeHead(404);res.end();return;}res.writeHead(200,{'Content-Type':file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'text/html'});res.end(readFileSync(new URL(file,root)));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{const base=`http://127.0.0.1:${server.address().port}/school/`;for(const path of ['', './assets/portal.css','./assets/portal.js','./assets/config.js','./assets/validate.js']){const r=await fetch(new URL(path,base));assert.equal(r.status,200);assert.ok((await r.text()).length>0);}assert.equal((await fetch(new URL('/school/api/me',base))).status,404);}
 finally{await new Promise(r=>server.close(r));}
});
