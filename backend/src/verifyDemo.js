import assert from 'node:assert/strict';
import './config.js';
const base=process.env.VITE_API_URL||'http://localhost:4000/api';
async function call(path,{token,method='GET',body}={}){const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:body?JSON.stringify(body):undefined});const data=await r.json();if(!r.ok)throw new Error(`${method} ${path} returned ${r.status}: ${data.error}`);return data.data;}
async function signIn(email){const x=await call('/auth/login',{method:'POST',body:{email,password:process.env.DEMO_PASSWORD||'QueueLess2026!'}});return x.token;}
const health=await call('/health');assert.equal(health.database,'sqlite');
const registered=await call('/auth/register',{method:'POST',body:{name:'Demo Registration Check',email:`check-${Date.now()}@queueless.local`,password:'ValidPass2026!',role:'student',department:'Computer Science'}});assert.ok(registered.token);assert.equal(registered.user.role,'student');
const invalidRole=await fetch(base+'/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Invalid Role',email:`admin-check-${Date.now()}@queueless.local`,password:'ValidPass2026!',role:'admin'})});assert.equal(invalidRole.status,400,'public registration cannot create admin accounts');
const student=await signIn('diya@queueless.com');const staff=await signIn('staff@queueless.com');const teacher=await signIn('teacher@queueless.com');const admin=await signIn('admin@queueless.com');
const denied=await fetch(base+'/admin/data',{headers:{Authorization:`Bearer ${student}`}});assert.equal(denied.status,403,'student cannot access admin data');
const staffMeetingsDenied=await fetch(base+'/meetings',{headers:{Authorization:`Bearer ${staff}`}});assert.equal(staffMeetingsDenied.status,403,'staff cannot read teacher meeting requests');
const studentProfile=(await call('/me',{token:student})).profile;assert.equal(studentProfile.role,'student');
const services=await call('/services',{token:student});const service=services.find(x=>x.name==='Examination Enquiry');assert.ok(service);
const newToken=await call('/queue/tokens',{token:student,method:'POST',body:{serviceId:service.id}});assert.ok(newToken.token_number);
const duplicate=await fetch(base+'/queue/tokens',{method:'POST',headers:{Authorization:`Bearer ${student}`,'Content-Type':'application/json'},body:JSON.stringify({serviceId:service.id})});assert.equal(duplicate.status,400,'duplicate active student token is rejected');
const position=await call(`/queue/tokens/${newToken.id}/position`,{token:student});assert.ok(position.position>=1);
const queue=await call('/staff/overview',{token:staff});const counter=queue.counters.find(x=>x.name==='Exam Counter 1');assert.ok(counter);
const called=await call('/queue/next',{token:staff,method:'POST',body:{counterId:counter.id}});assert.equal(called.status,'called');
await call(`/queue/tokens/${called.id}/start`,{token:staff,method:'POST'});await call(`/queue/tokens/${called.id}/complete`,{token:staff,method:'POST'});
const teachers=await call('/teachers',{token:student});const created=await call('/meetings',{token:student,method:'POST',body:{teacherId:teachers[0].user_id,reason:'Discuss project plan and next steps.',meetingType:'In-person'}});assert.equal(created.status,'pending');
const teacherMeetings=await call('/meetings',{token:teacher});const owned=teacherMeetings.find(m=>m.id===created.id);assert.ok(owned);
const schedule=new Date(Date.now()+86400000).toISOString();await call(`/meetings/${created.id}/action`,{token:teacher,method:'POST',body:{action:'schedule',scheduledAt:schedule,message:'Tomorrow afternoon works.'}});
await call(`/meetings/${created.id}/action`,{token:teacher,method:'POST',body:{action:'start'}});await call(`/meetings/${created.id}/action`,{token:teacher,method:'POST',body:{action:'complete'}});
const updated=(await call('/meetings',{token:student})).find(m=>m.id===created.id);assert.equal(updated.status,'completed');assert.ok((await call('/notifications',{token:student})).length>0);
assert.ok((await call('/admin/data',{token:admin})).users.length>=10);
console.log('QueueLess demo verification passed: registration/login, role access, token generation/position and duplicate prevention, staff call/start/complete, meeting request/schedule/start/complete, notifications, and admin data.');
