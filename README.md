# WebbeaCRM

CRM for a digital agency: **React + Vite + Tailwind** frontend, **Node/Express + Prisma** backend, **PostgreSQL** database.

## Business flow (and sidebar order)
`Enquiry → Client → Quotation → Payment`, then delivery: `Client Work → Tasks → Work Reports`.
Extras: Social Media planner + client Credentials vault (Marketing), Calendar + Attendance (Team), Users / Roles / Activity Log (Admin).

An enquiry can be turned into a client with one click (**Convert to client** on the Enquiries page).

## Roles & permissions
Permissions are `module:view|create|edit|delete`, enforced **on the server** for every module API (the sidebar only hides links).
Admin can edit any role on *Roles & Permissions*; edits survive redeploys (the seed only applies defaults when a role is first created).

| Role | Default access |
|------|----------------|
| admin | Everything |
| manager | Everything except Users and Roles |
| employee | Tasks (own), works, reports, enquiries, clients, client works, social media, calendar, attendance. No dashboard — lands on Tasks |
| accountant | Dashboard, payments, quotations, products, clients, attendance, calendar |

Built-in role names (`admin`, `manager`, `employee`, `accountant`) cannot be renamed. The last active admin cannot be deleted/deactivated.

## Local setup
Requires Node 22+ and PostgreSQL 14+.
```bash
createdb webbeacrm
cp backend/.env.example backend/.env      # set DATABASE_URL, JWT_SECRET, CREDENTIAL_SECRET
npm run setup                             # install, prisma generate, migrate, seed
npm run dev:backend                       # http://localhost:5000
npm run dev:frontend                      # http://localhost:3000 (proxies /api to :5000)
```
Seed creates the admin user from `ADMIN_EMAIL` / `ADMIN_PASSWORD` (default `admin@webbeacrm.com` / `admin123` — change it).
Set `SEED_DEMO_USERS=true` in dev to also get `manager@`, `employee@`, `accountant@webbeacrm.com` (passwords `manager123`, `employee123`, `accountant123`).

## Docker / production
```bash
cp .env.example .env     # set real secrets first
docker compose up -d --build
```
- Frontend container (nginx) serves the SPA and proxies `/api` and `/uploads` to the backend; published on `127.0.0.1:3030`, backend on `127.0.0.1:3031`.
- The backend runs `prisma db push` then the seed on every start.
- **Never change `CREDENTIAL_SECRET` after saving client credentials** — they would become unreadable.
- Optional: import `n8n_workflow_enquiry.json` into n8n; the CRM posts enquiry events to `N8N_ENQUIRY_WEBHOOK_URL`.
