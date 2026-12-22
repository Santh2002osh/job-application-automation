from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import UUID, uuid4

from fastapi import HTTPException, status
from fastapi.testclient import TestClient
from pydantic import SecretStr
import pytest

from app.core.config import settings
from app.db.session import get_db
from app.main import app


class FakeResult:
    def __init__(self, items):
        self._items = items

    def scalars(self):
        return self

    def all(self):
        return self._items

    def scalar_one_or_none(self):
        return self._items[0] if self._items else None


class FakeAsyncSession:
    def __init__(self, fail_on_commit: bool = False):
        self.store: dict[UUID, SimpleNamespace] = {}
        self.fail_on_commit = fail_on_commit
        self.rolled_back = False

    def add(self, obj):
        now = datetime.now(timezone.utc)
        if getattr(obj, "id", None) is None:
            obj.id = uuid4()
        if getattr(obj, "workflow_status", None) is None:
            obj.workflow_status = "received"
        if getattr(obj, "application_status", None) is None:
            obj.application_status = "draft"
        if getattr(obj, "ai_status", None) is None:
            obj.ai_status = "pending"
        if getattr(obj, "email_status", None) is None:
            obj.email_status = "not_sent"
        if getattr(obj, "strengths", None) is None:
            obj.strengths = []
        if getattr(obj, "missing_skills", None) is None:
            obj.missing_skills = []
        obj.fit_score = getattr(obj, "fit_score", None)
        obj.ai_analysis = getattr(obj, "ai_analysis", None)
        obj.cover_letter = getattr(obj, "cover_letter", None)
        obj.report_storage_path = getattr(obj, "report_storage_path", None)
        obj.created_at = now
        obj.updated_at = now
        self.store[obj.id] = obj

    async def execute(self, query):
        # Extract UUID filter if present in WHERE clause
        for criterion in getattr(query, "_where_criteria", ()):
            right = getattr(criterion, "right", None)
            value = getattr(right, "value", None)
            if isinstance(value, UUID):
                found = self.store.get(value)
                return FakeResult([found] if found else [])
        items = sorted(self.store.values(), key=lambda x: x.created_at, reverse=True)
        return FakeResult(items)

    async def commit(self):
        if self.fail_on_commit:
            raise RuntimeError("Simulated DB commit failure")

    async def refresh(self, obj):
        obj.updated_at = datetime.now(timezone.utc)

    async def rollback(self):
        self.rolled_back = True

    async def delete(self, obj):
        self.store.pop(obj.id, None)


@pytest.fixture
def fake_db():
    return FakeAsyncSession()


@pytest.fixture
def client(fake_db):
    async def _override_get_db():
        yield fake_db

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def _create_sample_application(client: TestClient) -> dict:
    response = client.post(
        "/api/v1/applications/",
        json={
            "applicant_name": "Aarav Sharma",
            "applicant_email": "aarav@example.com",
            "company_name": "Stripe",
            "job_role": "Backend Engineer",
            "job_description": "Build Python FastAPI and PostgreSQL systems.",
        },
    )
    assert response.status_code == 201
    return response.json()


