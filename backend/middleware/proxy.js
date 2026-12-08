import {isIP, BlockList} from 'node:net';
// Normalize mapped IPv4 (including hex notation) and IPv6 before matching.
export function normalizeIP(input) {
  if (typeof input !== 'string') return null;
  const value = input.trim();
  if (value.includes('%')) return null;
  const family = isIP(value);
  if (family === 4) return value;
  if (family !== 6) return null;
  const ip = new URL(`http://[${value}]/`).hostname.slice(1,-1);
  const mapped = ip.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
  if (mapped) { const a=parseInt(mapped[1],16), b=parseInt(mapped[2],16); return [a>>8,a&255,b>>8,b&255].join('.'); }
  return ip;
}
export function trustedProxies(config='') {
  const list=new BlockList();
  for(const entry of config.split(',').map(x=>x.trim()).filter(Boolean)) {
    const [raw,prefix,...extra]=entry.split('/');
    const ip=normalizeIP(raw), family=isIP(ip||'');
    if(!ip||extra.length) throw Error('Invalid TRUSTED_PROXY_IPS entry');
    const type=family===4?'ipv4':'ipv6';
    if(prefix===undefined) list.addAddress(ip,type);
    else { if(!/^\d+$/.test(prefix)||+prefix<1||+prefix>(family===4?32:128)|| (isIP(raw)===6&&family===4)) throw Error('Invalid trusted proxy CIDR'); list.addSubnet(ip,+prefix,type); }
  }
  return ip=>!!ip&&list.check(ip,isIP(ip)===4?'ipv4':'ipv6');
}
const trusted=trustedProxies(process.env.TRUSTED_PROXY_IPS||'');
export function clientIP(req, isTrusted=trusted) {
  const peer=normalizeIP(req.socket.remoteAddress);
  if(!peer||!isTrusted(peer)) return peer||'unknown';
  const header=req.headers['x-forwarded-for'];
  if(typeof header!=='string'||header.length>4096) return peer;
  const hops=header.split(',').map(normalizeIP);
  if(hops.length>32||hops.some(x=>!x)) return peer;
  // Walk from the trusted transport peer toward the first untrusted hop.
  for(let i=hops.length-1;i>=0;i--) if(!isTrusted(hops[i])) return hops[i];
  return hops[0]||peer;
}
export function makeLimiter({clock=Date.now,maxEntries=50000}={}) {
  const limits=new Map(); let lastSweep=-Infinity;
  return (key,max,window)=>{
    const n=clock();
    if(n-lastSweep>=60000||limits.size>=maxEntries){for(const [k,v] of limits)if(v.end<=n)limits.delete(k);lastSweep=n;}
    let r=limits.get(key);
    if(!r||r.end<=n){if(!r&&limits.size>=maxEntries)return false;r={count:0,end:n+window};limits.set(key,r);}
    if(r.count>=max)return false;
    r.count++;return true;
  };
}
