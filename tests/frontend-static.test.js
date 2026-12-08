import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {esc} from '../frontend/js/ui.js';
test('frontend escape helper and token settings source do not use browser persistence',()=>{
 assert.equal(esc('<img src=x onerror="x">'), '&lt;img src=x onerror=&quot;x&quot;&gt;');
 const settings=readFileSync(new URL('../frontend/js/settings.js',import.meta.url),'utf8');assert.doesNotMatch(settings,/localStorage|sessionStorage/);assert.match(settings,/field\('توکن API ایتایار','token','','password'/);
});
