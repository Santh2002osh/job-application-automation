import uuid

from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Index,
    String,
    Text,
    Uuid,
    func,
    text,
)

from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Application(Base):

    __tablename__ = "applications"

    __table_args__ = (

        # Workflow status validation
        CheckConstraint(
            "workflow_status IN "
            "('received', 'processing', 'completed', 'failed')",
            name="ck_applications_workflow_status",
        ),

        # Application status validation
        CheckConstraint(
            "application_status IN "
            "('draft', 'applied', 'interview', "
            "'offer', 'rejected', 'withdrawn')",
            name="ck_applications_application_status",
        ),

        # Database indexes
        Index(
            "ix_applications_applicant_email",
            "applicant_email",
        ),

        Index(
            "ix_applications_workflow_status",
            "workflow_status",
        ),

        Index(
            "ix_applications_application_status",
            "application_status",
        ),

        Index(
            "ix_applications_created_at",
            "created_at",
        ),
    )

    # Primary key
    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )

    # Applicant information
    applicant_name: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
    )

    applicant_email: Mapped[str] = mapped_column(
        String(320),
        nullable=False,
    )

    # Job information
    company_name: Mapped[str] = mapped_column(
        String(200),
        nullable=False,
    )

    job_role: Mapped[str] = mapped_column(
        String(200),
        nullable=False,
    )

    job_description: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )

    # Supabase Storage information
    resume_storage_path: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
    )

    resume_file_name: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    # AI workflow status
    workflow_status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="received",
        server_default=text("'received'"),
    )

    # Actual job application status
    application_status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="draft",
        server_default=text("'draft'"),
    )

    # Created timestamp
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    # Updated timestamp
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    def __repr__(self) -> str:

        return (
            f"<Application "
            f"id={self.id} "
            f"company={self.company_name!r} "
            f"role={self.job_role!r}>"
        )