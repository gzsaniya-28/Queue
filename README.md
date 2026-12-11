# QueueLess

QueueLess is a campus queue and student–teacher meeting app built with React, Express, and Supabase. It keeps service-centre queues and teacher meeting requests as separate workflows while using the same account and notification system.

## What is included

- Student email/password registration and sign in through Supabase Auth.
- Student queue token creation, live token status, queue position and estimated wait, token history, and cancellation.
- Service-centre and service directory.
- Staff queue overview, assigned counters, calling the next token, and completing service.
- Teacher directory with name search and department filter, profile availability, meeting request creation, and meeting tracking.
- Teacher request handling: schedule, accept now, start, complete, reject, or cancel where permitted.
- In-app notifications and Supabase Realtime subscriptions.
- Responsive student, teacher, and staff dashboards.
- Supabase RLS policies and database functions for token allocation and valid lifecycle transitions.

## Requirements

- Node.js 20 or newer and npm.
- A Supabase project.

## Setup

1. Copy `.env.example` to `.env` in the repository root.
2. Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` from the Supabase project. Use the anon/publishable key for both app clients. Optionally set `FRONTEND_ORIGIN` when serving the API and web app from different origins.
3. Keep `SUPABASE_SERVICE_ROLE_KEY` out of frontend configuration. The running app does not need it: the API verifies each user's access token and uses that token for database requests so RLS remains active. The optional demo-account seeder uses it on the backend only.
4. In Supabase SQL Editor, run `supabase/migrations/202612110001_initial.sql`.
5. In Supabase SQL Editor, run `supabase/seed.sql` to add sample college queues, services, and counters. This is optional and repeatable.
6. For demo logins, add your Supabase **service role key** and a long `DEMO_PASSWORD` to the root `.env` (backend only), then run:

   ```bash
   npm run seed:demo -w backend
   ```

   The login page will offer demo student, admin, and three teacher accounts. They all use the password in `DEMO_PASSWORD`. Only use this seeder on a demo/test Supabase project. The demo student is available for queue-token and meeting examples; the seeded faculty demonstrate different availability states.
7. For your own accounts, registration creates a student profile. After verifying a staff member or teacher, an administrator can promote the profile in Supabase SQL Editor. Example:

   ```sql
   update public.ql_profiles set role = 'teacher', department = 'Computer Science' where id = 'AUTH_USER_UUID';
   insert into public.ql_teacher_profiles(user_id, designation, availability_status)
   values ('AUTH_USER_UUID', 'Assistant Professor', 'unavailable');
   ```

   For staff, set `role = 'staff'` and insert the staff user's UUID and authorized counter UUID into `public.ql_staff_assignments`. Admin promotion uses `role = 'admin'`.
8. Install and start the app:

   ```bash
   npm install
   npm run dev
   ```

   The web app runs at Vite's local URL (normally `http://localhost:5173`) and the API listens on port `4000`.

## Security notes

- Only public Supabase keys belong in the browser. The root `.env` is ignored by Git.
- Role and authorization checks run in the API and database. Registration metadata cannot set a role.
- Sensitive lifecycle operations use `SECURITY DEFINER` functions that verify `auth.uid()`, role, ownership/assignment, and allowed status changes.
- RLS is enabled on every application table. The API sends each user's access token with database queries rather than using a service-role client.
- QueueLess stores its app data in `ql_*` tables to avoid collisions with similarly named tables in an existing Supabase project. The migration attempts to add `ql_queue_tokens`, `ql_meeting_tokens`, and `ql_notifications` to `supabase_realtime` when that publication exists.

## Database model

The migration defines `ql_profiles`, `ql_service_centres`, `ql_services`, `ql_counters`, `ql_counter_services`, `ql_staff_assignments`, `ql_queue_sequences`, `ql_queue_tokens`, `ql_queue_token_history`, `ql_teacher_profiles`, `ql_meeting_sequences`, `ql_meeting_tokens`, `ql_meeting_token_history`, and `ql_notifications`. It does not delete, rename, or change the columns of existing tables.

## API

All authenticated routes are under `/api`. The public health check is `/api/health`. Protected routes expose the current profile, services, queue token operations, teacher directory and availability, meeting requests and lifecycle actions, notifications, and staff overview. See `backend/src/routes.js` for request shapes.
