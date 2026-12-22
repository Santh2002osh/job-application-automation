# Job Application Autopilot

A full-stack application for recording job applications, uploading resumes, dispatching application data to an n8n workflow, and displaying AI analysis results returned by that workflow.

> **Documentation scope:** This guide is based on the repository's current `main` branch files that were inspectable, including `backend/app/main.py`, the application route/schema/model, backend settings and storage/n8n services, the frontend package/configuration and submitted frontend diff, and the root README. The n8n directory is present as `n8n/workflows/`, but the individual workflow JSON contents were not available for inspection here. Workflow-specific node order and exact exported workflow filenames are therefore not asserted.

## Contents

- [Architecture](#architecture)
- [Repository layout](#repository-layout)
- [Prerequisites](#prerequisites)
- [Configuration](#configuration)
- [Local development](#local-development)
- [API summary](#api-summary)
- [Frontend pages](#frontend-pages)
- [Database model and status values](#database-model-and-status-values)
- [Testing and production build](#testing-and-production-build)
- [Implementation notes and configuration caveats](#implementation-notes-and-configuration-caveats)

## Architecture

### Components

| Component | Responsibility |
|---|---|
| React + TypeScript + Vite frontend | Collects application details and a resume PDF; calls the FastAPI API; displays application records and returned AI results. |
| FastAPI backend | Validates requests, implements application CRUD, validates and stores resume PDFs, dispatches work to n8n, and accepts authenticated callbacks. |
| SQLAlchemy Async + Alembic | Models application data and manages PostgreSQL schema migrations. |
| Supabase PostgreSQL | Persists application metadata and AI/workflow result fields. |
| Supabase Storage | Stores resume PDFs in the configured bucket; the backend creates temporary signed download URLs. |
| n8n | Receives application data from the backend and is expected to return analysis/outreach results through the callback endpoint. |
| Google Workspace / AI providers | The repository README and backend `.env.example` reference Gmail, Google Sheets, Google Calendar, Gemini, Groq and Mistral configuration. Their exact node-level implementation should be verified against the imported n8n workflow and n8n credentials. |

### Data flow

1. A user enters applicant name/email, company, role, job description, and selects a PDF in the React application.
2. The frontend creates the application through `POST /api/v1/applications/`.
3. The frontend uploads the PDF to `POST /api/v1/applications/{application_id}/resume`.
4. The backend validates the file and uploads it to the configured Supabase Storage bucket. The application row stores the safe filename and storage path, not the PDF bytes.
5. The frontend asks the backend to dispatch the application using `POST /api/v1/applications/{application_id}/submit-to-n8n`.
6. The backend creates a temporary signed URL for the private resume and sends application metadata plus that URL to the configured n8n webhook.
7. The backend marks workflow and AI status as `processing` after successful dispatch.
8. n8n posts its results to `POST /api/v1/applications/{application_id}/n8n-callback`, including the `X-N8N-Secret` header.
9. The backend validates the callback, updates the application row, and the frontend refreshes the application to display the results.

```mermaid
flowchart TD
    U[Applicant] --> FE[React + TypeScript + Vite]
    FE -->|Create / read / update application| API[FastAPI /api/v1]
    FE -->|Upload PDF| API
    API -->|Async SQLAlchemy| DB[(Supabase PostgreSQL)]
    API -->|Store PDF in private bucket| ST[(Supabase Storage)]
    API -->|Create temporary signed URL| ST
    API -->|Application payload + signed resume URL| N8N[n8n workflow]
    N8N -->|AI / workflow processing and configured integrations| EXT[AI and Google Workspace services]
    N8N -->|POST callback + X-N8N-Secret| API
    API -->|Persist analysis and status| DB
    FE -->|Refresh application| API
```

The diagram describes the backend/frontend integration visible in code. The exact internal n8n node graph and external-service branches depend on the workflow JSON and credentials configured in the n8n instance.

## Repository layout

The root repository listing contains `backend/`, `frontend/`, and `n8n/workflows/`, along with `.gitignore`, `LICENSE`, and `README.md`.

### Backend

```text
backend/
├── app/
│   ├── api/
│   │   └── routes/
│   │       └── application.py
│   ├── core/
│   │   └── config.py
│   ├── db/
│   ├── dependencies/
│   │   └── auth.py
│   ├── models/
│   │   └── application.py
│   ├── schemas/
│   │   └── application.py
│   ├── services/
│   │   ├── n8n.py
│   │   └── storage.py
│   └── main.py
├── alembic/
│   ├── env.py
│   └── versions/
├── tests/
├── .env.example
├── alembic.ini
└── requirements.txt
```

The backend uses a FastAPI application entry point at `backend/app/main.py`. The application router is mounted under `/api/v1`. The backend settings file constructs the PostgreSQL async connection URL from Supabase database host/user/password settings.

### Frontend

```text
frontend/
├── public/
├── src/
│   ├── components/
│   │   ├── applications/
│   │   ├── common/
│   │   ├── dashboard/
│   │   ├── layout/
│   │   └── resume/
│   ├── contexts/
│   ├── pages/
│   ├── routes/
│   ├── services/
│   ├── types/
│   ├── utils/
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── .env.example
├── index.html
├── package.json
├── package-lock.json
├── postcss.config.js
├── tailwind.config.js
└── vite.config.ts
```

### n8n

```text
n8n/
└── workflows/
    └── (workflow export files)
```

Only the `n8n/workflows/` directory was confirmed in the repository listing. Consult that directory in the checked-out repository for the exact workflow export filenames and import those files into your n8n instance.

## Prerequisites

- Python 3.13 (requested project runtime; the inspected `requirements.txt` does not pin a Python minor version).
- Node.js and npm (use a Node.js release supported by the installed Vite version).
- A Supabase project with PostgreSQL database access.
- A **private** Supabase Storage bucket. The backend default bucket name is `resumes`; the name is configurable.
- An n8n instance with a webhook endpoint configured to receive the backend dispatch payload and call the backend callback.
- Credentials for any AI or Google Workspace integrations used by the imported n8n workflow.

## Configuration

Do not copy real credentials into source control. Create local `.env` files from the checked-in example files and populate them locally. Do not commit `.env`.

### Backend environment

Create `backend/.env` from `backend/.env.example`.

The example file currently lists these names:

| Variable | Purpose / notes |
|---|---|
| `APP_NAME` | Application display name. |
| `APP_ENV` | Environment label. |
| `DEBUG` | Debug setting. |
| `API_V1_PREFIX` | Listed in the example; the inspected `main.py` currently mounts the router with the literal `/api/v1` prefix. |
| `CORS_ORIGINS` | Allowed frontend origins; defaults in code to `http://localhost:5173`. Accepts a JSON list or comma-separated string. |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_HOST`, `POSTGRES_PORT`, `DATABASE_URL` | Present in the example template. The inspected settings class does not read these names to build its connection. |
| `GEMINI_API_KEY`, `GROQ_API_KEY`, `MISTERAL_API_KEY` | Listed in the example for AI provider configuration; the inspected backend settings class does not declare these fields. Configure provider credentials in the relevant n8n integration if that is where the workflow uses them. The template spells the third name `MISTERAL_API_KEY`. |
| `N8N_WEBHOOK_URL` | Backend outbound n8n webhook URL. |
| `N8N_API_KEY` | Optional key sent in the `X-N8N-API-KEY` request header when non-empty. |
| `N8N_CALLBACK_SECRET` | Shared secret expected in the callback's `X-N8N-Secret` header. |
| `N8N_REQUEST_TIMEOUT_SECONDS` | n8n dispatch HTTP timeout; default in code is `15.0`. |
| `SUPABASE_URL` | Supabase project URL used by the Storage service. |
| `SUPABASE_SECRET_KEY` | Preferred Storage key name in the inspected Storage service. |
| `SUPABASE_SERVICE_ROLE_KEY` | Legacy/fallback Storage key name in the inspected Storage service. |
| `SUPABASE_RESUME_BUCKET` | Storage bucket name; code default is `resumes`. |
| `SUPABASE_SIGNED_URL_TTL_SECONDS` | Signed URL lifetime in seconds; code default is `3600`. |
| `GOOGLE_SHEETS_ID`, `GMAIL_SENDER_EMAIL`, `GOOGLE_CALENDAR_ID` | Listed in the example; exact usage depends on the n8n workflow and credentials. |

**Required database settings discovered in code:** `backend/app/core/config.py` declares `supabase_db_host`, `supabase_db_user`, and `supabase_db_password` as required settings, with optional/defaulted `supabase_db_port` (5432) and `supabase_db_name` (`postgres`). With the default Pydantic Settings environment-name mapping, set:

```dotenv
SUPABASE_DB_HOST=your-supabase-database-host
SUPABASE_DB_USER=your-database-user
SUPABASE_DB_PASSWORD=your-database-password
SUPABASE_DB_PORT=5432
SUPABASE_DB_NAME=postgres
```

These required `SUPABASE_DB_*` names are **not present** in the current `backend/.env.example`. The `POSTGRES_*` and `DATABASE_URL` lines in that template do not satisfy the inspected `Settings` fields. Update your local `backend/.env` with the names the code actually reads; consider updating `.env.example` in a separate repository change.

For Storage, configure `SUPABASE_URL` and either `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY`. Keep the bucket private. The Storage code prefers `SUPABASE_SECRET_KEY`, then falls back to `SUPABASE_SERVICE_ROLE_KEY`.

### Frontend environment

Create `frontend/.env` from `frontend/.env.example`.

The example currently contains:

```dotenv
VITE_APP_NAME=Job Application Autopilot
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_N8N_WEBHOOK_URL=
```

The inspected Axios client uses `VITE_API_BASE_URL`, defaulting to `http://localhost:8000/api/v1`. Keep n8n credentials and secrets in the backend/n8n environment, not in Vite variables exposed to the browser.

## Local development

Run each component in its own terminal.

### 1. Backend

From the repository root:

```bash
cd backend
python -m venv .venv
```

Activate the environment:

**Windows PowerShell**
```powershell
.venv\Scripts\Activate.ps1
```

**Windows CMD**
```bat
.venv\Scripts\activate.bat
```

**macOS / Linux**
```bash
source .venv/bin/activate
```

Install dependencies and configure the environment:

```bash
pip install -r requirements.txt
```

Create `backend/.env` from `.env.example`, then populate the required `SUPABASE_DB_*`, Supabase Storage, CORS, and n8n settings described above.

Start the API from the `backend/` directory:

```bash
uvicorn app.main:app --reload
```

The local API base URL used by the frontend is `http://localhost:8000/api/v1`.

### 2. Database migrations

Run Alembic from the `backend/` directory, where `alembic.ini` is located:

```bash
alembic upgrade head
```

This applies all migrations present in `backend/alembic/versions/` to the configured database. Back up important data and verify the target database before applying migrations.

### 3. Frontend

In a second terminal, from the repository root:

```bash
cd frontend
npm install
```

Create `frontend/.env` from `.env.example` and set `VITE_API_BASE_URL` if the backend is not running at the default local URL.

Start the Vite development server:

```bash
npm run dev
```

The frontend package defines `dev`, `build`, `lint`, and `preview` scripts. Vite normally prints the local development URL in the terminal.

### 4. n8n

Open your n8n instance and import the workflow export file(s) present in `n8n/workflows/`. Configure the webhook trigger URL and the credentials required by the actual workflow nodes. Set the backend's `N8N_WEBHOOK_URL` to the n8n production webhook URL.

For callbacks, configure the workflow to send the result to:

```text
POST {BACKEND_BASE_URL}/api/v1/applications/{application_id}/n8n-callback
```

Include the shared secret as the `X-N8N-Secret` header. The callback secret configured in n8n must match `N8N_CALLBACK_SECRET` in the backend environment.

The backend dispatch payload contains:

- `application_id`
- `applicant_name`
- `applicant_email`
- `company_name`
- `job_role`
- `job_description`
- `resume_file_name`
- `resume_storage_path`
- `resume_download_url` (temporary signed URL)

## API summary

The complete endpoint table and payload notes are in [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md).

All application routes are mounted below `/api/v1` and use the `/applications` router prefix.

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/` | Root API information. |
| `GET` | `/api/v1/health` | API process health. |
| `GET` | `/api/v1/health/database` | Database connectivity check. |
| `POST` | `/api/v1/applications/` | Create an application. |
| `GET` | `/api/v1/applications/` | List applications (`skip`, `limit`). |
| `GET` | `/api/v1/applications/{application_id}` | Retrieve one application. |
| `PATCH` | `/api/v1/applications/{application_id}` | Update application fields. |
| `DELETE` | `/api/v1/applications/{application_id}` | Delete an application. |
| `POST` | `/api/v1/applications/{application_id}/resume` | Validate and upload a resume PDF. |
| `POST` | `/api/v1/applications/{application_id}/submit-to-n8n` | Dispatch application to n8n. |
| `POST` | `/api/v1/applications/{application_id}/n8n-callback` | Receive authenticated n8n results. |

## Frontend pages

The frontend route definitions include:

| Route | Page | Functionality |
|---|---|---|
| `/` | Dashboard | Shows total applications, average fit score, successful AI analyses, emails sent, and recent applications. |
| `/applications` | Applications List | Lists applications and supports text search plus AI-status and email-status filters. |
| `/applications/new` | New Application | Collects applicant/job details, validates a selected PDF in the browser, creates the application, uploads the resume, and requests n8n dispatch. |
| `/applications/:id` | Application Details | Shows job/applicant details, AI status, fit score, analysis, strengths, missing skills, cover letter, resume metadata, and a refresh action. |

The Application Details page includes a browser-generated PDF report download for completed AI results. The inspected implementation describes this report generation as client-side; it should not be documented as a backend report-generation endpoint.

## Database model and status values

The SQLAlchemy model uses the `applications` table.

Key fields include:

- Identity and applicant data: `id`, `applicant_name`, `applicant_email`.
- Job data: `company_name`, `job_role`, `job_description`.
- Resume metadata: `resume_storage_path`, `resume_file_name`.
- Workflow/application state: `workflow_status`, `application_status`.
- AI output: `fit_score`, `ai_analysis`, `strengths`, `missing_skills`, `cover_letter`, `ai_status`.
- Outreach/report metadata: `email_status`, `report_storage_path`.
- Timestamps: `created_at`, `updated_at`.

Status values declared in the backend schemas:

- `workflow_status`: `received`, `processing`, `completed`, `failed`.
- `application_status`: `draft`, `applied`, `interview`, `offer`, `rejected`, `withdrawn`.
- `ai_status`: `pending`, `processing`, `completed`, `failed`.
- `email_status`: `not_sent`, `queued`, `sent`, `failed`.

The fit score is nullable and constrained to the range 0–100. `strengths` and `missing_skills` are arrays stored as JSON/JSONB.

## Testing and production build

### Backend tests

From `backend/`, with the virtual environment activated:

```bash
pytest
```

For verbose output:

```bash
pytest -v
```

The repository includes a `backend/tests/` directory. The actual collected tests depend on the checked-out branch and installed test dependencies.

### Frontend production build

From `frontend/`:

```bash
npm run build
```

The package's build script runs TypeScript project build (`tsc -b`) followed by `vite build`.

Optional frontend lint:

```bash
npm run lint
```

Preview a production build locally:

```bash
npm run preview
```

## Implementation notes and configuration caveats

1. **Database environment-name mismatch:** `backend/app/core/config.py` requires `SUPABASE_DB_HOST`, `SUPABASE_DB_USER`, and `SUPABASE_DB_PASSWORD`, while the current backend `.env.example` lists `POSTGRES_*` and `DATABASE_URL`. The required `SUPABASE_DB_*` names must be added to the local environment for startup.
2. **Storage credentials:** The Storage helper reads `SUPABASE_SECRET_KEY` first and falls back to `SUPABASE_SERVICE_ROLE_KEY`. Keep either key private and never put it in a `VITE_*` variable.
3. **Callback security:** The callback fails closed with `503` if the callback secret is not configured and returns `401` for a missing/incorrect header.
4. **n8n dispatch:** The backend sends `X-N8N-API-KEY` only when a non-empty `N8N_API_KEY` is configured. Dispatch timeout maps to `504`; HTTP status and request failures map to `502`.
5. **Frontend diff review:** The frontend pull-request diff previously inspected contained an early `return null` in `frontend/src/App.tsx` before the provider/routes render. If that line remains in the merged branch, the app will render a blank page. Remove it before release.
6. **Runtime version pin:** Python 3.13 is listed as the target prerequisite for this setup, but the inspected backend dependency file does not itself pin a Python minor version.
7. **n8n workflow detail:** The root README describes AI and Google Workspace automation, and the repository contains `n8n/workflows/`. Verify the actual exported workflow nodes and credentials in the checked-out JSON before relying on a particular provider or node sequence.
