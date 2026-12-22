"""add ai result fields to applications

Revision ID: a1b2c3d4e5f6
Revises: f6006d9e9fdd
Create Date: 2026-12-21 22:45:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = 'a1b2c3d4e5f6'
down_revision: Union[str, Sequence[str], None] = 'f6006d9e9fdd'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add AI analysis, outreach, and report metadata columns to applications."""
    op.add_column('applications', sa.Column('fit_score', sa.Integer(), nullable=True))
    op.add_column('applications', sa.Column('ai_analysis', sa.Text(), nullable=True))
    op.add_column(
        'applications',
        sa.Column(
            'strengths',
            sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), 'postgresql'),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
    )
    op.add_column(
        'applications',
        sa.Column(
            'missing_skills',
            sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), 'postgresql'),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
    )
    op.add_column('applications', sa.Column('cover_letter', sa.Text(), nullable=True))
    op.add_column(
        'applications',
        sa.Column(
            'ai_status',
            sa.String(length=20),
            server_default=sa.text("'pending'"),
            nullable=False,
        ),
    )
    op.add_column(
        'applications',
        sa.Column(
            'email_status',
            sa.String(length=20),
            server_default=sa.text("'not_sent'"),
            nullable=False,
        ),
    )
    op.add_column('applications', sa.Column('report_storage_path', sa.String(length=500), nullable=True))

    op.create_check_constraint(
        'ck_applications_ai_status',
        'applications',
        "ai_status IN ('pending', 'processing', 'completed', 'failed')",
    )
    op.create_check_constraint(
        'ck_applications_email_status',
        'applications',
        "email_status IN ('not_sent', 'queued', 'sent', 'failed')",
    )
    op.create_check_constraint(
        'ck_applications_fit_score_range',
        'applications',
        'fit_score IS NULL OR (fit_score >= 0 AND fit_score <= 100)',
    )


def downgrade() -> None:
    """Remove AI analysis, outreach, and report metadata columns from applications."""
    op.drop_constraint('ck_applications_fit_score_range', 'applications', type_='check')
    op.drop_constraint('ck_applications_email_status', 'applications', type_='check')
    op.drop_constraint('ck_applications_ai_status', 'applications', type_='check')

    op.drop_column('applications', 'report_storage_path')
    op.drop_column('applications', 'email_status')
    op.drop_column('applications', 'ai_status')
    op.drop_column('applications', 'cover_letter')
    op.drop_column('applications', 'missing_skills')
    op.drop_column('applications', 'strengths')
    op.drop_column('applications', 'ai_analysis')
    op.drop_column('applications', 'fit_score')
