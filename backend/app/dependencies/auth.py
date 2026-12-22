import hmac

from fastapi import Header, HTTPException, status

from app.core.config import settings


async def verify_n8n_callback(
    x_n8n_secret: str | None = Header(default=None, alias="X-N8N-Secret"),
) -> None:
    """Verify the shared secret header on inbound n8n callback requests."""
    if settings.n8n_callback_secret is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Webhook callback authentication is not configured.",
        )

    expected_secret = settings.n8n_callback_secret.get_secret_value()
    if not expected_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Webhook callback authentication is not configured.",
        )

    if not x_n8n_secret or not hmac.compare_digest(x_n8n_secret, expected_secret):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing webhook callback secret.",
        )
