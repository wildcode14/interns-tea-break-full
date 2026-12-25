# Interns Tea Break — Full Working Website

Open to everyone: **Intern/User, College/Provider, Teacher/Mentor, Admin**.
Colleges/providers have a separate dashboard to upload projects. Interns apply, chat, do workspace tasks, earn XP/Skill Passport. Teachers mentor/feedback. Admin sees stats, users, projects and moderation.

## Demo accounts (seeded, change/remove before real launch)
- Admin: `admin@demo.com` / `admin123`
- College/Provider: `college@demo.com` / `demo123`
- Intern: `intern@demo.com` / `demo123`
- Teacher: `teacher@demo.com` / `demo123`

Seed data is demo/public college names only. No LinkedIn/college personal data scraping. Real colleges and interns register themselves and post real projects.

## Run locally (inner folder: interns-tea-break-full)
Backend terminal:
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# Mac/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
Frontend terminal:
```bash
cd web
npm install
npm run dev
```
Open http://localhost:5173

Docker alternative from inner folder:
```bash
docker compose up --build
```
Open http://localhost:5173

## Get your own public link free (no Play Store/App Store, no paid service required)
1. Create empty public GitHub repo `interns-tea-break-full` yourself (no README), push this inner folder.
2. Backend on Render free: render.com → New Web Service → connect repo → Root Directory `backend`, Build `pip install -r requirements.txt`, Start `uvicorn main:app --host 0.0.0.0 --port $PORT`. Or use included `render.yaml` Blueprint.
3. Copy Render API link, e.g. `https://interns-tea-break-api.onrender.com`. Test `/api/health`.
4. Frontend on Vercel free: vercel.com → Add New Project → import repo → Root Directory `web`, Framework Vite, Build `npm run build`, Output `dist`.
5. Vercel Environment Variable: `VITE_API_URL=https://your-render-api.onrender.com`
6. Deploy. Vercel gives your own public website link. Share that link.
7. In Render set `CORS_ORIGINS=https://your-vercel-site.vercel.app` after first deploy, redeploy backend.

Free-tier notes: Render free backend may sleep when idle and SQLite file may reset on redeploy/restart. For permanent real users, move to Postgres (Neon/Supabase free tier) and set DATABASE_URL — backend is structured for that migration; do not store real user data only in free SQLite long-term.

## Env vars
Backend: `PORT`, `CORS_ORIGINS`, `DATABASE_PATH` optional.
Frontend: `VITE_API_URL`.

## Features verified
Auth hashed passwords (PBKDF2), role dashboards, project CRUD, apply/shortlist/accept/reject, chat, tasks + XP, feedback, Skill Passport, leaderboard, admin stats/users/projects moderation.
