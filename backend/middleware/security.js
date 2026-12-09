import {clientIP,makeLimiter} from './proxy.js';
import {randomBytes,scryptSync,timingSafeEqual,createHash,createCipheriv,createDecipheriv} from 'node:crypto';
import {get,run,now,tx} from '../database/db.js';
const key=()=>{const v=process.env.APP_KEY||'';if(!/^[a-f0-9]{64}$/i.test(v))throw Error('APP_KEY باید ۶۴ رقم هگزادسیمال باشد.');return Buffer.from(v,'hex');};
export const hash=s=>createHash('sha256').update(s).digest('hex');
export function passwordHash(p){const salt=randomBytes(16).toString('hex');return salt+':'+scryptSync(p,salt,64).toString('hex');}
export function verify(p,h){if(typeof p!=='string'||p.length>256||typeof h!=='string'||! /^[a-f0-9]{32}:[a-f0-9]{128}$/i.test(h))return false;const [salt,digest]=h.split(':');return timingSafeEqual(scryptSync(p,salt,64),Buffer.from(digest,'hex'));}
export function initAuth(){key();if(!get('SELECT id FROM users LIMIT 1')){const u=process.env.ADMIN_USERNAME||'admin',p=process.env.ADMIN_PASSWORD||'';if(p.length<12||p.length>256||!/^[-\w.]{3,64}$/.test(u))throw Error('نام کاربری معتبر و رمز اولیه ۱۲ تا ۲۵۶ کاراکتر در .env تعیین کنید.');run('INSERT INTO users(username,password_hash) VALUES(?,?)',u,passwordHash(p));}}
export function encrypt(v){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key(),iv);return [iv,c.update(v,'utf8'),c.final(),c.getAuthTag()].map(b=>b.toString('hex')).join(':');}
export function decrypt(v){const [iv,a,b,tag]=v.split(':').map(x=>Buffer.from(x,'hex'));const c=createDecipheriv('aes-256-gcm',key(),iv);c.setAuthTag(tag);return Buffer.concat([c.update(Buffer.concat([a,b])),c.final()]).toString('utf8');}
const cookie=(value,age)=>`school_session=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${process.env.COOKIE_SECURE==='true'?'; Secure':''}`;
export function createSession(user,res){const raw=randomBytes(32).toString('hex');run('DELETE FROM sessions WHERE expires_at<=?',now());run('INSERT INTO sessions VALUES(?,?,?)',hash(raw),user.id,now()+43200);res.setHeader('Set-Cookie',cookie(raw,43200));}
export function session(req){const raw=(req.headers.cookie||'').match(/(?:^|;\s*)school_session=([a-f0-9]{64})(?:;|$)/)?.[1];return raw?get('SELECT u.id,u.username,u.role,s.id session_id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=? AND s.expires_at>?',hash(raw),now()):null;}
export function logout(user,res){if(user)run('DELETE FROM sessions WHERE id=?',user.session_id);res.setHeader('Set-Cookie',cookie('',0));}
export function changePassword(user,old,p,res){const row=get('SELECT * FROM users WHERE id=?',user.id);if(!verify(old,row.password_hash)||typeof p!=='string'||p.length<12||p.length>256)throw Error('رمز فعلی یا طول رمز جدید معتبر نیست.');tx(()=>{run('UPDATE users SET password_hash=? WHERE id=?',passwordHash(p),user.id);run('DELETE FROM sessions WHERE user_id=?',user.id);createSession(user,res);});}
const limit=makeLimiter();
export function rate(req,kind,max,window){return limit(kind+':'+clientIP(req),max,window);}
export function csrf(req){if(!['GET','HEAD'].includes(req.method)){if(req.headers['x-school-request']!=='1')return false;const origin=req.headers.origin;if(origin){const expected=process.env.APP_ORIGIN||`${process.env.COOKIE_SECURE==='true'?'https':'http'}://${req.headers.host}`;if(origin!==expected)return false;}}return true;}
