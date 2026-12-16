
"""create applications table

Revision ID: f6006d9e9fdd
Revises:
Create Date: 2026-12-15 15:09:52.864912
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "f6006d9e9fdd"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""

    op.create_table(
        "applications",
        sa.Column(
            "id",
            sa.Uuid(),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("applicant_name", sa.String(length=150), nullable=False),
        sa.Column("applicant_email", sa.String(length=320), nullable=False),
        sa.Column("company_name", sa.String(length=200), nullable=False),
        sa.Column("job_role", sa.String(length=200), nullable=False),
        sa.Column("job_description", sa.Text(), nullable=False),
        sa.Column("resume_storage_path", sa.String(length=500), nullable=True),
        sa.Column("resume_file_name", sa.String(length=255), nullable=True),
        sa.Column(
            "workflow_status",
            sa.String(length=20),
            server_default=sa.text("'received'"),
            nullable=False,
        ),
        sa.Column(
            "application_status",
            sa.String(length=20),
            server_default=sa.text("'draft'"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "application_status IN "
            "('draft', 'applied', 'interview', 'offer', 'rejected', 'withdrawn')",
            name="ck_applications_application_status",
        ),
        sa.CheckConstraint(
            "workflow_status IN "
            "('received', 'processing', 'completed', 'failed')",
            name="ck_applications_workflow_status",
        ),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_index(
        "ix_applications_applicant_email",
        "applications",
        ["applicant_email"],
        unique=False,
    )

    op.create_index(
        "ix_applications_application_status",
        "applications",
        ["application_status"],
        unique=False,
    )

    op.create_index(
        "ix_applications_created_at",
        "applications",
        ["created_at"],
        unique=False,
    )

    op.create_index(
        "ix_applications_workflow_status",
        "applications",
        ["workflow_status"],
        unique=False,
    )


def downgrade() -> None:
    """Downgrade schema."""

    op.drop_index(
        "ix_applications_workflow_status",
        table_name="applications",
    )

    op.drop_index(
        "ix_applications_created_at",
        table_name="applications",
    )

    op.drop_index(
        "ix_applications_application_status",
        table_name="applications",
    )

    op.drop_index(
        "ix_applications_applicant_email",
        table_name="applications",
    )

    op.drop_table("applications")
