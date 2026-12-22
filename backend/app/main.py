
from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import settings
from app.db.session import engine
from app.api.routes.application import router as application_router


# Logging configuration
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


# Application lifespan
@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Job Application Autopilot API started")

    yield

    await engine.dispose()
    logger.info("Database connections closed")


# FastAPI application
app = FastAPI(
    title="Job Application Autopilot API",
    description=(
        "Backend API for Job Application Autopilot. "
        "Manage job applications, resumes, and AI-powered workflows."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# Configure CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Register application routes
app.include_router(
    application_router,
    prefix="/api/v1",
)


# Root endpoint
@app.get("/", tags=["Root"])
async def root():
    return {
        "message": "Job Application Autopilot API",
        "status": "running",
        "version": "1.0.0",
    }


# General health check
@app.get("/api/v1/health", tags=["Health"])
async def health_check():
    return {
        "status": "healthy",
        "service": "job-application-autopilot",
        "version": "1.0.0",
    }


# Database health check
@app.get("/api/v1/health/database", tags=["Database"])
async def database_health():
    try:
        async with engine.connect() as connection:
            await connection.execute(text("SELECT 1"))

        return {
            "status": "healthy",
            "database": "connected",
            "provider": "supabase",
        }

    except SQLAlchemyError as exc:
        logger.exception("Supabase database connection failed")

        raise HTTPException(
            status_code=503,
            detail="Database connection failed",
        ) from exc
