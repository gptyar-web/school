import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtempSync,rmSync,readFileSync,writeFileSync,cpSync} from 'node:fs';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {randomBytes} from 'node:crypto';import {spawnSync} from 'node:child_process';
test('offline APP_KEY rotation preserves token and existing data',()=>{
 const dir=mkdtempSync(join(tmpdir(),'school-key-'));try{
  for(const name of ['backend','scripts'])cpSync(resolve(name),join(dir,name),{recursive:true});cpSync(resolve('package.json'),join(dir,'package.json'));
  const key=randomBytes(32).toString('hex');writeFileSync(join(dir,'.env'),`APP_KEY=${key}\nDATA_DIR=./data\n`,{mode:0o600});
  const env={...process.env};delete env.APP_KEY;delete env.DATA_DIR;
  const exec=(args)=>spawnSync(process.execPath,['--env-file=.env',...args],{cwd:dir,env,encoding:'utf8'});
  let r=exec(['--input-type=module','-e',`import {set} from './backend/database/db.js';import {encrypt} from './backend/middleware/security.js';set('api_token',encrypt('mock-rotate-token'));set('school_name','مدرسه آزمون');`]);assert.equal(r.status,0,r.stderr);
  r=exec(['scripts/rotate-key.js','--offline-confirmed']);assert.equal(r.status,0,r.stderr);assert.ok(!r.stdout.includes(key));assert.notEqual(readFileSync(join(dir,'.env'),'utf8'),readFileSync(join(dir,'.env.previous'),'utf8'));
  r=exec(['--input-type=module','-e',`import {setting} from './backend/database/db.js';import {token} from './backend/services/eitaa.js';if(token()!=='mock-rotate-token'||setting('school_name')!=='مدرسه آزمون')process.exit(1);`]);assert.equal(r.status,0,r.stderr);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
