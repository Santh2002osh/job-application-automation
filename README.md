# Job Application Autopilot

**Job Application Autopilot** is a full-stack, AI-powered job application tracking and automation platform built with **React + TypeScript**, **FastAPI (Python 3.13)**, **Supabase Cloud PostgreSQL & Storage**, and **n8n**.

---

## Architecture Overview

```mermaid
flowchart LR
    UI["React + Vite Frontend\n(Dashboard, List, New, Details)"] -->|REST + Multipart PDF| API["FastAPI Backend\n(/api/v1)"]
    API -->|SQLAlchemy Async + SSL| DB["Supabase PostgreSQL\n(applications table)"]
    API -->|Private Bucket + Signed URL| Storage["Supabase Storage\n(resumes bucket)"]
    API -->|Webhook + resume_download_url| N8N["n8n Automation\n(AI Analysis, Gmail, Sheets, Calendar)"]
    N8N -->|X-N8N-Secret Callback| API
```

### Key Responsibilities
- **Frontend (`frontend/`)**: Responsive SaaS dashboard for submitting applications, uploading PDF resumes, filtering records, and viewing AI fit scores, strengths, skill gaps, and cover letters.
- **Backend (`backend/`)**: FastAPI service handling CORS, application CRUD, strict PDF validation, private Supabase Storage uploads with temporary signed URLs, Alembic async migrations, and authenticated n8n webhook dispatch/callbacks.
- **Automation (`n8n/`)**: Orchestrates AI resume evaluation, personalized cover letter generation, Gmail outreach, Google Sheets logging, and Google Calendar follow-ups.

---

## Technology Stack

- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS 3, React Router 7, Axios, Lucide React
- **Backend:** Python 3.13, FastAPI, Pydantic v2 & Pydantic Settings, SQLAlchemy 2.1 (Async), AsyncPG, Alembic 1.20, `httpx`, `python-multipart`
- **Database & Storage:** Supabase Cloud PostgreSQL (Session Pooler + SSL) and Supabase Storage (private `resumes` bucket)
- **Testing:** `pytest`, `pytest-asyncio`, `fastapi.testclient`

---

## Repository Structure

```text
job-application-autopilot/
├── backend/
│   ├── alembic/
│   │   ├── versions/          # Database schema migrations
│   │   └── env.py             # Async Alembic environment (Supabase SSL)
│   ├── app/
│   │   ├── api/routes/        # /api/v1/applications/* endpoints
│   │   ├── core/config.py     # Pydantic Settings & SecretStr config
│   │   ├── db/                # DeclarativeBase & async session/engine
│   │   ├── dependencies/      # Callback secret verification (X-N8N-Secret)
│   │   ├── models/            # SQLAlchemy Application ORM model
│   │   ├── schemas/           # Pydantic request/response & callback DTOs
│   │   ├── services/          # CRUD, Supabase Storage, and n8n dispatch
│   │   └── main.py            # FastAPI app, lifespan, CORS, health checks
│   ├── tests/
│   │   ├── unit/              # Config, health, PDF & storage header tests
│   │   └── integration/       # API CRUD, upload, dispatch & callback tests
│   ├── .env.example           # Backend environment template
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/        # Layout, badges, tables, stat cards, PDF upload
│   │   ├── contexts/          # ApplicationsContext (live API state & refresh)
│   │   ├── pages/             # Dashboard, List, New Application, Details
│   │   ├── routes/            # React Router configuration
│   │   ├── services/          # Axios API client & snake/camelCase mappers
│   │   ├── types/             # TypeScript application interfaces
│   │   └── utils/             # Client-side PDF report generator
│   ├── .env.example           # Frontend environment template
│   └── package.json
├── n8n/
│   ├── workflows/             # n8n workflow & error-handler JSON definitions
│   ├── documentation/
│   └── test-data/
├── database/                  # Reference schemas and seeds
├── docs/                      # Architecture, API, DB, and setup notes
└── README.md
```

---

## Prerequisites & Setup

### 1. Supabase Setup
1. Provision a **Supabase Cloud PostgreSQL** database (Session Pooler recommended).
2. Create a **private** Storage bucket named `resumes` (recommended: `application/pdf`, max 10 MB).

