import './config.js';
import { db } from './database.js';
import { hashPassword } from './password.js';
const password=process.env.DEMO_PASSWORD||'QueueLess2026!';
const seed=db.transaction(()=>{
 db.exec('DELETE FROM notifications; DELETE FROM meeting_requests; DELETE FROM queue_tokens; DELETE FROM counters; DELETE FROM queue_sequences; DELETE FROM services; DELETE FROM service_centres; DELETE FROM users; DELETE FROM meeting_sequences;');
 const addUser=db.prepare('INSERT INTO users(name,email,password_hash,role,department,usn,designation,availability) VALUES(?,?,?,?,?,?,?,?)');
 const ids={};
 const people=[
 ['admin','QueueLess Admin','admin@queueless.com','admin','Administration',null,null,'unavailable'],
 ['student','Aarav Sharma','student@queueless.com','student','Computer Science','1XX23CS001',null,'unavailable'],
 ['student2','Ananya Rao','ananya@queueless.com','student','Electronics','1XX23EC014',null,'unavailable'],
 ['teacher','Dr. Meera Nair','teacher@queueless.com','teacher','Computer Science',null,'Associate Professor','available'],
 ['teacher2','Prof. Rohan Iyer','rohan@queueless.com','teacher','Electronics',null,'Assistant Professor','busy'],
 ['teacher3','Dr. Sana Kulkarni','sana@queueless.com','teacher','Mechanical',null,'Professor','in_class'],
 ['teacher4','Dr. Vikram Das','vikram@queueless.com','teacher','Mathematics',null,'Associate Professor','available'],
 ['staff','Priya Menon','staff@queueless.com','staff','Administration',null,'Examination Assistant','available'],
 ['staff2','Kiran Rao','kiran@queueless.com','staff','Accounts',null,'Office Assistant','available'],
 ['staff3','Neha Shah','neha@queueless.com','staff','Library',null,'Librarian','available'],
 ['student3','Kabir Joshi','kabir@queueless.com','student','Mechanical','1XX23ME027',null,'unavailable'],
 ['student4','Diya Patel','diya@queueless.com','student','Mathematics','1XX23MA030',null,'unavailable'],
 ['student5','Ishaan Rao','ishaan@queueless.com','student','Computer Science','1XX23CS044',null,'unavailable'],
 ['student6','Mira Thomas','mira@queueless.com','student','Electronics','1XX23EC051',null,'unavailable'],
 ['student7','Arjun Nair','arjun@queueless.com','student','Mechanical','1XX23ME063',null,'unavailable'],
 ];
 for(const p of people){const id=addUser.run(p[1],p[2],hashPassword(password),p[3],p[4],p[5],p[6],p[7]).lastInsertRowid;ids[p[0]]=id;}
 const centre=db.prepare('INSERT INTO service_centres(name,description,location) VALUES(?,?,?)');
 const centres={exam:centre.run('Examination Section','Exam forms, hall tickets and transcripts','Admin Block · Ground Floor').lastInsertRowid,accounts:centre.run('Accounts Section','Fee payments and scholarship support','Admin Block · First Floor').lastInsertRowid,library:centre.run('Central Library','Membership and circulation desk','Learning Commons').lastInsertRowid,admin:centre.run('Administration Office','Certificates and student records','Admin Block · Ground Floor').lastInsertRowid};
 const svc=db.prepare('INSERT INTO services(name,centre_id,average_service_minutes) VALUES(?,?,?)');
 const services={exam:svc.run('Examination Enquiry',centres.exam,8).lastInsertRowid,transcript:svc.run('Transcript Request',centres.exam,12).lastInsertRowid,fees:svc.run('Fee Payment Support',centres.accounts,7).lastInsertRowid,scholarship:svc.run('Scholarship Enquiry',centres.accounts,10).lastInsertRowid,borrow:svc.run('Book Borrowing',centres.library,4).lastInsertRowid,certificate:svc.run('Bonafide Certificate',centres.admin,6).lastInsertRowid};
 const counter=db.prepare('INSERT INTO counters(name,centre_id,assigned_staff_id) VALUES(?,?,?)');
 const counters={exam:counter.run('Exam Counter 1',centres.exam,ids.staff).lastInsertRowid,accounts:counter.run('Accounts Counter 1',centres.accounts,ids.staff2).lastInsertRowid,library:counter.run('Library Desk',centres.library,ids.staff3).lastInsertRowid,admin:counter.run('Admin Counter 1',centres.admin,ids.staff).lastInsertRowid};
 const past=new Date(Date.now()-35*60000).toISOString().replace('T',' ').slice(0,19);
 const queue=db.prepare('INSERT INTO queue_tokens(token_number,student_id,service_id,counter_id,status,created_at,updated_at) VALUES(?,?,?,?,?,?,CURRENT_TIMESTAMP)');
 queue.run('EX-014',ids.student,services.exam,counters.exam,'waiting',past);queue.run('EX-015',ids.student2,services.exam,counters.exam,'waiting',new Date(Date.now()-20*60000).toISOString().replace('T',' ').slice(0,19));queue.run('AC-008',ids.student3,services.fees,counters.accounts,'called',past);queue.run('LB-021',ids.student4,services.borrow,counters.library,'completed',past);queue.run('AD-006',ids.student5,services.certificate,counters.admin,'completed',past);
 const meeting=db.prepare('INSERT INTO meeting_requests(meeting_token,student_id,teacher_id,reason,meeting_type,scheduled_at,status,teacher_response) VALUES(?,?,?,?,?,?,?,?)');
 const time=new Date(Date.now()+2*86400000).toISOString();meeting.run('MT-DEMO-001',ids.student,ids.teacher,'Could we discuss my final year project proposal and research direction?','In-person',null,'pending',null);meeting.run('MT-DEMO-002',ids.student2,ids.teacher,'I would like some guidance on the upcoming lab assessment.','Online',time,'scheduled','Thursday at 11:00 AM works well.');meeting.run('MT-DEMO-003',ids.student3,ids.teacher2,'I need advice about selecting an elective course.','In-person',null,'completed','Discussed course options after class.');
 const notice=db.prepare('INSERT INTO notifications(user_id,title,message,is_read) VALUES(?,?,?,?)');notice.run(ids.student,'Queue token created','EX-014 · Examination Enquiry is waiting at position 1.',0);notice.run(ids.student,'Meeting request sent','MT-DEMO-001 was sent to Dr. Meera Nair.',0);notice.run(ids.student2,'Meeting scheduled','Your meeting is scheduled for '+new Date(time).toLocaleString(),1);notice.run(ids.staff,'Queue ready','There are students waiting at Exam Counter 1.',0);notice.run(ids.teacher,'New meeting request','Aarav Sharma requested a meeting.',0);
});
seed();console.log(`Demo database ready. Shared password: ${password}`);
