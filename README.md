# BriefReady

**From Client Ideas to Successful Project Delivery.**
AI-Powered Client Requirement & Project Development Platform.

## Architecture & Tech Stack
- **Frontend:** React 18, TypeScript (strict), Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod, Recharts, jsPDF, Lucide React.
- **Backend:** Python, FastAPI, Pydantic, SQLAlchemy, Uvicorn, PyJWT.
- **Database:** Supabase PostgreSQL (full 23-table schema + RLS in `database/schema.sql`), with local SQLite fallback for zero-config development.
- **AI:** Google Gemini API (`gemini-2.5-flash` & `text-embedding-004`) with Pydantic-validated structured JSON output and a clearly labelled Demo Mode when `GEMINI_API_KEY` is not set.

---

## Local Development Setup

### 1. Environment Variables
Copy `.env.example` to `.env` (or `backend/.env` and `frontend/.env`):
- Leave `DATABASE_URL=sqlite:///./briefready.db` for local SQLite, or set your Supabase PostgreSQL connection string.
- Add `GEMINI_API_KEY` on the backend to enable live Gemini AI. Without it, BriefReady runs in clearly labelled **Demo AI Mode**.

### 2. Backend (FastAPI)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
API docs are available at `http://localhost:8000/docs`.

### 3. Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

---

## Running Tests
```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```

---

## Deployment

### 1. Supabase Database
1. Create a Supabase project.
2. Open the SQL Editor and run `database/schema.sql` to create all 23 tables, triggers, indexes, and Row Level Security policies.
3. Copy your PostgreSQL pooler connection string into `DATABASE_URL` on Render.

### 2. Backend on Render
1. Connect your GitHub repository to Render.
2. Use `backend/render.yaml` or configure:
   - **Root Directory:** `backend`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
3. Set `SECRET_KEY`, `DATABASE_URL`, `GEMINI_API_KEY`, and `CORS_ORIGINS` (your Vercel URL).

### 3. Frontend on Vercel
1. Import the repository in Vercel and set **Root Directory** to `frontend`.
2. Set `VITE_API_BASE_URL` to `https://<your-render-service>.onrender.com/api`.
3. `frontend/vercel.json` handles SPA client-side routing automatically.

### 4. GitHub Publishing
```bash
git init
git add .
git commit -m "Initial BriefReady full-stack SaaS platform"
git branch -M main
git remote add origin https://github.com/<your-username>/briefready.git
git push -u origin main
```