def test_cors_allows_frontend_origin(client: TestClient):
    response = client.options(
        "/api/v1/health",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_crud_applications_lifecycle(client: TestClient):
    created = _create_sample_application(client)
    app_id = created["id"]
    assert created["ai_status"] == "pending"
    assert created["email_status"] == "not_sent"
    assert created["report_storage_path"] is None

    list_resp = client.get("/api/v1/applications/")
    assert list_resp.status_code == 200
    assert len(list_resp.json()) == 1

    get_resp = client.get(f"/api/v1/applications/{app_id}")
    assert get_resp.status_code == 200
    assert get_resp.json()["company_name"] == "Stripe"

    patch_resp = client.patch(
        f"/api/v1/applications/{app_id}",
        json={
            "application_status": "applied",
            "fit_score": 99,
            "ai_analysis": "Tampered analysis",
            "ai_status": "completed",
            "email_status": "sent",
            "cover_letter": "Tampered cover letter",
            "report_storage_path": "tampered/path.pdf",
        },
    )
    assert patch_resp.status_code == 200
    patched = patch_resp.json()
    assert patched["application_status"] == "applied"
    assert patched["fit_score"] is None
    assert patched["ai_analysis"] is None
    assert patched["ai_status"] == "pending"
    assert patched["email_status"] == "not_sent"
    assert patched["cover_letter"] is None
    assert patched["report_storage_path"] is None

    del_resp = client.delete(f"/api/v1/applications/{app_id}")
    assert del_resp.status_code == 204


def test_resume_upload_and_cleanup_on_db_failure(client: TestClient, fake_db, monkeypatch):
    created = _create_sample_application(client)
    app_id = created["id"]

    upload_mock = AsyncMock(return_value="applications/x/file.pdf")
    delete_mock = AsyncMock()
    monkeypatch.setattr("app.api.routes.application.upload_resume_to_supabase", upload_mock)
    monkeypatch.setattr("app.api.routes.application.delete_resume_from_supabase", delete_mock)

    # Successful upload
    resp = client.post(
        f"/api/v1/applications/{app_id}/resume",
        files={"file": ("resume.pdf", b"%PDF-1.7\ncontent", "application/pdf")},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["application_id"] == app_id
    assert body["resume_file_name"] == "resume.pdf"
    assert body["resume_storage_path"].startswith(f"applications/{app_id}/")
    upload_mock.assert_awaited_once()
    delete_mock.assert_not_called()

    # DB failure triggers Storage cleanup
    fake_db.fail_on_commit = True
    fail_resp = client.post(
        f"/api/v1/applications/{app_id}/resume",
        files={"file": ("resume2.pdf", b"%PDF-1.7\ncontent", "application/pdf")},
    )
    assert fail_resp.status_code == 500
    assert fake_db.rolled_back is True
    delete_mock.assert_awaited_once()


def test_submit_to_n8n_uses_signed_url_and_handles_errors(
    client: TestClient, fake_db, monkeypatch
):
    created = _create_sample_application(client)
    app_id = UUID(created["id"])
    fake_db.store[app_id].resume_storage_path = f"applications/{app_id}/abc.pdf"
    fake_db.store[app_id].resume_file_name = "resume.pdf"

    sign_mock = AsyncMock(
        return_value="https://example.supabase.co/storage/v1/object/sign/resumes/abc.pdf?token=xyz"
    )
    monkeypatch.setattr("app.api.routes.application.create_signed_resume_url", sign_mock)

    # Failed n8n dispatch must NOT set status to processing
    failing_n8n = AsyncMock(
        side_effect=HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="n8n webhook dispatch timed out.",
        )
    )
    monkeypatch.setattr("app.api.routes.application.trigger_n8n_workflow", failing_n8n)

    err_resp = client.post(f"/api/v1/applications/{app_id}/submit-to-n8n")
    assert err_resp.status_code == 504
    assert fake_db.store[app_id].workflow_status == "received"
    assert fake_db.store[app_id].ai_status == "pending"

    # Successful dispatch updates workflow_status and ai_status to processing
    ok_n8n = AsyncMock(return_value={"status": "accepted"})
    monkeypatch.setattr("app.api.routes.application.trigger_n8n_workflow", ok_n8n)

    ok_resp = client.post(f"/api/v1/applications/{app_id}/submit-to-n8n")
    assert ok_resp.status_code == 200
    assert ok_resp.json()["workflow_status"] == "processing"
    assert ok_resp.json()["ai_status"] == "processing"
    assert ok_n8n.await_args.kwargs["resume_download_url"].startswith("https://")


def test_n8n_callback_requires_secret_and_respects_gmail_sent(
    client: TestClient, monkeypatch
):
    created = _create_sample_application(client)
    app_id = created["id"]
    monkeypatch.setattr(settings, "n8n_callback_secret", SecretStr("cb-secret-999"))

    # Missing/wrong secret -> 401
    unauth = client.post(
        f"/api/v1/applications/{app_id}/n8n-callback",
        json={"fit_score": 88, "ai_status": "completed", "gmail_sent": False},
    )
    assert unauth.status_code == 401

    # Missing ai_status -> 422
    missing_status = client.post(
        f"/api/v1/applications/{app_id}/n8n-callback",
        headers={"X-N8N-Secret": "cb-secret-999"},
        json={"fit_score": 88, "gmail_sent": False},
    )
    assert missing_status.status_code == 422

    # Invalid ai_status -> 422
    invalid_status = client.post(
        f"/api/v1/applications/{app_id}/n8n-callback",
        headers={"X-N8N-Secret": "cb-secret-999"},
        json={"fit_score": 88, "ai_status": "processing", "gmail_sent": False},
    )
    assert invalid_status.status_code == 422

    # gmail_sent=False must NOT mark email_status as "sent" even if payload says "sent"
    not_sent_resp = client.post(
        f"/api/v1/applications/{app_id}/n8n-callback",
        headers={"X-N8N-Secret": "cb-secret-999"},
        json={
            "fit_score": 88,
            "ai_analysis": "Strong FastAPI and PostgreSQL match.",
            "strengths": ["Python", "PostgreSQL"],
            "missing_skills": ["Go"],
            "cover_letter": "Dear Hiring Team...",
            "ai_status": "completed",
            "gmail_sent": False,
            "email_status": "sent",
        },
    )
    assert not_sent_resp.status_code == 200
    data = not_sent_resp.json()
    assert data["fit_score"] == 88
    assert data["ai_status"] == "completed"
    assert data["email_status"] == "not_sent"
    assert data["report_storage_path"] is None

    # gmail_sent=True marks email_status as "sent"
    sent_resp = client.post(
        f"/api/v1/applications/{app_id}/n8n-callback",
        headers={"X-N8N-Secret": "cb-secret-999"},
        json={
            "fit_score": 88,
            "ai_analysis": "Strong FastAPI and PostgreSQL match.",
            "strengths": ["Python", "PostgreSQL"],
            "missing_skills": ["Go"],
            "cover_letter": "Dear Hiring Team...",
            "ai_status": "completed",
            "gmail_sent": True,
        },
    )
    assert sent_resp.status_code == 200
    assert sent_resp.json()["email_status"] == "sent"
