import { Router } from 'express';
import { authenticate, allowRoles } from './auth.js';

const router = Router();
router.get('/health', (_req, res) => res.json({ status: 'ok' }));
router.use(authenticate);

function result(res, data, error, status = 200) {
  if (error) return res.status(error.code === '42501' ? 403 : 400).json({ error: error.message });
  return res.status(status).json({ data });
}

router.get('/me', (req, res) => res.json({ data: { user: req.user, profile: req.profile } }));
router.patch('/me', async (req, res) => {
  const allowed = ['full_name', 'department', 'college_id'];
  const updates = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)));
  const r = await req.supabase.from('ql_profiles').update(updates).eq('id', req.user.id).select().single();
  result(res, r.data, r.error);
});

router.get('/centres', async (req, res) => {
  const r = await req.supabase.from('ql_service_centres').select('*, services:ql_services(*)').eq('is_active', true).order('name');
  result(res, r.data, r.error);
});
router.get('/services', async (req, res) => {
  let q = req.supabase.from('ql_services').select('*, service_centres:ql_service_centres(name)').eq('is_active', true).order('name');
  if (req.query.centre) q = q.eq('centre_id', req.query.centre);
  const r = await q;
  result(res, r.data, r.error);
});
router.post('/queue/tokens', allowRoles('student'), async (req, res) => {
  const r = await req.supabase.rpc('ql_create_queue_token', { p_service_id: req.body.serviceId });
  result(res, r.data, r.error, 201);
});
router.get('/queue/tokens', async (req, res) => {
  const r = await req.supabase.from('ql_queue_tokens').select('*, services:ql_services(name, average_service_minutes), service_centres:ql_service_centres(name), counters:ql_counters(name)').order('created_at', { ascending: false }).limit(100);
  result(res, r.data, r.error);
});
router.get('/queue/active', allowRoles('student'), async (req, res) => {
  const r = await req.supabase.from('ql_queue_tokens').select('*, services:ql_services(name, average_service_minutes), service_centres:ql_service_centres(name)').eq('student_id', req.user.id).in('status', ['waiting', 'called', 'serving']).order('created_at');
  result(res, r.data, r.error);
});
router.get('/queue/tokens/:id/position', allowRoles('student'), async (req, res) => {
  const r = await req.supabase.rpc('ql_get_queue_position', { p_token_id: req.params.id });
  result(res, r.data, r.error);
});
router.post('/queue/tokens/:id/cancel', allowRoles('student'), async (req, res) => {
  const r = await req.supabase.rpc('ql_cancel_queue_token', { p_token_id: req.params.id });
  result(res, r.data, r.error);
});
router.post('/queue/next', allowRoles('staff', 'admin'), async (req, res) => {
  const r = await req.supabase.rpc('ql_call_next_queue_token', { p_counter_id: req.body.counterId });
  result(res, r.data, r.error);
});
router.post('/queue/tokens/:id/complete', allowRoles('staff', 'admin'), async (req, res) => {
  const r = await req.supabase.rpc('ql_transition_queue_token', { p_token_id: req.params.id, p_new_status: 'completed' });
  result(res, r.data, r.error);
});

router.get('/teachers', async (req, res) => {
  let q = req.supabase.from('ql_teacher_profiles').select('*, profiles:ql_profiles!ql_teacher_profiles_user_id_fkey(id, full_name, department)').order('created_at');
  if (req.query.department) q = q.eq('department', req.query.department);
  const r = await q;
  result(res, r.data, r.error);
});
router.patch('/teachers/me/availability', allowRoles('teacher'), async (req, res) => {
  const r = await req.supabase.from('ql_teacher_profiles').update({ availability_status: req.body.status }).eq('user_id', req.user.id).select().single();
  result(res, r.data, r.error);
});
router.get('/meetings', async (req, res) => {
  const r = await req.supabase.from('ql_meeting_tokens').select('*, student:ql_profiles!ql_meeting_tokens_student_id_fkey(id, full_name, department, college_id), teacher:ql_profiles!ql_meeting_tokens_teacher_id_fkey(id, full_name, department)').order('created_at', { ascending: false }).limit(200);
  result(res, r.data, r.error);
});
router.post('/meetings', allowRoles('student'), async (req, res) => {
  const { teacherId, reason, meetingType } = req.body;
  const r = await req.supabase.rpc('ql_create_meeting_token', { p_teacher_id: teacherId, p_reason: reason, p_meeting_type: meetingType });
  result(res, r.data, r.error, 201);
});
router.post('/meetings/:id/action', async (req, res) => {
  const allowed = ['schedule', 'accept', 'start', 'complete', 'reject', 'cancel'];
  if (!allowed.includes(req.body.action)) return res.status(400).json({ error: 'Unknown meeting action.' });
  const { action, scheduledAt, message } = req.body;
  const r = await req.supabase.rpc('ql_transition_meeting_token', {
    p_token_id: req.params.id, p_action: action, p_scheduled_at: scheduledAt || null, p_message: message || null,
  });
  result(res, r.data, r.error);
});
router.get('/notifications', async (req, res) => {
  const r = await req.supabase.from('ql_notifications').select('*').order('created_at', { ascending: false }).limit(50);
  result(res, r.data, r.error);
});
router.post('/notifications/:id/read', async (req, res) => {
  const r = await req.supabase.from('ql_notifications').update({ is_read: true }).eq('id', req.params.id).select().single();
  result(res, r.data, r.error);
});

router.get('/staff/overview', allowRoles('staff', 'admin'), async (req, res) => {
  const [tokens, counters] = await Promise.all([
    req.supabase.from('ql_queue_tokens').select('*, services:ql_services(name), service_centres:ql_service_centres(name), counters:ql_counters(name)').in('status', ['waiting', 'called', 'serving']).order('created_at'),
    req.supabase.from('ql_counters').select('*, service_centres:ql_service_centres(name)').eq('is_active', true).order('name'),
  ]);
  if (tokens.error) return result(res, null, tokens.error);
  if (counters.error) return result(res, null, counters.error);
  res.json({ data: { tokens: tokens.data, counters: counters.data } });
});

export default router;
