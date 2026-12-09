import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../docs');
const read=p=>readFileSync(resolve(root,p),'utf8');
test('unified portal provides three internal module entries',()=>{
 const html=read('legacy-portal.html');
 for(const p of ['modules/system/','modules/kolahdozan2/','bells.html']){
  assert.ok(html.includes('href="./'+p+'"'));
  const dest=resolve(root,p);assert.ok(existsSync(dest));
  if(statSync(dest).isDirectory())assert.ok(existsSync(resolve(dest,'index.html')));
 }
 assert.doesNotMatch(html,/<form\b|<script\b/i);assert.match(html,/connect-src 'none'/);
});
test('existing Bells login and dashboard remain available',()=>{
 assert.match(read('bells.html'),/id="login-form"/);
 assert.match(read('bells.html'),/\.\/js\/login\.js/);
 assert.match(read('js/login.js'),/fetch\('\.\/dashboard\.html'/);
 assert.match(read('js/dashboard-guard.js'),/bells\.html/);
 assert.match(read('dashboard.html'),/درگاه جامع مدرسه/);
});
test('relative assets for all entry points resolve',()=>{
 for(const page of ['legacy-portal.html','bells.html','dashboard.html','modules/system/index.html','modules/kolahdozan2/index.html','modules/kolahdozan2/dist/index.html']){
  for(const [,url] of read(page).matchAll(/(?:src|href)="([^"]+)"/g)){
   if(!url.startsWith('.'))continue;
   const dest=resolve(root,dirname(page),url.split(/[?#]/)[0]);
   assert.ok(dest.startsWith(root),page+' '+url);
   assert.ok(existsSync(dest),page+' '+url);
  }
 }
});
