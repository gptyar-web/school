import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clientIP,normalizeIP,trustedProxies,makeLimiter} from '../backend/middleware/proxy.js';
const request=(remoteAddress,header)=>({socket:{remoteAddress},headers:{'x-forwarded-for':header}});
const trust=trustedProxies('127.0.0.1,10.0.0.0/24,2001:db8:1::/48');
test('direct IP, spoofed header, and default distrust',()=>{
 assert.equal(clientIP(request('203.0.113.8','1.2.3.4'),trust),'203.0.113.8');
 assert.equal(clientIP(request('127.0.0.1','1.2.3.4'),trustedProxies()),'127.0.0.1');
});
test('trusted reverse proxy: independent clients and right-to-left traversal',()=>{
 assert.equal(clientIP(request('127.0.0.1','198.51.100.1'),trust),'198.51.100.1');
 assert.equal(clientIP(request('127.0.0.1','198.51.100.2'),trust),'198.51.100.2');
 assert.equal(clientIP(request('127.0.0.1','1.2.3.4, 198.51.100.2, 10.0.0.4'),trust),'198.51.100.2');
 assert.equal(clientIP(request('127.0.0.1','1.2.3.4, garbage'),trust),'127.0.0.1');
});
test('IPv4-mapped and IPv6 normalization, CIDR validation',()=>{
 assert.equal(normalizeIP('::ffff:127.0.0.1'),'127.0.0.1');
 assert.equal(normalizeIP('::ffff:7f00:1'),'127.0.0.1');
 assert.equal(normalizeIP('2001:0DB8:0000:0:0:0:0:1'),'2001:db8::1');
 assert.equal(clientIP(request('2001:db8:1::7','2001:db8:2::1'),trust),'2001:db8:2::1');
 assert.throws(()=>trustedProxies('0.0.0.0/0'));assert.throws(()=>trustedProxies('garbage'));
});
test('rate limits isolate clients, API and login, expire and bound memory',()=>{
 let t=0;const limit=makeLimiter({clock:()=>t,maxEntries:3});
 const a=clientIP(request('127.0.0.1','198.51.100.1'),trust),b=clientIP(request('127.0.0.1','198.51.100.2'),trust);
 for(let i=0;i<8;i++)assert.equal(limit('login:'+a,8,900000),true);
 assert.equal(limit('login:'+a,8,900000),false);assert.equal(limit('login:'+b,8,900000),true);
 assert.equal(limit('api:'+a,1,60000),true);assert.equal(limit('api:'+a,1,60000),false);
 assert.equal(limit('api:'+b,1,60000),false);t=60000;assert.equal(limit('api:'+b,1,60000),true);
 t=900000;assert.equal(limit('login:'+a,8,900000),true);
});
