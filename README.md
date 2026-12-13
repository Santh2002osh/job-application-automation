# Job Application Autopilot

**Job Application Autopilot** is a full-stack, AI-powered automation platform that streamlines and tracks job applications end to end.

## Overview

When an applicant submits their name, email address, target company, job role, job description, and resume PDF, the system automates the entire pipeline:

1. Extracts text from the uploaded resume PDF.
2. Analyzes the resume against the job description.
3. Computes an AI fit score (0–100) with matching skills, strengths, and skill gaps.
4. Generates a personalized cover letter using **Gemini** as the primary AI provider, with **Groq** and **Claude** as fallbacks.
5. Sends the cover letter via **Gmail**.
6. Logs application details in **Google Sheets**.
7. Schedules a 7-day follow-up reminder in **Google Calendar**.
8. Persists application history in **PostgreSQL**.
9. Displays application statistics and history in a **React + TypeScript** dashboard.

## Technology Stack

- **Frontend:** React.js, TypeScript, Vite, Tailwind CSS, Axios, React Router
- **Backend:** Python, FastAPI, Pydantic, SQLAlchemy, AsyncPG, Alembic, PostgreSQL
- **Automation & AI:** n8n Cloud (Form Trigger & workflows), Gemini API (primary), Groq API & Claude API (fallbacks), Gmail, Google Sheets, Google Calendar
- **Tooling:** Git, GitHub, Postman, VS Code / Antigravity

## Architecture & Principles

- **Separation of Concerns:** Frontend, backend, automation workflows, and database assets live in dedicated top-level directories.
- **Layered Backend Design:**
  - `api/routes/` handles HTTP routing and request/response wiring only.
  - `services/` encapsulates business logic and AI/automation orchestration.
  - `repositories/` isolates PostgreSQL data access.
  - `models/` defines SQLAlchemy ORM entities, kept separate from `schemas/` (Pydantic DTOs).
- **Security:** Secrets and environment variables are excluded from version control via `.gitignore` and documented in `.env.example` templates.

## Project Structure

```text
job-application-autopilot/
├── frontend/                  # React + TypeScript + Vite web dashboard
│   ├── public/                # Static images and icons
│   ├── src/
│   │   ├── assets/            # Bundled styles, fonts, and media
│   │   ├── components/        # Reusable UI components by domain
│   │   ├── pages/             # Route-level page views
│   │   ├── hooks/             # Custom React hooks
│   │   ├── services/          # Axios API clients
│   │   ├── contexts/          # React context providers
│   │   ├── types/             # TypeScript interfaces and types
│   │   ├── utils/             # Frontend helper utilities
│   │   ├── routes/            # Application routing configuration
│   │   └── App.tsx            # Root application component
│   ├── .env.example           # Frontend environment variable template
│   └── package.json           # Frontend dependencies and scripts
├── backend/                   # FastAPI Python backend
│   ├── app/
│   │   ├── api/routes/        # Versioned API route handlers
│   │   ├── core/              # Config, settings, and security setup
│   │   ├── db/                # Database engine and session management
│   │   ├── models/            # SQLAlchemy ORM models
│   │   ├── schemas/           # Pydantic request/response schemas
│   │   ├── services/          # Business logic and external integrations
│   │   ├── repositories/      # Database query and persistence layer
│   │   ├── middleware/        # Custom FastAPI middleware
│   │   ├── utils/             # Shared backend utilities
│   │   ├── dependencies/      # FastAPI dependency injection providers
│   │   └── main.py            # FastAPI application entry point
│   ├── alembic/               # Alembic database migration environment
│   ├── tests/                 # Unit and integration test suites
│   ├── .env.example           # Backend environment variable template
│   └── requirements.txt       # Python package dependencies
├── n8n/                       # n8n Cloud automation assets
│   ├── workflows/             # Exported workflow & error-handler JSONs
│   ├── documentation/         # Workflow diagrams and node documentation
│   └── test-data/             # Sample payloads for workflow testing
├── database/                  # Standalone SQL schemas, migrations, and seeds
├── docs/                      # Architecture, API, DB, n8n, and setup docs
├── scripts/                   # Utility and automation scripts
├── .gitignore                 # Git ignore rules for Python, Node, and secrets
├── LICENSE                    # MIT License
└── README.md                  # Project documentation
```

## Getting Started (Setup Overview)

1. Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`, then populate your local credentials and API keys.
2. Provision PostgreSQL and configure `DATABASE_URL` in `backend/.env`.
3. Install backend dependencies (`pip install -r backend/requirements.txt`) and frontend dependencies (`npm install` inside `frontend/`) when ready to begin implementation.
4. Import the workflows in `n8n/workflows/` into n8n Cloud and connect your Gemini, Groq, Claude, and Google Workspace credentials.
