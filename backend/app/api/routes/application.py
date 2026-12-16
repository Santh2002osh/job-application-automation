
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.schemas.application import (
    ApplicationCreate,
    ApplicationResponse,
    ApplicationUpdate,
)
from app.services.application import (
    create_application,
    delete_application,
    get_all_applications,
    get_application_by_id,
    update_application,
)


router = APIRouter(
    prefix="/applications",
    tags=["Applications"],
)


@router.post(
    "/",
    response_model=ApplicationResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_application_endpoint(
    application_data: ApplicationCreate,
    db: AsyncSession = Depends(get_db),
):
    """Create a new job application."""
    return await create_application(db, application_data)


@router.get(
    "/",
    response_model=list[ApplicationResponse],
    status_code=status.HTTP_200_OK,
)
async def get_applications_endpoint(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve all job applications with pagination."""
    return await get_all_applications(
        db=db,
        skip=skip,
        limit=limit,
    )


@router.get(
    "/{application_id}",
    response_model=ApplicationResponse,
    status_code=status.HTTP_200_OK,
)
async def get_application_endpoint(
    application_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Retrieve a job application by its UUID."""
    application = await get_application_by_id(
        db=db,
        application_id=application_id,
    )

    if application is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )

    return application


@router.patch(
    "/{application_id}",
    response_model=ApplicationResponse,
    status_code=status.HTTP_200_OK,
)
async def update_application_endpoint(
    application_id: UUID,
    update_data: ApplicationUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update an existing job application."""
    application = await get_application_by_id(
        db=db,
        application_id=application_id,
    )

    if application is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )

    try:
        return await update_application(
            db=db,
            application=application,
            update_data=update_data,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc


@router.delete(
    "/{application_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_application_endpoint(
    application_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Delete a job application."""
    application = await get_application_by_id(
        db=db,
        application_id=application_id,
    )

    if application is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )

    await delete_application(
        db=db,
        application=application,
    )

    return Response(status_code=status.HTTP_204_NO_CONTENT)
