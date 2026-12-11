# QueueLess

QueueLess is a local-first campus queue and student–teacher meeting application. React and Vite provide the responsive dashboard, Express exposes a role-checked REST API, and SQLite stores accounts, queues, meetings, and notifications on the computer running the app. No cloud account is needed.

## Features

- Student registration and sign-in with salted password hashing and role-protected JWT sessions.
- Examination, accounts, library, and administration service directories; persistent queue tokens, estimated positions, cancellation, and history.
- Staff counters can call the next token, start service, and complete active work. Students see queue and meeting changes through four-second polling.
- Searchable teacher directory, meeting requests, teacher availability, accept/schedule/reject/start/complete actions, and stored notifications.
- Admin can inspect users, centres, services, counters, queues, and meetings. The API includes admin endpoints to add users, centres, services, and counters and activate/deactivate accounts.
- Seed/reset scripts provide a complete demonstration dataset.

## Stack and layout

- Frontend: React 18, Vite, JavaScript, Lucide React, CSS design system.
- Backend: Node.js, Express, built-in SQLite and crypto APIs.
- Data file: `backend/database/queueless.sqlite` (created on first backend start).

```text
backend/src/       Express API, SQLite schema, auth, demo seed
frontend/src/      React app, API client, styles
```

## Requirements and installation

Use Node.js 24+ and npm on Windows (QueueLess uses the built-in `node:sqlite` driver). From this directory:

```powershell
npm install
Copy-Item .env.example .env
npm run reset:demo
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`). The API listens at `http://localhost:4000`; `/api/health` reports backend and SQLite status. The database schema is initialized automatically on first API start. Seeding is a separate command and does not run on every restart.

To run services separately, use `npm run dev -w backend` and `npm run dev -w frontend` in separate terminals. For a production frontend bundle use `npm run build`.

To verify the main demonstration flows, start the backend and run `npm run verify:demo` in another terminal. This checks registration, login, role restrictions, queue lifecycle, meeting lifecycle, notifications, and admin data against the local SQLite database.

## Demo credentials

All seeded demo accounts use **`QueueLess2026!`** by default. Set `DEMO_PASSWORD` in `.env` before resetting if you want another password.

| Role | Email |
| --- | --- |
| Admin | `admin@queueless.com` |
| Student | `student@queueless.com` |
| Teacher | `teacher@queueless.com` |
| Staff | `staff@queueless.com` |

Additional accounts: `ananya@queueless.com`, `rohan@queueless.com`, `sana@queueless.com`, `vikram@queueless.com`, `kiran@queueless.com`, and `neha@queueless.com`, plus more students.

## Live demonstration

1. Sign in as the student and open **My queue**. Create a second token if there is no active token, then track its position.
2. In a separate browser profile/window, sign in as `staff@queueless.com`. Call next, start serving, then complete the token. The student view refreshes automatically and receives in-app notifications.
3. As student, open **Meet your teacher**, select a teacher and submit a reason.
4. Sign in as that teacher in another browser profile. Review the request, accept it or schedule a future time, then start and complete the meeting.
5. Sign in as admin to inspect user, centre, queue, and meeting records.

The seeded student begins with an active Examination Section token and a pending request to Dr. Meera Nair. Sessions are stored per tab, so use a fresh tab or browser profile for each role during the demonstration.

## Database and reset

SQLite enables foreign keys and uses transactions for token allocation and meeting creation. The default data file persists across restarts. Run `npm run seed:demo -w backend` to add demo users and data to an empty database. Run `npm run reset:demo` to restore the sample dataset; this explicitly clears the QueueLess database tables, so export the SQLite file first if you want to preserve local changes.

## Troubleshooting

- **`node:sqlite` is unavailable:** install Node.js 24 LTS and restart the terminal.
- **Port already in use:** change `API_PORT` in `.env`; update `VITE_API_URL` if the API port changes.
- **Demo sign-in fails:** run `npm run reset:demo` and use the shared password above.
- **Frontend cannot reach API:** keep both `npm run dev` processes running and check `http://localhost:4000/api/health`.
- **Want a clean database:** stop the backend and run `npm run reset:demo`.

## Security and scope

Passwords are salted scrypt hashes using Node's built-in crypto; JWTs expire after seven days. Backend middleware enforces user roles and ownership on queue, meeting, and admin operations. The package registry was unreachable in this environment, so bcrypt could not be installed; the project uses Node's secure built-in scrypt implementation instead. Demo accounts and the default local JWT secret are for a classroom demo; use your own `JWT_SECRET` and `DEMO_PASSWORD` before exposing the server beyond localhost. Admin management operations are available through `/api/admin/*`; the admin screen supports adding users, centres, services and counters, toggling account access, and reviewing live records.
