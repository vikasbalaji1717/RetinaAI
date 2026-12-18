"""Integration tests for RetinaAI FastAPI backend."""

from io import BytesIO
from pathlib import Path
import sys

from fastapi.testclient import TestClient
from PIL import Image
import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app import main  # noqa: E402
from app.database import ScreeningDatabase  # noqa: E402


@pytest.fixture()
def client(tmp_path, monkeypatch):
    test_db = ScreeningDatabase(tmp_path / "test_retinaai.db")
    test_thumbs = tmp_path / "thumbnails"
    test_thumbs.mkdir(parents=True, exist_ok=True)

    monkeypatch.setattr(main, "db", test_db)
    monkeypatch.setattr(main.settings, "thumbnails_dir", str(test_thumbs))

    with TestClient(main.app) as test_client:
        yield test_client


def _make_sample_png_bytes(color=(120, 45, 30), size=(256, 256)) -> bytes:
    img = Image.new("RGB", size, color=color)
    buf = BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_health_and_model_info(client: TestClient):
    health = client.get("/api/health")
    assert health.status_code == 200
    data = health.json()
    assert data["status"] == "healthy"
    assert data["model_loaded"] is True
    assert data["database_connected"] is True

    info = client.get("/api/model-info")
    assert info.status_code == 200
    info_data = info.json()
    assert info_data["model_loaded"] is True
    assert info_data["input_size"] == 224
    assert info_data["class_names"] == [
        "No DR",
        "Mild",
        "Moderate",
        "Severe",
        "Proliferative DR",
    ]
    assert info_data["clinical_validated"] is False
    assert info_data["test_metrics"]["test_accuracy"] is not None
    assert info_data["validation_metrics"]["validation_accuracy"] is None


def test_empty_overview_and_analytics(client: TestClient):
    overview = client.get("/api/overview").json()
    assert overview["total_screenings"] == 0
    assert overview["recent_screenings"] == []
    assert len(overview["grade_counts"]) == 5
    assert all(item["count"] == 0 for item in overview["grade_counts"])

    analytics = client.get("/api/analytics").json()
    assert analytics["total_screenings"] == 0
    assert analytics["daily_volume"] == []


def test_reject_invalid_upload(client: TestClient):
    resp = client.post(
        "/api/screenings/analyze",
        files={"file": ("not_an_image.txt", b"hello world", "text/plain")},
    )
    assert resp.status_code == 400

    corrupt_resp = client.post(
        "/api/screenings/analyze",
        files={"file": ("corrupt.png", b"not-valid-png-bytes", "image/png")},
    )
    assert corrupt_resp.status_code == 400


def test_analyze_history_filter_and_delete(client: TestClient):
    png_bytes = _make_sample_png_bytes()
    resp = client.post(
        "/api/screenings/analyze",
        files={"file": ("sample_fundus.png", png_bytes, "image/png")},
    )
    assert resp.status_code == 201
    created = resp.json()

    assert created["id"].startswith("SCR-")
    assert created["filename"] == "sample_fundus.png"
    assert 0 <= created["predicted_grade"] <= 4
    assert len(created["probabilities"]) == 5
    assert abs(sum(p["probability"] for p in created["probabilities"]) - 1.0) < 1e-4
    assert created["has_thumbnail"] is True

    # Overview reflects the stored record
    overview = client.get("/api/overview").json()
    assert overview["total_screenings"] == 1
    assert len(overview["recent_screenings"]) == 1

    # History search & grade filter
    listed = client.get(
        "/api/screenings",
        params={"search": "sample_fundus", "grade": created["predicted_grade"]},
    )
    assert listed.status_code == 200
    assert listed.json()["total"] == 1

    # Thumbnail image retrieval
    img_resp = client.get(f"/api/screenings/{created['id']}/image")
    assert img_resp.status_code == 200
    assert img_resp.headers["content-type"] == "image/jpeg"

    # CSV export
    export_resp = client.get("/api/screenings/export", params={"format": "csv"})
    assert export_resp.status_code == 200
    assert created["id"] in export_resp.text

    # Delete record
    del_resp = client.delete(f"/api/screenings/{created['id']}")
    assert del_resp.status_code == 200
    assert del_resp.json()["deleted"] is True

    after = client.get("/api/overview").json()
    assert after["total_screenings"] == 0
