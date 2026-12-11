import './config.js';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { db } from './database.js';
const secret = process.env.JWT_SECRET || 'queueless-local-demo-secret-change-before-sharing';
const b64=value=>Buffer.from(value).toString('base64url');
function signature(input){return createHmac('sha256',secret).update(input).digest('base64url');}
export function signSession(user) { const head=b64(JSON.stringify({alg:'HS256',typ:'JWT'}));const body=b64(JSON.stringify({id:user.id,exp:Math.floor(Date.now()/1000)+604800}));const input=`${head}.${body}`;return `${input}.${signature(input)}`; }
function verifySession(token){const [head,body,sig]=token.split('.');if(!head||!body||!sig)return null;const expected=Buffer.from(signature(`${head}.${body}`));const actual=Buffer.from(sig);if(expected.length!==actual.length||!timingSafeEqual(expected,actual))return null;const data=JSON.parse(Buffer.from(body,'base64url').toString());return data.exp>Date.now()/1000?data:null;}
export function authenticate(req, res, next) {
  try {
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
    const payload = verifySession(token || '');if(!payload) return res.status(401).json({ error: 'Your session has expired. Sign in again.' });
    const profile = db.prepare('SELECT id, name, email, role, department, usn, designation, availability FROM users WHERE id=? AND is_active=1').get(payload.id);
    if (!profile) return res.status(401).json({ error: 'Your session has expired. Sign in again.' });
    profile.full_name = profile.name; profile.college_id = profile.usn; profile.availability_status = profile.availability;
    req.user = profile; req.profile = profile; next();
  } catch { return res.status(401).json({ error: 'Sign in to continue.' }); }
}
export function allowRoles(...roles) { return (req,res,next) => roles.includes(req.profile.role) ? next() : res.status(403).json({error:'You do not have permission to do that.'}); }
