
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.application import Application
from app.schemas.application import ApplicationCreate, ApplicationUpdate


async def create_application(
    db: AsyncSession,
    application_data: ApplicationCreate,
) -> Application:
    application = Application(**application_data.model_dump())

    try:
        db.add(application)
        await db.commit()
        await db.refresh(application)
        return application
    except Exception:
        await db.rollback()
        raise


async def get_all_applications(
    db: AsyncSession,
    skip: int = 0,
    limit: int = 20,
) -> list[Application]:
    query = (
        select(Application)
        .order_by(Application.created_at.desc())
        .offset(skip)
        .limit(limit)
    )

    result = await db.execute(query)
    return list(result.scalars().all())


async def get_application_by_id(
    db: AsyncSession,
    application_id: UUID,
) -> Application | None:
    query = select(Application).where(
        Application.id == application_id
    )

    result = await db.execute(query)
    return result.scalar_one_or_none()


async def update_application(
    db: AsyncSession,
    application: Application,
    update_data: ApplicationUpdate,
) -> Application:
    update_values = update_data.model_dump(exclude_unset=True)

    non_nullable_fields = {
        "applicant_name",
        "applicant_email",
        "company_name",
        "job_role",
        "job_description",
        "workflow_status",
        "application_status",
    }

    for field, value in update_values.items():
        if field in non_nullable_fields and value is None:
            raise ValueError(f"{field} cannot be null")

    try:
        for field, value in update_values.items():
            setattr(application, field, value)

        await db.commit()
        await db.refresh(application)
        return application

    except Exception:
        await db.rollback()
        raise


async def delete_application(
    db: AsyncSession,
    application: Application,
) -> None:
    try:
        await db.delete(application)
        await db.commit()

    except Exception:
        await db.rollback()
        raise