### 2. Backend Setup (`backend/`)
1. Create/activate a Python 3.13 virtual environment and install dependencies:
   ```powershell
   cd backend
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   ```
2. Copy `backend/.env.example` to `backend/.env` and configure:
   - **Database**: `SUPABASE_DB_HOST`, `SUPABASE_DB_PORT`, `SUPABASE_DB_NAME`, `SUPABASE_DB_USER`, `SUPABASE_DB_PASSWORD`
   - **CORS**: `CORS_ORIGINS=["http://localhost:5173"]` (supports JSON array or comma-separated origins)
   - **Supabase Storage**: `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (`sb_secret_...`, preferred) or legacy `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_RESUME_BUCKET=resumes`, `SUPABASE_SIGNED_URL_TTL_SECONDS=3600`
   - **n8n Integration**: `N8N_WEBHOOK_URL`, `N8N_API_KEY`, `N8N_CALLBACK_SECRET`, `N8N_REQUEST_TIMEOUT_SECONDS=15.0`
3. Apply database migrations:
   ```powershell
   .\.venv\Scripts\alembic.exe upgrade head
   ```
4. Start the FastAPI server:
   ```powershell
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
   ```

### 3. Frontend Setup (`frontend/`)
1. Install dependencies:
   ```powershell
   cd frontend
   npm.cmd install
   ```
2. Copy `frontend/.env.example` to `frontend/.env` and set:
   ```env
   VITE_APP_NAME=Job Application Autopilot
   VITE_API_BASE_URL=http://localhost:8000/api/v1
   ```
3. Start the Vite dev server:
   ```powershell
   npm.cmd run dev
   ```

---

## Backend API Reference

Base URL: `http://localhost:8000/api/v1`

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Root service status |
| `GET` | `/api/v1/health` | API health check |
| `GET` | `/api/v1/health/database` | Supabase PostgreSQL connectivity check (`SELECT 1`) |
| `GET` | `/api/v1/applications/` | List applications (`skip`, `limit` pagination) |
| `POST` | `/api/v1/applications/` | Create a new application record |
| `GET` | `/api/v1/applications/{id}` | Get application details by UUID |
| `PATCH` | `/api/v1/applications/{id}` | Update applicant/job/application status fields |
| `DELETE` | `/api/v1/applications/{id}` | Delete an application |
| `POST` | `/api/v1/applications/{id}/resume` | Upload PDF (`file` multipart field); validates `.pdf`, `application/pdf`, `%PDF-` signature, `<= 10 MB`; cleans up Storage if DB commit fails |
| `POST` | `/api/v1/applications/{id}/submit-to-n8n` | Generates a temporary signed `resume_download_url` and dispatches to `N8N_WEBHOOK_URL`; sets `workflow_status` & `ai_status` to `"processing"` only on 2xx |
| `POST` | `/api/v1/applications/{id}/n8n-callback` | Protected by `X-N8N-Secret`; updates AI results (`fit_score`, `ai_analysis`, `strengths`, `missing_skills`, `cover_letter`, `ai_status`) and sets `email_status = "sent"` only when `gmail_sent` is `true` |

---

## Frontend Pages

- **Dashboard (`/`)**: Displays Total Applications, Average Job Fit Score, Successful AI Analyses, Emails Sent, and Recent Applications.
- **Applications List (`/applications`)**: Search by applicant, company, or job title, and filter by AI Status and Email Status.
- **New Application (`/applications/new`)**: Validated form with drag-and-drop PDF upload (`<= 10 MB`), automatic upload + n8n dispatch, duplicate-prevention on retry, and graceful handling if n8n is not connected yet.
- **Application Details (`/applications/:id`)**: Displays Job Fit Score, AI Analysis, Strengths, Missing Skills, Personalized Cover Letter (with copy button), Resume PDF info, **Refresh Status** button, and **Download AI Report (PDF)**.

---

## Running Tests & Production Build

### Backend Tests
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend Production Build
```powershell
cd frontend
npm.cmd run build
```

---

## License

This project is licensed under the MIT License — see [LICENSE](LICENSE) for details.
