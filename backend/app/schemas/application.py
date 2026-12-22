from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


WorkflowStatus = Literal[
    "received",
    "processing",
    "completed",
    "failed",
]

ApplicationStatus = Literal[
    "draft",
    "applied",
    "interview",
    "offer",
    "rejected",
    "withdrawn",
]

AIStatus = Literal[
    "pending",
    "processing",
    "completed",
    "failed",
]

EmailStatus = Literal[
    "not_sent",
    "queued",
    "sent",
    "failed",
]


class ApplicationCreate(BaseModel):
    applicant_name: str = Field(min_length=2, max_length=150)
    applicant_email: str = Field(min_length=5, max_length=320)
    company_name: str = Field(min_length=1, max_length=200)
    job_role: str = Field(min_length=1, max_length=200)
    job_description: str = Field(min_length=1)

    resume_storage_path: str | None = None
    resume_file_name: str | None = None


class ApplicationUpdate(BaseModel):
    applicant_name: str | None = Field(default=None, max_length=150)
    applicant_email: str | None = Field(default=None, max_length=320)
    company_name: str | None = Field(default=None, max_length=200)
    job_role: str | None = Field(default=None, max_length=200)
    job_description: str | None = None

    resume_storage_path: str | None = None
    resume_file_name: str | None = None

    workflow_status: WorkflowStatus | None = None
    application_status: ApplicationStatus | None = None


class ApplicationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    applicant_name: str
    applicant_email: str
    company_name: str
    job_role: str
    job_description: str

    resume_storage_path: str | None
    resume_file_name: str | None

    workflow_status: WorkflowStatus
    application_status: ApplicationStatus

    fit_score: int | None = None
    ai_analysis: str | None = None
    strengths: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)
    cover_letter: str | None = None
    ai_status: AIStatus = "pending"
    email_status: EmailStatus = "not_sent"
    report_storage_path: str | None = None

    created_at: datetime
    updated_at: datetime


class ResumeUploadResponse(BaseModel):
    application_id: UUID
    resume_file_name: str
    resume_storage_path: str
    file_size_bytes: int


class N8nTriggerResponse(BaseModel):
    application_id: UUID
    workflow_status: WorkflowStatus
    ai_status: AIStatus
    message: str


class N8nCallbackPayload(BaseModel):
    fit_score: int | None = Field(default=None, ge=0, le=100)
    ai_analysis: str | None = None
    strengths: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)
    cover_letter: str | None = None
    ai_status: Literal["completed", "failed"]
    gmail_sent: bool = False
    email_status: EmailStatus | None = None
    report_storage_path: str | None = Field(default=None, max_length=500)
