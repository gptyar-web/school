import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const files=(dir)=>readdirSync(resolve(root,dir),{withFileTypes:true}).flatMap(x=>x.isDirectory()?files(dir+'/'+x.name):[dir+'/'+x.name]);
const js=[...files('docs/unified'),...files('docs/modules/system/embedded'),'docs/modules/kolahdozan2/dist/embedded-app.js'].filter(x=>x.endsWith('.js'));
test('one shared document and feature-level navigation',()=>{
 const html=read('docs/unified.html'),shell=read('docs/unified/shell.js');
 assert.match(html,/id="unified-nav"/);assert.match(html,/id="unified-stage"/);
 assert.doesNotMatch(html,/<iframe\b/i);assert.match(shell,/attachShadow/);
 assert.match(shell,/live\?\.click\(\)/);assert.match(shell,/registerScope/);
 assert.doesNotMatch(shell,/location\.(?:assign|replace)\(/);
 assert.match(html,/Content-Security-Policy/);
});
test('all generated modules parse and resolve their relative imports',()=>{
 for(const path of js){
  const source=read(path);
  const r=spawnSync(process.execPath,['--input-type=module','--check'],{input:source,encoding:'utf8'});
  assert.equal(r.status,0,path+' '+r.stderr);
  for(const [,target] of source.matchAll(/\bfrom\s+['"](\.[^'"]+)['"]/g))assert.ok(existsSync(resolve(root,dirname(path),target.split(/[?#]/)[0])),path+' '+target);
 }
});
test('all existing feature routes retained and no Bell redirects to standalone pages',()=>{
 const app=read('docs/modules/system/embedded/app.js'),kh=read('docs/modules/kolahdozan2/dist/embedded-app.js'),bells=read('docs/unified/bells/app.js');
 for(const marker of ['renderScores','renderTeacherHomework','renderStudentHomework','renderDiscipline','renderAssignments','renderExcelImport'])assert.ok(app.includes(marker),marker);
 for(const marker of ['recordsPage','delays','appeals','ledgerPage','educatorsPage','followupPage','parentRequestsPage','courseworkPage'])assert.ok(kh.includes(marker),marker);
 for(const marker of ['schedules','languageClasses','baleSettings','publications','reports','students','closures'])assert.ok(bells.includes(marker),marker);
 assert.doesNotMatch(bells,/location\.hash|location\.replace/);
 assert.match(app,/اتصال بازوی بله/);assert.match(kh,/data-bale-link/);
});
test('staged password-session build retains verified role and session security',()=>{
 const app=read('docs/modules/system/embedded/app.js'),view=read('docs/modules/system/embedded-view.html');
 assert.doesNotMatch(app+view,/auth\.mfa|ensureManagerMfa|resetManagerMfa|id="mfaView"|MFA_REQUIRED/);
 const sql=read('supabase/patches/unified-password-session.sql');
 assert.match(sql,/auth\.sessions/);assert.match(sql,/not p\.must_change_password/);
 assert.match(sql,/p\.role='manager'/);assert.match(sql,/from public,anon,authenticated/);assert.match(sql,/to service_role/);
 assert.doesNotMatch(sql,/delete\s+from\s+auth\./i);
 for(const p of ['supabase/functions/school-unified-admin/index.ts','supabase/functions/school-unified-security/index.ts']){
  const s=read(p);assert.match(s,/auth\.getUser\(token\)/);assert.match(s,/assert_unified_manager_session/);
  assert.doesNotMatch(s,/claims\.aal|MFA_REQUIRED/);
 }
});
