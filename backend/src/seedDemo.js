import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, DEMO_PASSWORD } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !DEMO_PASSWORD) {
  throw new Error('Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and DEMO_PASSWORD in the root .env before seeding demo users.');
}
if (DEMO_PASSWORD.length < 12) throw new Error('DEMO_PASSWORD must be at least 12 characters.');

const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const demoUsers = [
  { email: 'student@queueless.demo', name: 'Aarav Student', role: 'student', department: 'Computer Science', college_id: 'CS23DEMO001' },
  { email: 'admin@queueless.demo', name: 'QueueLess Admin', role: 'admin', department: 'Administration' },
  { email: 'teacher1@queueless.demo', name: 'Dr. Meera Nair', role: 'teacher', department: 'Computer Science', designation: 'Associate Professor', availability: 'available' },
  { email: 'teacher2@queueless.demo', name: 'Prof. Rohan Iyer', role: 'teacher', department: 'Electronics & Communication', designation: 'Assistant Professor', availability: 'busy' },
  { email: 'teacher3@queueless.demo', name: 'Dr. Sana Kulkarni', role: 'teacher', department: 'Mechanical Engineering', designation: 'Professor', availability: 'in_class' },
];
const listed = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
if (listed.error) throw listed.error;
const users = listed.data.users;

for (const item of demoUsers) {
  let user = users.find(candidate => candidate.email?.toLowerCase() === item.email.toLowerCase());
  if (user) {
    const updated = await admin.auth.admin.updateUserById(user.id, {
      password: DEMO_PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: item.name },
    });
    if (updated.error) throw updated.error;
    user = updated.data.user;
  } else {
    const created = await admin.auth.admin.createUser({
      email: item.email,
      password: DEMO_PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: item.name },
    });
    if (created.error) throw created.error;
    user = created.data.user;
    users.push(user);
  }
  const profile = await admin.from('ql_profiles').upsert({
    id: user.id,
    full_name: item.name,
    role: item.role,
    department: item.department,
    college_id: item.college_id || null,
  }, { onConflict: 'id' });
  if (profile.error) throw profile.error;
  if (item.role === 'teacher') {
    const teacher = await admin.from('ql_teacher_profiles').upsert({
      user_id: user.id,
      designation: item.designation,
      availability_status: item.availability,
    }, { onConflict: 'user_id' });
    if (teacher.error) throw teacher.error;
  }
  console.log(`Ready: ${item.role} — ${item.name} (${item.email})`);
}
console.log('Demo accounts share the password set in DEMO_PASSWORD.');
