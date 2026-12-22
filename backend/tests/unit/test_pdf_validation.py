import io
import logging
from uuid import uuid4

from fastapi import HTTPException, UploadFile
import httpx
from pydantic import SecretStr
import pytest
from starlette.datastructures import Headers

from app.core.config import settings
from app.dependencies.auth import verify_n8n_callback
from app.services.storage import (
    MAX_RESUME_SIZE_BYTES,
    _get_supabase_storage_headers,
    build_safe_storage_path,
    delete_resume_from_supabase,
    sanitize_filename,
    validate_pdf_upload,
)


def _make_upload_file(
    filename: str,
    content: bytes,
    content_type: str = "application/pdf",
) -> UploadFile:
    return UploadFile(
        file=io.BytesIO(content),
        filename=filename,
        headers=Headers({"content-type": content_type}),
    )


@pytest.mark.asyncio
async def test_validate_pdf_upload_accepts_valid_pdf():
    upload = _make_upload_file("resume.pdf", b"%PDF-1.7\n1 0 obj\n%%EOF")
    data = await validate_pdf_upload(upload)
    assert data.startswith(b"%PDF-")


@pytest.mark.asyncio
async def test_validate_pdf_upload_rejects_non_pdf_extension():
    upload = _make_upload_file("resume.docx", b"%PDF-1.7\nfake")
    with pytest.raises(HTTPException) as exc:
        await validate_pdf_upload(upload)
    assert exc.value.status_code == 400


@pytest.mark.asyncio
async def test_validate_pdf_upload_rejects_invalid_mime_type():
    upload = _make_upload_file("resume.pdf", b"%PDF-1.7\n", content_type="text/plain")
    with pytest.raises(HTTPException) as exc:
        await validate_pdf_upload(upload)
    assert exc.value.status_code == 400


@pytest.mark.asyncio
async def test_validate_pdf_upload_rejects_missing_mime_type():
    upload = UploadFile(
        file=io.BytesIO(b"%PDF-1.7\n"),
        filename="resume.pdf",
        headers=Headers({}),
    )
    with pytest.raises(HTTPException) as exc:
        await validate_pdf_upload(upload)
    assert exc.value.status_code == 400


@pytest.mark.asyncio
async def test_validate_pdf_upload_rejects_spoofed_signature():
    upload = _make_upload_file("resume.pdf", b"NOT_A_PDF_FILE")
    with pytest.raises(HTTPException) as exc:
        await validate_pdf_upload(upload)
    assert exc.value.status_code == 400


@pytest.mark.asyncio
async def test_validate_pdf_upload_rejects_empty_file():
    upload = _make_upload_file("resume.pdf", b"")
    with pytest.raises(HTTPException) as exc:
        await validate_pdf_upload(upload)
    assert exc.value.status_code == 400


@pytest.mark.asyncio
async def test_validate_pdf_upload_rejects_oversized_file():
    oversized = b"%PDF-1.7\n" + b"0" * MAX_RESUME_SIZE_BYTES
    upload = _make_upload_file("resume.pdf", oversized)
    with pytest.raises(HTTPException) as exc:
        await validate_pdf_upload(upload)
    assert exc.value.status_code == 413


def test_sanitize_filename_and_storage_path():
    assert sanitize_filename("../../my resume (final).pdf") == "my_resume__final_.pdf"
    app_id = uuid4()
    path = build_safe_storage_path(app_id)
    assert path.startswith(f"applications/{app_id}/")
    assert path.endswith(".pdf")


@pytest.mark.asyncio
async def test_verify_n8n_callback_auth(monkeypatch):
    monkeypatch.setattr(settings, "n8n_callback_secret", None)
    with pytest.raises(HTTPException) as exc_unconfigured:
        await verify_n8n_callback("any")
    assert exc_unconfigured.value.status_code == 503

    monkeypatch.setattr(settings, "n8n_callback_secret", SecretStr("top-secret-123"))
    with pytest.raises(HTTPException) as exc_invalid:
        await verify_n8n_callback("wrong-secret")
    assert exc_invalid.value.status_code == 401

    await verify_n8n_callback("top-secret-123")


@pytest.mark.asyncio
async def test_delete_resume_from_supabase_logs_http_failure(monkeypatch, caplog):
    monkeypatch.setattr(settings, "supabase_url", "https://example.supabase.co")
    monkeypatch.setattr(settings, "supabase_service_role_key", SecretStr("svc-key"))
    monkeypatch.setattr(settings, "supabase_resume_bucket", "resumes")

    class FailingDeleteClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc, tb):
            return False

        async def delete(self, url, headers=None):
            request = httpx.Request("DELETE", url)
            return httpx.Response(500, request=request)

    monkeypatch.setattr("app.services.storage.httpx.AsyncClient", FailingDeleteClient)

    with caplog.at_level(logging.WARNING):
        await delete_resume_from_supabase("applications/123/file.pdf")

    assert "Best-effort Supabase Storage cleanup failed" in caplog.text


def test_supabase_storage_headers_modern_sb_secret_key(monkeypatch):
    monkeypatch.setattr(settings, "supabase_url", "https://example.supabase.co")
    monkeypatch.setattr(settings, "supabase_secret_key", SecretStr("sb_secret_modern_123"))
    monkeypatch.setattr(settings, "supabase_service_role_key", SecretStr("eyJlegacy.jwt.key"))
    monkeypatch.setattr(settings, "supabase_resume_bucket", "resumes")

    _, _, headers = _get_supabase_storage_headers()
    assert headers == {"apikey": "sb_secret_modern_123"}
    assert "Authorization" not in headers


def test_supabase_storage_headers_legacy_service_role_key(monkeypatch):
    monkeypatch.setattr(settings, "supabase_url", "https://example.supabase.co")
    monkeypatch.setattr(settings, "supabase_secret_key", None)
    monkeypatch.setattr(settings, "supabase_service_role_key", SecretStr("eyJlegacy.jwt.key"))
    monkeypatch.setattr(settings, "supabase_resume_bucket", "resumes")

    _, _, headers = _get_supabase_storage_headers()
    assert headers == {
        "Authorization": "Bearer eyJlegacy.jwt.key",
        "apikey": "eyJlegacy.jwt.key",
    }
