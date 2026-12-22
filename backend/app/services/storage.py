import logging
from pathlib import Path
import re
from uuid import UUID, uuid4

from fastapi import HTTPException, UploadFile, status
import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

MAX_RESUME_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB
PDF_MAGIC_SIGNATURE = b"%PDF-"


def sanitize_filename(filename: str | None) -> str:
    """Return a safe PDF filename without directory traversal characters."""
    raw_name = Path(filename or "resume.pdf").name
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", raw_name).strip("._")
    if not cleaned:
        cleaned = "resume.pdf"
    if not cleaned.lower().endswith(".pdf"):
        cleaned = f"{cleaned}.pdf"
    return cleaned[:255]


def build_safe_storage_path(application_id: UUID) -> str:
    """Build a collision-free storage path inside the private resumes bucket."""
    return f"applications/{application_id}/{uuid4().hex}.pdf"


async def validate_pdf_upload(file: UploadFile) -> bytes:
    """Validate PDF extension, MIME type, size <= 10 MB, and %PDF- signature."""
    filename = (file.filename or "").lower()
    if not filename.endswith(".pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only .pdf files are allowed.",
        )

    if not file.content_type or file.content_type.lower() != "application/pdf":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid content type. Expected application/pdf.",
        )

    content = await file.read(MAX_RESUME_SIZE_BYTES + 1)
    if len(content) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded PDF file is empty.",
        )

    if len(content) > MAX_RESUME_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Resume PDF exceeds the 10 MB maximum size limit.",
        )

    if not content.startswith(PDF_MAGIC_SIGNATURE):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid PDF file signature.",
        )

    return content


def _get_supabase_storage_headers() -> tuple[str, str, dict[str, str]]:
    secret_key = (
        settings.supabase_secret_key.get_secret_value().strip()
        if settings.supabase_secret_key is not None
        else ""
    )
    legacy_key = (
        settings.supabase_service_role_key.get_secret_value().strip()
        if settings.supabase_service_role_key is not None
        else ""
    )
    active_key = secret_key or legacy_key

    if not settings.supabase_url or not active_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase Storage is not configured.",
        )

    if active_key.startswith("sb_secret_"):
        headers = {"apikey": active_key}
    else:
        headers = {
            "Authorization": f"Bearer {active_key}",
            "apikey": active_key,
        }
    return settings.supabase_url, settings.supabase_resume_bucket, headers


async def upload_resume_to_supabase(storage_path: str, content: bytes) -> str:
    """Upload a validated PDF to the private Supabase Storage bucket."""
    supabase_url, bucket, headers = _get_supabase_storage_headers()
    upload_url = f"{supabase_url}/storage/v1/object/{bucket}/{storage_path}"

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.post(
                upload_url,
                headers={
                    **headers,
                    "Content-Type": "application/pdf",
                    "x-upsert": "true",
                },
                content=content,
            )
            response.raise_for_status()
    except httpx.TimeoutException as exc:
        logger.error("Supabase Storage upload timed out for path %s", storage_path)
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Resume storage upload timed out.",
        ) from exc
    except httpx.HTTPError as exc:
        logger.error("Supabase Storage upload failed for path %s", storage_path)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to upload resume to storage.",
        ) from exc

    return storage_path


async def delete_resume_from_supabase(storage_path: str) -> None:
    """Best-effort cleanup of an uploaded object if the DB transaction fails."""
    try:
        supabase_url, bucket, headers = _get_supabase_storage_headers()
        delete_url = f"{supabase_url}/storage/v1/object/{bucket}/{storage_path}"
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.delete(delete_url, headers=headers)
            response.raise_for_status()
    except Exception:
        logger.warning(
            "Best-effort Supabase Storage cleanup failed for path %s",
            storage_path,
        )


async def create_signed_resume_url(
    storage_path: str,
    expires_in: int | None = None,
) -> str:
    """Generate a temporary signed download URL for a private Supabase resume."""
    supabase_url, bucket, headers = _get_supabase_storage_headers()
    ttl = expires_in or settings.supabase_signed_url_ttl_seconds
    sign_url = f"{supabase_url}/storage/v1/object/sign/{bucket}/{storage_path}"

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(
                sign_url,
                headers={**headers, "Content-Type": "application/json"},
                json={"expiresIn": ttl},
            )
            response.raise_for_status()
            data = response.json()
    except httpx.TimeoutException as exc:
        logger.error("Supabase signed URL generation timed out for %s", storage_path)
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Timed out generating temporary resume download URL.",
        ) from exc
    except httpx.HTTPError as exc:
        logger.error("Supabase signed URL generation failed for %s", storage_path)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to generate temporary resume download URL.",
        ) from exc

    signed_path = data.get("signedURL") or data.get("signedUrl")
    if not signed_path or not isinstance(signed_path, str):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Invalid signed URL response from storage.",
        )

    if signed_path.startswith("http://") or signed_path.startswith("https://"):
        return signed_path
    if not signed_path.startswith("/"):
        signed_path = f"/{signed_path}"
    return f"{supabase_url}/storage/v1{signed_path}"
