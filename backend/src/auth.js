import { userClient } from './supabase.js';

export async function authenticate(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Sign in to continue.' });
  const supabase = userClient(token);
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return res.status(401).json({ error: 'Your session has expired. Sign in again.' });
  const { data: profile } = await supabase.from('ql_profiles').select('*').eq('id', user.id).maybeSingle();
  if (!profile) return res.status(403).json({ error: 'Your account profile is not ready.' });
  req.user = user;
  req.profile = profile;
  req.supabase = supabase;
  next();
}

export function allowRoles(...roles) {
  return (req, res, next) => roles.includes(req.profile.role)
    ? next()
    : res.status(403).json({ error: 'You do not have permission to do that.' });
}
