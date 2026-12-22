
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.dependencies.auth import verify_n8n_callback
from app.schemas.application import (
    ApplicationCreate,
    ApplicationResponse,
    ApplicationUpdate,
    N8nCallbackPayload,
    N8nTriggerResponse,
    ResumeUploadResponse,
)
from app.services.application import (
    create_application,
    delete_application,
    get_all_applications,
    get_application_by_id,
    update_application,
)
from app.services.n8n import trigger_n8n_workflow
from app.services.storage import (
    build_safe_storage_path,
    create_signed_resume_url,
    delete_resume_from_supabase,
    sanitize_filename,
    upload_resume_to_supabase,
    validate_pdf_upload,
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


@router.post(
    "/{application_id}/resume",
    response_model=ResumeUploadResponse,
    status_code=status.HTTP_200_OK,
)
async def upload_resume_endpoint(
    application_id: UUID,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
):
    """Validate and upload a resume PDF to private Supabase Storage."""
    application = await get_application_by_id(db=db, application_id=application_id)
    if application is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )

    content = await validate_pdf_upload(file)
    safe_name = sanitize_filename(file.filename)
    storage_path = build_safe_storage_path(application_id)

    await upload_resume_to_supabase(storage_path=storage_path, content=content)

    try:
        application.resume_storage_path = storage_path
        application.resume_file_name = safe_name
        await db.commit()
        await db.refresh(application)
    except Exception as exc:
        await db.rollback()
        await delete_resume_from_supabase(storage_path)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save resume metadata after upload.",
        ) from exc

    return ResumeUploadResponse(
        application_id=application.id,
        resume_file_name=safe_name,
        resume_storage_path=storage_path,
        file_size_bytes=len(content),
    )


@router.post(
    "/{application_id}/submit-to-n8n",
    response_model=N8nTriggerResponse,
    status_code=status.HTTP_200_OK,
)
async def submit_to_n8n_endpoint(
    application_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Generate a temporary signed resume URL and dispatch the application to n8n."""
    application = await get_application_by_id(db=db, application_id=application_id)
    if application is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )

    if not application.resume_storage_path:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Resume PDF must be uploaded before submitting to n8n.",
        )

    resume_download_url = await create_signed_resume_url(
        storage_path=application.resume_storage_path
    )
    await trigger_n8n_workflow(
        application=application,
        resume_download_url=resume_download_url,
    )

    try:
        application.workflow_status = "processing"
        application.ai_status = "processing"
        await db.commit()
        await db.refresh(application)
    except Exception as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="n8n dispatch succeeded but updating status failed.",
        ) from exc

    return N8nTriggerResponse(
        application_id=application.id,
        workflow_status=application.workflow_status,
        ai_status=application.ai_status,
        message="Application dispatched to n8n workflow.",
    )


@router.post(
    "/{application_id}/n8n-callback",
    response_model=ApplicationResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(verify_n8n_callback)],
)
async def n8n_callback_endpoint(
    application_id: UUID,
    payload: N8nCallbackPayload,
    db: AsyncSession = Depends(get_db),
):
    """Receive AI results and email confirmation from n8n."""
    application = await get_application_by_id(db=db, application_id=application_id)
    if application is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )

    if payload.gmail_sent:
        resolved_email_status = "sent"
    elif payload.email_status in ("queued", "failed", "not_sent"):
        resolved_email_status = payload.email_status
    else:
        resolved_email_status = "not_sent"

    try:
        application.fit_score = payload.fit_score
        application.ai_analysis = payload.ai_analysis
        application.strengths = payload.strengths
        application.missing_skills = payload.missing_skills
        application.cover_letter = payload.cover_letter
        application.ai_status = payload.ai_status
        application.workflow_status = payload.ai_status
        application.email_status = resolved_email_status
        if payload.report_storage_path is not None:
            application.report_storage_path = payload.report_storage_path

        await db.commit()
        await db.refresh(application)
        return application
    except Exception as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to persist n8n callback results.",
        ) from exc
