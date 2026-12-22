import logging

from fastapi import HTTPException, status
import httpx

from app.core.config import settings
from app.models.application import Application

logger = logging.getLogger(__name__)


async def trigger_n8n_workflow(
    application: Application,
    resume_download_url: str,
) -> dict:
    """Dispatch an application payload with a signed resume URL to n8n."""
    if not settings.n8n_webhook_url:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="n8n webhook URL is not configured.",
        )

    headers: dict[str, str] = {"Content-Type": "application/json"}
    if settings.n8n_api_key is not None:
        api_key = settings.n8n_api_key.get_secret_value()
        if api_key:
            headers["X-N8N-API-KEY"] = api_key

    payload = {
        "application_id": str(application.id),
        "applicant_name": application.applicant_name,
        "applicant_email": application.applicant_email,
        "company_name": application.company_name,
        "job_role": application.job_role,
        "job_description": application.job_description,
        "resume_file_name": application.resume_file_name,
        "resume_storage_path": application.resume_storage_path,
        "resume_download_url": resume_download_url,
    }

    try:
        async with httpx.AsyncClient(
            timeout=settings.n8n_request_timeout_seconds
        ) as client:
            response = await client.post(
                settings.n8n_webhook_url,
                headers=headers,
                json=payload,
            )
            response.raise_for_status()
            if response.headers.get("content-type", "").startswith("application/json"):
                return response.json()
            return {"status": "accepted"}
    except httpx.TimeoutException as exc:
        logger.error(
            "n8n webhook dispatch timed out for application %s",
            application.id,
        )
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="n8n webhook dispatch timed out.",
        ) from exc
    except httpx.HTTPStatusError as exc:
        logger.error(
            "n8n webhook returned status %s for application %s",
            exc.response.status_code,
            application.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"n8n webhook returned HTTP {exc.response.status_code}.",
        ) from exc
    except httpx.RequestError as exc:
        logger.error(
            "n8n webhook request error for application %s",
            application.id,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to reach n8n webhook.",
        ) from exc
